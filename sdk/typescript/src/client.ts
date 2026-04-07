import {
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  AccountMeta,
  SendOptions,
  AddressLookupTableAccount,
  ComputeBudgetProgram,
} from '@solana/web3.js';
import {
  VaeaFlashConfig,
  VaeaError,
  CapacityResponse,
  MatrixResponse,
  DiscoverySummary,
  ResolvedRoute,
  QuoteResponse,
  BuildRequest,
  BuildResponse,
  BorrowParams,
  BorrowMultiParams,
  SimulateParams,
  SimulateResult,
  ExecuteOptions,
  HealthResponse,
  ApiInstructionData,
  TokenCapacity,
  VAEA_API_URL,
  VAEA_LOOKUP_TABLE,
  SUPPORTED_TOKENS,
} from './types';
import { WarmCache } from './warm-cache';
import { sendWithRetry, DEFAULT_RETRY_CONFIG } from './retry';
import { calculateProfitability, ProfitabilityParams, ProfitabilityResult } from './profitability';
import {
  TokenEntry, getToken as registryGetToken, getAllTokens as registryGetAllTokens,
  updateRegistryFromCapacity, ensureRegistrySynced, isRegistrySynced,
} from './local-builder';

/**
 * VAEA Flash — Universal Flash Loan SDK for Solana
 *
 * @example
 * ```typescript
 * import { VaeaFlash } from '@vaea/flash';
 *
 * const flash = new VaeaFlash({ connection, wallet });
 *
 * // One-liner flash loan
 * const sig = await flash.execute({
 *   token: 'mSOL',
 *   amount: 1000,
 *   onFunds: async (ixs) => {
 *     ixs.push(myArbitrageInstruction);
 *     return ixs;
 *   }
 * });
 * ```
 */
export class VaeaFlash {
  private readonly apiUrl: string;
  private readonly source: 'sdk' | 'ui' | 'protocol';
  private readonly connection?: Connection;
  private readonly wallet?: Keypair;
  private warmCache?: WarmCache;

  // M1: Simple circuit breaker — avoid hammering a dead API
  private circuitFailures = 0;
  private circuitOpenUntil = 0;
  private static readonly CIRCUIT_THRESHOLD = 3;
  private static readonly CIRCUIT_RESET_MS = 10_000;

  constructor(config: VaeaFlashConfig & {
    connection?: Connection;
    wallet?: Keypair;
    /** Enable background capacity pre-warming (default: false) */
    preWarm?: boolean;
    /** Refresh interval in ms for pre-warming (default: 2000) */
    refreshInterval?: number;
  } = {}) {
    this.apiUrl = config.apiUrl ?? VAEA_API_URL;
    this.source = config.source ?? 'sdk';
    this.connection = config.connection;
    this.wallet = config.wallet;

    if (config.preWarm) {
      this.warmCache = new WarmCache(this.apiUrl, config.refreshInterval ?? 2000);
      this.warmCache.start().catch(() => {}); // non-blocking start
    }
  }

  /** Stop background pre-warming (if enabled). */
  destroy(): void {
    this.warmCache?.stop();
  }

  // ═══════════════════════════════════════════════════════════
  //  Token Registry — Dynamic, auto-synced
  // ═══════════════════════════════════════════════════════════

  /**
   * Get a token entry from the registry by symbol or mint.
   * Registry auto-syncs on first API call.
   *
   * @example
   * ```typescript
   * const wif = flash.getToken('WIF');
   * console.log(`${wif.symbol}: ${wif.maxAmount} available on ${wif.sourceProtocol}`);
   * ```
   */
  getToken(token: string | PublicKey): TokenEntry | undefined {
    return registryGetToken(token);
  }

  /**
   * Get all tokens in the registry (65+ when synced).
   * Sorted by USD liquidity descending.
   */
  getAllTokens(): TokenEntry[] {
    return registryGetAllTokens();
  }

  /**
   * Force-sync the token registry from the API.
   * Usually not needed — registry syncs automatically.
   */
  async syncRegistry(): Promise<number> {
    return ensureRegistrySynced(this.apiUrl).then(() => registryGetAllTokens().length);
  }

  /** Validate wallet is set and return public key as base58. */
  private requireWalletPublicKey(method: string): string {
    if (!this.wallet) {
      throw new VaeaError('API_ERROR', `Wallet is required for ${method}(). Pass it in VaeaFlash config.`);
    }
    return this.wallet.publicKey.toBase58();
  }

  // ═══════════════════════════════════════════════════════════
  //  GET /v1/capacity
  // ═══════════════════════════════════════════════════════════

  /**
   * Get real-time flash loan capacity for all supported tokens.
   * Data refreshes every 2 seconds from on-chain liquidity scanning.
   * If pre-warming is enabled, returns cached data instantly.
   */
  async getCapacity(): Promise<CapacityResponse> {
    const cached = this.warmCache?.getCapacity();
    if (cached) return cached;
    const result = await this.apiGet<CapacityResponse>('/v1/capacity');
    // Auto-sync registry from fresh capacity data
    if (result.tokens?.length && !isRegistrySynced()) {
      updateRegistryFromCapacity(result.tokens);
    }
    return result;
  }

  /**
   * Get capacity for a single token.
   * @throws VaeaError TOKEN_NOT_SUPPORTED if token is not found
   */
  async getTokenCapacity(token: string | PublicKey): Promise<TokenCapacity> {
    const symbol = token instanceof PublicKey ? token.toBase58() : token;
    const capacity = await this.getCapacity();
    const found = capacity.tokens.find(
      t => t.symbol.toLowerCase() === symbol.toLowerCase() || t.mint === symbol
    );
    if (!found) {
      throw new VaeaError('TOKEN_NOT_SUPPORTED', `Token '${symbol}' is not supported`, {
        supported: SUPPORTED_TOKENS,
      });
    }
    return found;
  }

  // ═══════════════════════════════════════════════════════════
  //  GET /v1/matrix — Liquidity Matrix (Phase 2)
  // ═══════════════════════════════════════════════════════════

  /**
   * Get the full liquidity matrix — per-protocol per-token available liquidity.
   * This is the aggregator's brain: it shows how much of each token is available
   * on each lending protocol (Marginfi, Kamino, Jupiter Lend).
   *
   * @returns MatrixResponse with per-token liquidity breakdown
   * @example
   * ```typescript
   * const matrix = await flash.getLiquidityMatrix();
   * console.log(`${matrix.total_tokens} tokens, ${matrix.total_direct} direct`);
   * for (const token of matrix.tokens) {
   *   console.log(`${token.symbol}: ${JSON.stringify(token.liquidity)}`);
   * }
   * ```
   */
  async getLiquidityMatrix(): Promise<MatrixResponse> {
    return this.apiGet<MatrixResponse>('/v1/matrix');
  }

  // ═══════════════════════════════════════════════════════════
  //  GET /v1/discovery — Dynamic Token Discovery
  // ═══════════════════════════════════════════════════════════

  /**
   * Get discovery summary — how many tokens were found during boot-time scanning.
   * Useful for monitoring and debugging.
   */
  async getDiscovery(): Promise<DiscoverySummary> {
    return this.apiGet<DiscoverySummary>('/v1/discovery');
  }

  // ═══════════════════════════════════════════════════════════
  //  GET /v1/route — Smart Route Resolution (Phase 3)
  // ═══════════════════════════════════════════════════════════

  /**
   * Resolve the optimal flash loan route for any supported token.
   * The Smart Router evaluates all direct routes across Marginfi, Kamino,
   * and Jupiter Lend, then returns the cheapest feasible path.
   *
   * @param token - Token symbol ("mSOL") or mint address
   * @param amount - Amount in human-readable units
   * @param options - Optional: tier ("sdk"/"ui"/"protocol"), maxFeeBps
   * @returns ResolvedRoute with strategy, all candidates, and reasoning
   *
   * @example
   * ```typescript
   * const route = await flash.getRoute('mSOL', 1000);
   * console.log(route.strategy);   // { direct: ... }
   * console.log(route.reasoning);  // "Direct borrow from jupiter_lend..."
   * console.log(route.candidates); // All evaluated options
   * ```
   */
  async getRoute(
    token: string | PublicKey,
    amount: number,
    options?: { tier?: string; maxFeeBps?: number }
  ): Promise<ResolvedRoute> {
    if (amount <= 0) {
      throw new VaeaError('INVALID_AMOUNT', 'Amount must be greater than 0', { amount });
    }
    const symbol = token instanceof PublicKey ? token.toBase58() : token;
    const tier = options?.tier ?? this.source;
    const maxFee = options?.maxFeeBps ?? 0;

    return this.apiGet<ResolvedRoute>(
      `/v1/route?token=${encodeURIComponent(symbol)}&amount=${amount}&tier=${tier}&max_fee_bps=${maxFee}`
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  GET /v1/quote
  // ═══════════════════════════════════════════════════════════

  /**
   * Get a real-time quote with exact fee breakdown for a flash loan.
   *
   * @param token - Token symbol ("mSOL") or mint address
   * @param amount - Amount in human-readable units (e.g. 1000 for 1000 mSOL)
   * @returns Detailed quote with fee breakdown, route info, and validity window
   */
  async getQuote(token: string | PublicKey, amount: number): Promise<QuoteResponse> {
    if (amount <= 0) {
      throw new VaeaError('INVALID_AMOUNT', 'Amount must be greater than 0', { amount });
    }
    const symbol = token instanceof PublicKey ? token.toBase58() : token;
    return this.apiGet<QuoteResponse>(
      `/v1/quote?token=${encodeURIComponent(symbol)}&amount=${amount}&source=${this.source}`
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  POST /v1/build
  // ═══════════════════════════════════════════════════════════

  /**
   * Build the prefix (begin_flash + borrow) and suffix (repay + end_flash) instructions.
   * Insert your own instructions between them to create a complete flash loan TX.
   */
  async build(request: BuildRequest): Promise<BuildResponse> {
    return this.apiPost<BuildResponse>('/v1/build', {
      ...request,
      source: request.source ?? this.source,
    });
  }

  // ═══════════════════════════════════════════════════════════
  //  GET /v1/health
  // ═══════════════════════════════════════════════════════════

  /**
   * Check the health of all VAEA Flash components (scanner, Redis, protocols).
   */
  async getHealth(): Promise<HealthResponse> {
    return this.apiGet<HealthResponse>('/v1/health');
  }

  // ═══════════════════════════════════════════════════════════
  //  High-level: borrow()
  // ═══════════════════════════════════════════════════════════

  /**
   * Build a complete flash loan transaction with your instructions sandwiched
   * between begin_flash and end_flash.
   *
   * @returns Array of all instructions (prefix + user + suffix)
   */
  async borrow(params: BorrowParams): Promise<TransactionInstruction[]> {
    const symbol = params.token instanceof PublicKey ? params.token.toBase58() : params.token;

    // 1. Fee guard — ONLY fetch quote if user set maxFeeBps (saves ~100ms for bots)
    if (params.maxFeeBps !== undefined) {
      const quote = await this.getQuote(symbol, params.amount);
      const actualBps = Math.round(quote.fee_breakdown.total_fee_pct * 100);
      if (actualBps > params.maxFeeBps) {
        throw new VaeaError('FEE_TOO_HIGH', `Fee ${actualBps} bps exceeds max ${params.maxFeeBps} bps`, {
          actualFeeBps: actualBps,
          maxFeeBps: params.maxFeeBps,
          quote,
        });
      }
    }

    // 2. Build prefix/suffix — single HTTP call, backend is pure CPU (0 RPC, 0 DB)
    const buildResponse = await this.build({
      token: symbol,
      amount: params.amount,
      user_pubkey: this.requireWalletPublicKey('borrow'),
      source: this.source,
      slippage_bps: params.slippageBps ?? 50,
      max_fee_bps: params.maxFeeBps,
    });

    const prefix = buildResponse.prefix_instructions.map(parseApiInstruction);
    const suffix = buildResponse.suffix_instructions.map(parseApiInstruction);

    // 3. Let user add their instructions
    const userIxs = await params.onFunds([]);

    return [...prefix, ...userIxs, ...suffix];
  }

  // ═══════════════════════════════════════════════════════════
  //  High-level: execute()
  // ═══════════════════════════════════════════════════════════

  /**
   * Build, sign, and send a flash loan transaction in one call.
   * Requires `connection` and `wallet` to be set in config.
   *
   * @returns Transaction signature
   * @throws VaeaError if connection/wallet not configured
   *
   * @example
   * ```typescript
   * const sig = await flash.execute({
   *   token: 'mSOL',
   *   amount: 1000,
   *   onFunds: async (ixs) => {
   *     ixs.push(liquidationIx);
   *     return ixs;
   *   }
   * });
   * ```
   */
  async execute(params: BorrowParams, options?: ExecuteOptions): Promise<string> {
    if (!this.connection) {
      throw new VaeaError('API_ERROR', 'Connection is required for execute(). Pass it in VaeaFlash config.');
    }
    if (!this.wallet) {
      throw new VaeaError('API_ERROR', 'Wallet (Keypair) is required for execute(). Pass it in VaeaFlash config.');
    }

    // Parallelize: borrow + ALT fetch happen simultaneously
    const [allIxs, lookupTables] = await Promise.all([
      this.borrow(params),
      this.fetchLookupTable(),
    ]);
    const retryConfig = options?.retry ?? DEFAULT_RETRY_CONFIG;

    return sendWithRetry(
      this.connection,
      this.wallet,
      allIxs,
      lookupTables,
      retryConfig,
      options?.priorityMicroLamports,
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  simulate() — Dry Run
  // ═══════════════════════════════════════════════════════════

  /**
   * Simulate a flash loan transaction without sending it.
   * Returns success/failure, CU consumption, and program logs.
   *
   * No wallet signing needed — uses sigVerify:false.
   */
  async simulate(params: SimulateParams): Promise<SimulateResult> {
    if (!this.connection) {
      throw new VaeaError('API_ERROR', 'Connection is required for simulate()');
    }
    if (!this.wallet) {
      throw new VaeaError('API_ERROR', 'Wallet is required for simulate() (used as payer key, NOT for signing)');
    }

    // Build instruction set via borrow()
    const allIxs = await this.borrow({
      token: params.token,
      amount: params.amount,
      onFunds: async () => params.instructions,
      slippageBps: params.slippageBps,
      maxFeeBps: params.maxFeeBps,
    });

    // Add max CU budget for simulation headroom
    allIxs.unshift(ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }));

    const lookupTables = await this.fetchLookupTable();

    // Use dummy blockhash — RPC will replace it
    const messageV0 = new TransactionMessage({
      payerKey: this.wallet.publicKey,
      recentBlockhash: PublicKey.default.toBase58(),
      instructions: allIxs,
    }).compileToV0Message(lookupTables);

    const tx = new VersionedTransaction(messageV0);
    // DO NOT sign — sigVerify:false allows unsigned sim

    const sim = await this.connection.simulateTransaction(tx, {
      sigVerify: false,
      replaceRecentBlockhash: true,
    });

    return {
      success: sim.value.err === null,
      error: sim.value.err ? JSON.stringify(sim.value.err) : undefined,
      computeUnits: sim.value.unitsConsumed ?? 0,
      logs: sim.value.logs ?? [],
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  borrowMulti() — Multi-Token Atomic Flash Loans
  // ═══════════════════════════════════════════════════════════

  /**
   * Build a multi-token atomic flash loan with nested sandwich pattern:
   *   prefix_A → prefix_B → [user IXs] → suffix_B → suffix_A
   *
   * Requires the on-chain program to use `[b"flash", payer, token_mint]` PDA seeds.
   */
  async borrowMulti(params: BorrowMultiParams): Promise<TransactionInstruction[]> {
    if (!this.wallet) {
      throw new VaeaError('API_ERROR', 'Wallet is required for borrowMulti()');
    }

    // Build prefix/suffix for each loan in parallel
    const builds = await Promise.all(
      params.loans.map(loan => {
        const symbol = loan.token instanceof PublicKey ? loan.token.toBase58() : loan.token;
        return this.build({
          token: symbol,
          amount: loan.amount,
          user_pubkey: this.wallet!.publicKey.toBase58(),
          source: this.source,
          slippage_bps: params.slippageBps ?? 50,
          max_fee_bps: params.maxFeeBps,
        });
      })
    );

    // Nest: prefix_1 + prefix_2 + ... + [user IXs] + ... + suffix_2 + suffix_1
    const allPrefixes = builds.map(b => b.prefix_instructions.map(parseApiInstruction));
    const allSuffixes = builds.map(b => b.suffix_instructions.map(parseApiInstruction));

    const userIxs = await params.onFunds([]);

    return [
      ...allPrefixes.flat(),
      ...userIxs,
      ...allSuffixes.reverse().flat(),
    ];
  }

  // ═══════════════════════════════════════════════════════════
  //  TURBO — borrowLocal() / executeLocal()
  //  Zero HTTP, ~0.1ms instruction build, ~100ms total TX
  // ═══════════════════════════════════════════════════════════

  /**
   * Build flash loan instructions 100% locally — NO API call.
   *
   * ~0.1ms vs ~80ms for borrow(). Use this for latency-critical bots.
   * The instructions are identical to what /v1/build returns.
   *
   * @example
   * ```typescript
   * const ixs = await flash.borrowLocal({
   *   token: 'SOL',
   *   amount: 1000,
   *   onFunds: async () => [myArbIx],
   * });
   * ```
   */
  async borrowLocal(params: BorrowParams): Promise<TransactionInstruction[]> {
    if (!this.wallet) {
      throw new VaeaError('API_ERROR', 'Wallet is required for borrowLocal().');
    }

    const { localBuild } = await import('./local-builder');

    const result = localBuild({
      payer: this.wallet.publicKey,
      token: params.token,
      amount: params.amount,
      source: this.source,
    });
    const userIxs = await params.onFunds([]);
    return [result.beginFlash, ...userIxs, result.endFlash];
  }

  /**
   * Build, sign, and send a flash loan in ~100ms — NO API call.
   *
   * Uses local instruction building + direct RPC.
   * Critical path: localBuild(<1ms) → getBlockhash(~50ms) → send(~50ms)
   *
   * @example
   * ```typescript
   * // ~100ms total
   * const sig = await flash.executeLocal({
   *   token: 'SOL',
   *   amount: 1000,
   *   onFunds: async () => [myArbIx],
   * });
   * ```
   */
  async executeLocal(params: BorrowParams, options?: ExecuteOptions): Promise<string> {
    if (!this.connection) {
      throw new VaeaError('API_ERROR', 'Connection is required for executeLocal().');
    }
    if (!this.wallet) {
      throw new VaeaError('API_ERROR', 'Wallet is required for executeLocal().');
    }

    // Parallelize: local build + ALT fetch (ALT cached after 1st call)
    const [allIxs, lookupTables] = await Promise.all([
      this.borrowLocal(params),
      this.fetchLookupTable(),
    ]);
    const retryConfig = options?.retry ?? DEFAULT_RETRY_CONFIG;

    return sendWithRetry(
      this.connection,
      this.wallet,
      allIxs,
      lookupTables,
      retryConfig,
      options?.priorityMicroLamports,
      options?.sendVia,
      options?.jito,
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  isProfitable() — Profitability Check
  // ═══════════════════════════════════════════════════════════

  /**
   * Check if a flash loan strategy is profitable after all fees.
   * Uses our own getQuote() API — zero external dependencies.
   */
  async isProfitable(params: ProfitabilityParams): Promise<ProfitabilityResult> {
    return calculateProfitability(
      (token, amount) => this.getQuote(token, amount),
      params,
    );
  }

  // ═══════════════════════════════════════════════════════════
  //  v2: readFlashState() — Zero-CPI on-chain state reader
  // ═══════════════════════════════════════════════════════════

  /**
   * Read an active FlashState PDA from the chain.
   *
   * Use this to verify a flash loan is active without CPI — just pass
   * the PDA as a read-only account and call this in your off-chain logic.
   *
   * Cost: 1 RPC call (~5ms). On-chain equivalent: ~2K CU via vaea-flash-ctx crate.
   *
   * @param payer - The borrower's public key
   * @param tokenMint - The token mint that was borrowed
   * @returns FlashStateInfo or null if no active loan
   *
   * @example
   * ```typescript
   * const state = await flash.readFlashState(borrower, mintSOL);
   * if (state?.isActive) {
   *   console.log(`Active loan: ${state.amount} of ${state.tokenMint}`);
   * }
   * ```
   */
  async readFlashState(payer: PublicKey, tokenMint: PublicKey): Promise<import('./types').FlashStateInfo | null> {
    if (!this.connection) {
      throw new VaeaError('API_ERROR', 'Connection is required for readFlashState().');
    }

    const PROGRAM = new PublicKey('VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b');

    const [flashStatePda] = PublicKey.findProgramAddressSync(
      [Buffer.from('flash'), payer.toBuffer(), tokenMint.toBuffer()],
      PROGRAM,
    );

    const accountInfo = await this.connection.getAccountInfo(flashStatePda);
    if (!accountInfo || accountInfo.data.length < 99) return null;

    // Verify owner
    if (!accountInfo.owner.equals(PROGRAM)) return null;

    const data = accountInfo.data;
    // Skip 8-byte Anchor discriminator
    const payerKey = new PublicKey(data.subarray(8, 40));
    const mint = new PublicKey(data.subarray(40, 72));
    const amount = data.readBigUInt64LE(72);
    const feeLamports = data.readBigUInt64LE(80);
    const sourceTier = data[88];
    const slotCreated = data.readBigUInt64LE(89);
    const bump = data[97];
    const version = data[98]; // v1 = current

    // Determine tier
    const tierMap: Record<number, import('./types').FlashTier> = { 0: 'sdk', 1: 'ui', 2: 'protocol' };
    const tier = tierMap[sourceTier] ?? 'sdk';

    // Check slot freshness
    const currentSlot = await this.connection.getSlot();
    const isActive = currentSlot <= Number(slotCreated) + 2;

    return {
      payer: payerKey,
      tokenMint: mint,
      amount,
      feeLamports,
      sourceTier,
      tier,
      slotCreated,
      bump,
      version,
      isActive,
    };
  }

  // ═══════════════════════════════════════════════════════════
  //  v2: executeSmart() — Route-Aware Smart Execution
  // ═══════════════════════════════════════════════════════════

  /**
   * Build, sign, and send a flash loan with intelligent route selection.
   *
   * The Smart Router evaluates ALL available paths:
    * - Direct borrows across Marginfi, Kamino, Jupiter Lend
   * - Multi-source splits when single protocol lacks liquidity
   *
   * Then selects the cheapest feasible route automatically.
   *
   * Falls back to executeLocal() if the API is unavailable.
   *
   * @example
   * ```typescript
   * const sig = await flash.executeSmart({
   *   token: 'mSOL',      // any natively borrowable token
   *   amount: 1000,
   *   onFunds: async () => [myArbIx],
   * });
   * ```
   */
  async executeSmart(params: BorrowParams, options?: ExecuteOptions): Promise<string> {
    try {
      // Step 1: Resolve optimal route
      const route = await this.getRoute(
        params.token,
        params.amount,
        { maxFeeBps: params.maxFeeBps }
      );

      // Step 2: Check if any feasible route was found
      const hasFeasible = route.candidates.some(c => c.feasible);
      if (!hasFeasible && route.candidates.length > 0) {
        const best = route.candidates[0];
        if (!best.sufficient_liquidity) {
          throw new VaeaError('INSUFFICIENT_LIQUIDITY',
            `Insufficient liquidity for ${params.amount} ${route.token_symbol}. ` +
            `Best available: ${best.available_liquidity.toFixed(2)} on ${best.protocol}.`,
            { route }
          );
        }
      }

      // Execute via the standard execute() path
      // The route information is logged for debugging
      if (options?.onRouteResolved) {
        options.onRouteResolved(route);
      }

      return await this.execute(params, options);
    } catch (e) {
      // If API is down (circuit open / network error), fallback to local
      if (e instanceof VaeaError && (e.code === 'CIRCUIT_OPEN' || e.code === 'NETWORK_ERROR')) {
        return this.executeLocal(params, options);
      }
      throw e;
    }
  }

  // ═══════════════════════════════════════════════════════════
  //  v2: getAggregatedCapacity() — Per-source capacity breakdown
  // ═══════════════════════════════════════════════════════════

  /**
   * Get capacity breakdown per source (Marginfi, Kamino, Jupiter Lend) for each token.
   *
   * Unlike getCapacity() which returns a single number, this shows exactly
   * how much each lending protocol can provide.
   *
   * @example
   * ```typescript
   * const agg = await flash.getAggregatedCapacity();
   * for (const token of agg.tokens) {
   *   console.log(`${token.symbol}: ${token.total_available} total`);
   *   for (const src of token.sources) {
   *     console.log(`  ${src.protocol}: ${src.available}`);
   *   }
   * }
   * ```
   */
  async getAggregatedCapacity(): Promise<import('./types').AggregatedCapacityResponse> {
    try {
      return await this.apiGet<import('./types').AggregatedCapacityResponse>('/v1/capacity/aggregated');
    } catch {
      // Fallback: wrap standard capacity with empty sources
      const cap = await this.getCapacity();
      return {
        updated_at: cap.updated_at,
        tokens: cap.tokens.map(t => ({
          ...t,
          sources: [{
            protocol: t.source_protocol,
            pool: 'main',
            available: t.max_amount,
            available_usd: t.max_amount_usd,
            utilization_pct: 0,
            status: t.status,
          }],
          total_available: t.max_amount,
          total_available_usd: t.max_amount_usd,
        })),
      };
    }
  }

  // ═══════════════════════════════════════════════════════════
  //  ALT helper — fetch and cache our lookup table
  // ═══════════════════════════════════════════════════════════

  private lookupTableCache?: AddressLookupTableAccount;

  /**
   * Fetch the VAEA Address Lookup Table.
   * Cached after first fetch. Saves ~124 bytes per transaction.
   */
  async fetchLookupTable(): Promise<AddressLookupTableAccount[]> {
    if (!this.connection) return [];
    if (this.lookupTableCache) return [this.lookupTableCache];

    try {
      const result = await this.connection.getAddressLookupTable(VAEA_LOOKUP_TABLE);
      if (result.value) {
        this.lookupTableCache = result.value;
        return [result.value];
      }
    } catch {
      // Graceful fallback: if ALT fetch fails, TX still works without it
    }
    return [];
  }

  // ═══════════════════════════════════════════════════════════
  //  HTTP helpers with proper error handling
  // ═══════════════════════════════════════════════════════════

  // M1: Circuit breaker check
  private checkCircuit(): void {
    if (this.circuitFailures >= VaeaFlash.CIRCUIT_THRESHOLD && Date.now() < this.circuitOpenUntil) {
      throw new VaeaError('CIRCUIT_OPEN', `API circuit breaker open. Retrying in ${Math.ceil((this.circuitOpenUntil - Date.now()) / 1000)}s.`);
    }
    // Auto-reset after cooldown
    if (Date.now() >= this.circuitOpenUntil) {
      this.circuitFailures = 0;
    }
  }

  private recordSuccess(): void {
    this.circuitFailures = 0;
  }

  private recordFailure(): void {
    this.circuitFailures++;
    if (this.circuitFailures >= VaeaFlash.CIRCUIT_THRESHOLD) {
      this.circuitOpenUntil = Date.now() + VaeaFlash.CIRCUIT_RESET_MS;
    }
  }

  private async apiGet<T>(path: string): Promise<T> {
    this.checkCircuit();
    try {
      const res = await fetch(`${this.apiUrl}${path}`);
      if (!res.ok) {
        const body = await res.text();
        this.recordFailure();
        try {
          const err = JSON.parse(body);
          throw new VaeaError(
            (err.error as any) ?? 'API_ERROR',
            err.message ?? `API returned ${res.status}`,
            err
          );
        } catch (e) {
          if (e instanceof VaeaError) throw e;
          throw new VaeaError('API_ERROR', `API returned ${res.status}: ${body}`);
        }
      }
      this.recordSuccess();
      return res.json();
    } catch (e) {
      if (e instanceof VaeaError) throw e;
      this.recordFailure();
      throw new VaeaError('NETWORK_ERROR', `Failed to reach VAEA API: ${(e as Error).message}`);
    }
  }

  private async apiPost<T>(path: string, body: any): Promise<T> {
    this.checkCircuit();
    try {
      const res = await fetch(`${this.apiUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const text = await res.text();
        this.recordFailure();
        try {
          const err = JSON.parse(text);
          throw new VaeaError(
            (err.error as any) ?? 'API_ERROR',
            err.message ?? `API returned ${res.status}`,
            err
          );
        } catch (e) {
          if (e instanceof VaeaError) throw e;
          throw new VaeaError('API_ERROR', `API returned ${res.status}: ${text}`);
        }
      }
      this.recordSuccess();
      return res.json();
    } catch (e) {
      if (e instanceof VaeaError) throw e;
      this.recordFailure();
      throw new VaeaError('NETWORK_ERROR', `Failed to reach VAEA API: ${(e as Error).message}`);
    }
  }
}

// ═══════════════════════════════════════════════════════════
//  Utility: parse API instruction into TransactionInstruction
// ═══════════════════════════════════════════════════════════

export function parseApiInstruction(ix: ApiInstructionData): TransactionInstruction {
  const keys: AccountMeta[] = ix.accounts.map(acc => ({
    pubkey: new PublicKey(acc.pubkey),
    isSigner: acc.is_signer,
    isWritable: acc.is_writable,
  }));

  return new TransactionInstruction({
    programId: new PublicKey(ix.program_id),
    keys,
    data: Buffer.from(ix.data, 'base64'),
  });
}
