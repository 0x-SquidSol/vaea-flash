/**
 * VAEA Flash — Local Instruction Builder
 *
 * Constructs begin_flash and end_flash instructions 100% client-side.
 * Eliminates the HTTP call to /v1/build — saves ~80-100ms per TX.
 *
 * Supports ALL 65+ tokens via dynamic registry synced from /v1/capacity.
 * Falls back to 12 core tokens if API is unavailable.
 *
 * Zero RPC, zero HTTP at build time, zero external dependency.
 */

import {
  PublicKey,
  TransactionInstruction,
  SystemProgram,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from '@solana/web3.js';
import { createHash } from 'crypto';
import { VAEA_PROGRAM_ID, VAEA_API_URL, TokenCapacity } from './types';

// ═══════════════════════════════════════════════════════════
//  Constants
// ═══════════════════════════════════════════════════════════

const PROGRAM_ID = new PublicKey(VAEA_PROGRAM_ID);

/** SDK fee: 2 bps (0.02%) */
export const FEE_BPS_SDK = 2;
/** UI fee: 2 bps (0.02%) — unified */
export const FEE_BPS_UI = 2;
/** Protocol CPI fee: 2 bps (0.02%) — unified */
export const FEE_BPS_CPI = 2;

// ═══════════════════════════════════════════════════════════
//  TokenRegistry — Dynamic with fallback
// ═══════════════════════════════════════════════════════════

/** Entry in the token registry — everything needed for local build + context */
export interface TokenEntry {
  symbol: string;
  mint: PublicKey;
  name: string;
  decimals: number;
  maxAmount: number;
  maxAmountUsd: number;
  sourceProtocol: string;
  routeType: string;
  status: string;
  logoUri?: string;
}

/** 12 core tokens as hardcoded fallback — always available even without API */
const FALLBACK_TOKENS: Record<string, { mint: string; decimals: number; name: string }> = {
  SOL:      { mint: 'So11111111111111111111111111111111111111112',   decimals: 9, name: 'Solana' },
  USDC:     { mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', decimals: 6, name: 'USD Coin' },
  USDT:     { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', decimals: 6, name: 'Tether USD' },
  JitoSOL:  { mint: 'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn', decimals: 9, name: 'Jito Staked SOL' },
  JupSOL:   { mint: 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v',  decimals: 9, name: 'Jupiter SOL' },
  JUP:      { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',  decimals: 6, name: 'Jupiter' },
  JLP:      { mint: '27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4', decimals: 6, name: 'Jupiter LP' },
  cbBTC:    { mint: 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij',  decimals: 8, name: 'Coinbase BTC' },
  mSOL:     { mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',  decimals: 9, name: 'Marinade SOL' },
  bSOL:     { mint: 'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1',  decimals: 9, name: 'Blaze SOL' },
  INF:      { mint: '5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm', decimals: 9, name: 'Infinity' },
  laineSOL: { mint: 'LAinEtNLgpmCP9Rvsf5Hn8W6EhNiKLZQti1xfWMLy6X',  decimals: 9, name: 'Laine SOL' },
};

/** Blacklisted symbols — known false positives */
const BLACKLIST = new Set(['EURCV', 'FBTC', 'USDCV', 'wstUSR']);

/**
 * Filter a token from the API response.
 * Returns true if the token is a valid, real token (not a LP, SPL pool, etc.)
 */
function isValidToken(t: TokenCapacity): boolean {
  const sym = t.symbol;
  // Always keep known core tokens
  if (sym in FALLBACK_TOKENS) return true;
  // Exclude blacklisted
  if (BLACKLIST.has(sym)) return false;
  // Exclude SPL Single Pool tokens
  if (t.name?.startsWith('SPL Single Pool')) return false;
  // Exclude Kamino LP tokens (kSOL-BSOL etc.)
  if (/^k[A-Z]+-[A-Z]+/.test(sym)) return false;
  // Must have a name
  if (!t.name || t.name === 'Unknown Token') return false;
  // Symbol must be human-readable (not a pubkey hash)
  if (sym.length >= 12 || sym.includes('...')) return false;
  return true;
}

/**
 * The global token registry — mutable, starts with 12 fallbacks, syncs to 65+
 *
 * Key: lowercase symbol (e.g. "sol", "wif")
 * Also indexed by mint address for Pubkey lookups
 */
export const TOKEN_REGISTRY: Map<string, TokenEntry> = new Map();

// Populate with fallbacks on module load
for (const [sym, entry] of Object.entries(FALLBACK_TOKENS)) {
  TOKEN_REGISTRY.set(sym.toLowerCase(), {
    symbol: sym,
    mint: new PublicKey(entry.mint),
    name: entry.name,
    decimals: entry.decimals,
    maxAmount: 0,
    maxAmountUsd: 0,
    sourceProtocol: 'unknown',
    routeType: 'direct',
    status: 'unknown',
  });
}

/** Whether the registry has been synced at least once */
let registrySynced = false;

/** Sync promise to avoid duplicate fetches */
let syncPromise: Promise<void> | null = null;

/**
 * Sync the token registry from the VAEA API.
 * Called automatically on first use, or manually for refresh.
 *
 * @param apiUrl - API base URL (default: VAEA_API_URL)
 * @returns Number of tokens in registry after sync
 */
export async function syncRegistry(apiUrl: string = VAEA_API_URL): Promise<number> {
  try {
    const res = await fetch(`${apiUrl}/v1/capacity`);
    if (!res.ok) return TOKEN_REGISTRY.size;
    const data = await res.json();
    if (!data.tokens?.length) return TOKEN_REGISTRY.size;

    updateRegistryFromCapacity(data.tokens);
    registrySynced = true;
    return TOKEN_REGISTRY.size;
  } catch {
    return TOKEN_REGISTRY.size;
  }
}

/**
 * Update the registry from a CapacityResponse.tokens array.
 * Called by syncRegistry() and by WarmCache on each refresh.
 */
export function updateRegistryFromCapacity(tokens: TokenCapacity[]): void {
  for (const t of tokens) {
    if (!isValidToken(t)) continue;
    try {
      const mint = new PublicKey(t.mint);
      const entry: TokenEntry = {
        symbol: t.symbol,
        mint,
        name: t.name || t.symbol,
        decimals: t.decimals,
        maxAmount: t.max_amount,
        maxAmountUsd: t.max_amount_usd,
        sourceProtocol: t.source_protocol,
        routeType: t.route_type,
        status: t.status,
        logoUri: (t as any).logo_uri,
      };
      // Index by symbol (lowercase)
      TOKEN_REGISTRY.set(t.symbol.toLowerCase(), entry);
      // Also index by mint (for Pubkey lookups)
      TOKEN_REGISTRY.set(t.mint, entry);
    } catch { /* skip invalid mints */ }
  }
  registrySynced = true;
}

/**
 * Ensure registry is synced (lazy init on first use).
 * Non-blocking if sync is already in progress.
 */
export async function ensureRegistrySynced(apiUrl: string = VAEA_API_URL): Promise<void> {
  if (registrySynced) return;
  if (!syncPromise) {
    syncPromise = syncRegistry(apiUrl).then(() => { syncPromise = null; });
  }
  await syncPromise;
}

/** Check if registry has been synced at least once */
export function isRegistrySynced(): boolean {
  return registrySynced;
}

/**
 * Look up a token by symbol or mint Pubkey.
 * Returns undefined if not found.
 */
export function getToken(token: string | PublicKey): TokenEntry | undefined {
  if (token instanceof PublicKey) {
    return TOKEN_REGISTRY.get(token.toBase58());
  }
  return TOKEN_REGISTRY.get(token.toLowerCase());
}

/**
 * Get all tokens in the registry (deduplicated by symbol).
 */
export function getAllTokens(): TokenEntry[] {
  const seen = new Set<string>();
  const result: TokenEntry[] = [];
  for (const entry of TOKEN_REGISTRY.values()) {
    if (seen.has(entry.symbol)) continue;
    seen.add(entry.symbol);
    result.push(entry);
  }
  return result.sort((a, b) => b.maxAmountUsd - a.maxAmountUsd);
}

// ═══════════════════════════════════════════════════════════
//  Anchor Discriminators (pre-computed, never change)
// ═══════════════════════════════════════════════════════════

function anchorDiscriminator(name: string): Buffer {
  return createHash('sha256')
    .update(`global:${name}`)
    .digest()
    .subarray(0, 8);
}

const DISC_BEGIN_FLASH = anchorDiscriminator('begin_flash');
const DISC_END_FLASH = anchorDiscriminator('end_flash');

// ═══════════════════════════════════════════════════════════
//  PDA derivation (deterministic, no RPC needed)
// ═══════════════════════════════════════════════════════════

function deriveFlashState(payer: PublicKey, tokenMint: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('flash'), payer.toBuffer(), tokenMint.toBuffer()],
    PROGRAM_ID,
  )[0];
}

function deriveConfig(): PublicKey {
  return PublicKey.findProgramAddressSync([Buffer.from('config')], PROGRAM_ID)[0];
}

function deriveFeeVault(): PublicKey {
  return PublicKey.findProgramAddressSync([Buffer.from('fee_vault')], PROGRAM_ID)[0];
}

const CONFIG_PDA = deriveConfig();
const FEE_VAULT_PDA = deriveFeeVault();

// ═══════════════════════════════════════════════════════════
//  LocalBuilder — the core
// ═══════════════════════════════════════════════════════════

export interface LocalBuildParams {
  /** Payer public key */
  payer: PublicKey;
  /** Token symbol (e.g. "SOL", "WIF") or mint PublicKey */
  token: string | PublicKey;
  /** Amount in human units (e.g. 1000 for 1000 SOL) */
  amount: number;
  /** Fee source: 'sdk' | 'ui' | 'protocol' — all 2 bps (0.02%) */
  source?: 'sdk' | 'ui' | 'protocol';
}

export interface LocalBuildResult {
  /** begin_flash instruction */
  beginFlash: TransactionInstruction;
  /** end_flash instruction */
  endFlash: TransactionInstruction;
  /** Token mint used */
  tokenMint: PublicKey;
  /** Decimals for this token */
  decimals: number;
  /** Expected fee in native units */
  expectedFeeNative: bigint;
}

/**
 * Build begin_flash and end_flash instructions 100% locally.
 *
 * **Zero network calls.** ~0.1ms execution time.
 * Supports ALL 65+ tokens when registry is synced.
 *
 * @example
 * ```typescript
 * const { beginFlash, endFlash } = localBuild({
 *   payer: wallet.publicKey,
 *   token: 'WIF',     // ← works with all 65+ tokens
 *   amount: 50000,
 * });
 * const tx = new Transaction().add(beginFlash, myArbIx, endFlash);
 * ```
 */
export function localBuild(params: LocalBuildParams): LocalBuildResult {
  // 1. Resolve token from dynamic registry
  let tokenMint: PublicKey;
  let decimals: number;

  if (params.token instanceof PublicKey) {
    tokenMint = params.token;
    const entry = getToken(params.token);
    decimals = entry?.decimals ?? 9;
  } else {
    const entry = getToken(params.token);
    if (!entry) {
      const available = getAllTokens().map(t => t.symbol).join(', ');
      throw new Error(
        `Unknown token: ${params.token}. ` +
        `Available: ${available}. ` +
        `Use PublicKey for unlisted tokens, or call syncRegistry() first.`
      );
    }
    tokenMint = entry.mint;
    decimals = entry.decimals;
  }

  // 2. Calculate fee
  const feeBps = params.source === 'protocol' ? FEE_BPS_CPI : params.source === 'ui' ? FEE_BPS_UI : FEE_BPS_SDK;
  const decimalsFactor = BigInt(10 ** decimals);
  const amountNative = BigInt(Math.floor(params.amount * Number(decimalsFactor)));
  const expectedFeeNative = amountNative * BigInt(feeBps) / 10_000n;

  // 3. Derive PDA
  const flashState = deriveFlashState(params.payer, tokenMint);

  // 4. Build begin_flash instruction data (v2: includes source_tier)
  const sourceTier = params.source === 'protocol' ? 2 : params.source === 'ui' ? 1 : 0;
  const beginData = Buffer.alloc(8 + 32 + 8 + 8 + 1);
  DISC_BEGIN_FLASH.copy(beginData, 0);
  tokenMint.toBuffer().copy(beginData, 8);
  beginData.writeBigUInt64LE(amountNative, 40);
  beginData.writeBigUInt64LE(expectedFeeNative, 48);
  beginData.writeUInt8(sourceTier, 56);

  const beginFlash = new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: params.payer, isSigner: true, isWritable: true },
      { pubkey: flashState,   isSigner: false, isWritable: true },
      { pubkey: CONFIG_PDA,   isSigner: false, isWritable: false },
      { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId,    isSigner: false, isWritable: false },
    ],
    data: beginData,
  });

  // 5. Build end_flash instruction data
  const endData = Buffer.alloc(8 + 8);
  DISC_END_FLASH.copy(endData, 0);
  endData.writeBigUInt64LE(amountNative, 8);

  const endFlash = new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: params.payer,    isSigner: true,  isWritable: true },
      { pubkey: flashState,      isSigner: false, isWritable: true },
      { pubkey: FEE_VAULT_PDA,   isSigner: false, isWritable: true },
      { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId,    isSigner: false, isWritable: false },
    ],
    data: endData,
  });

  return { beginFlash, endFlash, tokenMint, decimals, expectedFeeNative };
}
