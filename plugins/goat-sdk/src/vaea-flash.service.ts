/**
 * VAEA Flash — Service for GOAT SDK
 *
 * Follows GOAT's Service pattern: each method is a tool that receives
 * a walletClient and typed parameters.
 *
 * Unlike Agent Kit's Action pattern, GOAT tools receive a wallet client
 * directly — we use it to auto-fill user_pubkey in build_flash_loan.
 */

import { VaeaGoatClient, validatePubkey } from './api-client';
import type { VaeaGoatConfig } from './api-client';
import type {
  CheckCapacityParams,
  GetQuoteParams,
  FindBestRouteParams,
  CheckProfitabilityParams,
  BuildFlashLoanParams,
} from './parameters';
import {
  CheckCapacityParameters,
  GetQuoteParameters,
  FindBestRouteParameters,
  CheckProfitabilityParameters,
  BuildFlashLoanParameters,
} from './parameters';

// ── Tool definition (matches GOAT pattern) ──────────────

export interface GoatTool {
  name: string;
  description: string;
  parameters: any; // Zod schema
  execute: (walletClient: any, params: any) => Promise<any>;
}

// ══════════════════════════════════════════════════════════
//  VaeaFlashService — 5 tools
// ══════════════════════════════════════════════════════════

export class VaeaFlashService {
  private client: VaeaGoatClient;

  constructor(config?: VaeaGoatConfig) {
    this.client = new VaeaGoatClient(config);
  }

  getTools(): GoatTool[] {
    return [
      this.checkCapacity(),
      this.getQuote(),
      this.findBestRoute(),
      this.checkProfitability(),
      this.buildFlashLoan(),
    ];
  }

  // ── Tool 1: Check Capacity ────────────────────────────

  private checkCapacity(): GoatTool {
    const client = this.client;
    return {
      name: 'vaea_check_capacity',
      description:
        'Check available flash loan liquidity across Kamino, Marginfi & Jupiter Lend. ' +
        'Returns max borrowable amounts for 65+ tokens. ' +
        'Use this FIRST to discover which tokens are available before any other VAEA tool.',
      parameters: CheckCapacityParameters,
      async execute(_walletClient: any, params: CheckCapacityParams) {
        const data = await client.getCapacity();
        if (params.token) {
          const symbol = params.token.toUpperCase();
          const t = data.tokens?.find((t: any) => t.symbol.toUpperCase() === symbol);
          if (!t) {
            return {
              error: `Token '${params.token}' not found among ${data.tokens?.length ?? 0} available tokens.`,
              suggestion: `Try one of: ${(data.tokens ?? []).slice(0, 10).map((t: any) => t.symbol).join(', ')}`,
              action: 'Call vaea_check_capacity without token to see all.',
            };
          }
          return { token: t, total_available_tokens: data.tokens.length };
        }
        return {
          total: data.tokens?.length ?? 0,
          tokens: (data.tokens ?? []).map((t: any) => ({
            symbol: t.symbol,
            mint: t.mint,
            max: t.max_amount,
            usd: t.max_amount_usd,
            source: t.source_protocol,
            status: t.status,
          })),
        };
      },
    };
  }

  // ── Tool 2: Get Quote ─────────────────────────────────

  private getQuote(): GoatTool {
    const client = this.client;
    return {
      name: 'vaea_get_quote',
      description:
        'Get a detailed fee quote for a flash loan BEFORE executing it. ' +
        'Returns fee breakdown (protocol fee + VAEA fee), total cost in SOL and USD. ' +
        'Amount in human units (1000 for 1000 SOL, 50000 for 50000 USDC).',
      parameters: GetQuoteParameters,
      async execute(_walletClient: any, params: GetQuoteParams) {
        const quote = await client.getQuote(params.token, params.amount);
        return {
          token: quote.token,
          amount: quote.amount_requested,
          source: quote.source,
          fees: {
            protocol_fee_sol: quote.fee_breakdown?.source_fee ?? 0,
            vaea_fee_sol: quote.fee_breakdown?.vaea_fee ?? 0,
            total_fee_sol: quote.fee_breakdown?.total_fee_sol ?? 0,
            total_fee_usd: quote.fee_breakdown?.total_fee_usd ?? 0,
            total_fee_pct: `${quote.fee_breakdown?.total_fee_pct ?? 0}%`,
          },
          price_impact: `${quote.price_impact ?? 0}%`,
          valid_until: quote.valid_until ? new Date(quote.valid_until * 1000).toISOString() : null,
        };
      },
    };
  }

  // ── Tool 3: Find Best Route ───────────────────────────

  private findBestRoute(): GoatTool {
    const client = this.client;
    return {
      name: 'vaea_find_best_route',
      description:
        'Find the cheapest flash loan route for a token and amount. ' +
        'Compares all protocols (Kamino, Marginfi, Jupiter Lend) and returns the optimal source. ' +
        'This is what makes VAEA unique — no other tool aggregates flash loan sources on Solana.',
      parameters: FindBestRouteParameters,
      async execute(_walletClient: any, params: FindBestRouteParams) {
        const route = await client.findBestRoute(params.token, params.amount);
        return {
          token: route.token_symbol,
          amount: route.amount,
          amount_usd: route.amount_usd,
          best_route: route.candidates?.[0]
            ? {
                protocol: route.candidates[0].protocol,
                total_cost_bps: route.candidates[0].total_cost_bps,
                total_cost_usd: route.candidates[0].total_cost_usd,
              }
            : null,
          all_candidates: (route.candidates ?? []).map((c: any) => ({
            protocol: c.protocol,
            available: c.available_liquidity,
            cost_bps: c.total_cost_bps,
            feasible: c.feasible,
          })),
          reasoning: route.reasoning,
        };
      },
    };
  }

  // ── Tool 4: Check Profitability ───────────────────────

  private checkProfitability(): GoatTool {
    const client = this.client;
    return {
      name: 'vaea_check_profitability',
      description:
        'Calculate whether a flash loan trade is PROFITABLE after all fees ' +
        '(VAEA fee, gas, priority fee, Jito tip). ALWAYS use this before executing. ' +
        'Returns a clear verdict with net profit/loss. This is a safety guard.',
      parameters: CheckProfitabilityParameters,
      async execute(_walletClient: any, params: CheckProfitabilityParams) {
        const quote = await client.getQuote(params.token, params.amount);
        const vaea_fee = quote.fee_breakdown?.total_fee_sol ?? 0;
        const network_fee = 0.000005;
        const priority_fee = params.priority_fee_sol ?? 0;
        const jito_tip = params.jito_tip_sol ?? 0;
        const total_cost = vaea_fee + network_fee + priority_fee + jito_tip;
        const net_profit = params.expected_revenue_sol - total_cost;
        const is_profitable = net_profit > 0;

        return {
          verdict: is_profitable ? '✅ PROFITABLE' : '❌ NOT PROFITABLE',
          expected_revenue_sol: params.expected_revenue_sol,
          costs: { vaea_fee, network_fee, priority_fee, jito_tip, total_cost },
          net_profit_sol: net_profit,
          recommendation: is_profitable
            ? `Execute: +${net_profit.toFixed(6)} SOL profit after all fees.`
            : `Skip: -${Math.abs(net_profit).toFixed(6)} SOL loss. The trade costs more than it earns.`,
        };
      },
    };
  }

  // ── Tool 5: Build Flash Loan ──────────────────────────

  private buildFlashLoan(): GoatTool {
    const client = this.client;
    return {
      name: 'vaea_build_flash_loan',
      description:
        'BUILD an atomic flash loan transaction. Returns prefix and suffix instructions. ' +
        'Insert YOUR logic (swap, liquidation, arb) between prefix and suffix. ' +
        'Structure: [prefix] → [YOUR LOGIC] → [suffix]. ' +
        'SECURITY: builds only, never signs. Transaction is ATOMIC — if repay fails, everything reverts. ' +
        'user_pubkey is auto-filled from your wallet if omitted.',
      parameters: BuildFlashLoanParameters,
      async execute(walletClient: any, params: BuildFlashLoanParams) {
        // Auto-fill user_pubkey from wallet if not provided
        let pubkey = params.user_pubkey;
        if (!pubkey) {
          try {
            pubkey = walletClient.getAddress?.() ?? walletClient.publicKey?.toBase58?.();
          } catch {
            throw new Error(
              'user_pubkey not provided and could not be auto-detected from wallet. ' +
              'Please provide user_pubkey explicitly.',
            );
          }
        }
        if (!pubkey) {
          throw new Error(
            'user_pubkey is required. Provide it in the parameters or ensure your wallet client exposes getAddress().',
          );
        }
        validatePubkey(pubkey, 'user_pubkey');

        const result = await client.build({
          token: params.token,
          amount: params.amount,
          user_pubkey: pubkey,
          max_fee_bps: params.max_fee_bps,
        });

        return {
          prefix_instructions: result.prefix_instructions,
          suffix_instructions: result.suffix_instructions,
          lookup_tables: result.lookup_tables,
          estimated_fee_lamports: result.estimated_fee_lamports,
          instruction_count: result.instruction_count,
          _agent_hint: {
            usage: 'Assemble TX as: [...prefix_instructions, ...YOUR_INSTRUCTIONS, ...suffix_instructions]',
            next_step: 'Create VersionedTransaction, add lookup tables, sign, send via RPC or Jito.',
            security: 'ATOMIC: if repay fails, entire TX reverts. Zero risk.',
          },
        };
      },
    };
  }
}
