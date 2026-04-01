/**
 * VAEA Flash — Local Instruction Builder
 *
 * Constructs begin_flash and end_flash instructions 100% client-side.
 * Eliminates the HTTP call to /v1/build — saves ~80-100ms per TX.
 *
 * This is possible because ALL instruction data is deterministic:
 * - PDA seeds: [b"flash", payer, token_mint], [b"config"], [b"fee_vault"]
 * - Discriminators: sha256("global:begin_flash")[..8]
 * - Account lists: 5 fixed accounts per IX
 * - Fee: 2 bps — v2 Zero-CPI
 *
 * Zero RPC, zero HTTP, zero external dependency.
 */

import {
  PublicKey,
  TransactionInstruction,
  SystemProgram,
  SYSVAR_INSTRUCTIONS_PUBKEY,
} from '@solana/web3.js';
import { createHash } from 'crypto';
import { VAEA_PROGRAM_ID } from './types';

// ═══════════════════════════════════════════════════════════
//  Constants (mirrored from backend/vaea-core/src/constants.rs)
// ═══════════════════════════════════════════════════════════

const PROGRAM_ID = new PublicKey(VAEA_PROGRAM_ID);

/** SDK fee: 2 bps (0.02%) */
export const FEE_BPS_SDK = 2;
/** UI fee: 2 bps (0.02%) — unified */
export const FEE_BPS_UI = 2;
/** Protocol CPI fee: 2 bps (0.02%) — unified */
export const FEE_BPS_CPI = 2;

/** Token registry — all mints and decimals for local IX construction */
export const TOKEN_REGISTRY: Record<string, { mint: PublicKey; decimals: number }> = {
  SOL:      { mint: new PublicKey('So11111111111111111111111111111111111111112'),   decimals: 9 },
  USDC:     { mint: new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), decimals: 6 },
  USDT:     { mint: new PublicKey('Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB'), decimals: 6 },
  JitoSOL:  { mint: new PublicKey('J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn'), decimals: 9 },
  JupSOL:   { mint: new PublicKey('jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v'), decimals: 9 },
  JUP:      { mint: new PublicKey('JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'), decimals: 6 },
  JLP:      { mint: new PublicKey('27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4'), decimals: 6 },
  cbBTC:    { mint: new PublicKey('cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij'),  decimals: 8 },
  mSOL:     { mint: new PublicKey('mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So'), decimals: 9 },
  bSOL:     { mint: new PublicKey('bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1'), decimals: 9 },
  INF:      { mint: new PublicKey('5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm'), decimals: 9 },
  laineSOL: { mint: new PublicKey('LAinEtNLgpmCP9Rvsf5Hn8W6EhNiKLZQti1xfWMLy6X'), decimals: 9 },
};

// ═══════════════════════════════════════════════════════════
//  Anchor Discriminators (pre-computed, never change)
// ═══════════════════════════════════════════════════════════

function anchorDiscriminator(name: string): Buffer {
  return createHash('sha256')
    .update(`global:${name}`)
    .digest()
    .subarray(0, 8);
}

// Cache them — they're constants
const DISC_BEGIN_FLASH = anchorDiscriminator('begin_flash');
const DISC_END_FLASH = anchorDiscriminator('end_flash');

// ═══════════════════════════════════════════════════════════
//  PDA derivation (deterministic, no RPC needed)
// ═══════════════════════════════════════════════════════════

/** Derive flash_state PDA: [b"flash", payer, token_mint] */
function deriveFlashState(payer: PublicKey, tokenMint: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('flash'), payer.toBuffer(), tokenMint.toBuffer()],
    PROGRAM_ID,
  )[0];
}

/** Derive config PDA: [b"config"] */
function deriveConfig(): PublicKey {
  return PublicKey.findProgramAddressSync([Buffer.from('config')], PROGRAM_ID)[0];
}

/** Derive fee_vault PDA: [b"fee_vault"] */
function deriveFeeVault(): PublicKey {
  return PublicKey.findProgramAddressSync([Buffer.from('fee_vault')], PROGRAM_ID)[0];
}

// Cache static PDAs (they never change)
const CONFIG_PDA = deriveConfig();
const FEE_VAULT_PDA = deriveFeeVault();

// ═══════════════════════════════════════════════════════════
//  LocalBuilder — the core
// ═══════════════════════════════════════════════════════════

export interface LocalBuildParams {
  /** Payer public key */
  payer: PublicKey;
  /** Token symbol (e.g. "SOL", "mSOL") or mint PublicKey */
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
 *
 * @example
 * ```typescript
 * const { beginFlash, endFlash } = localBuild({
 *   payer: wallet.publicKey,
 *   token: 'SOL',
 *   amount: 1000,
 * });
 * const tx = new Transaction().add(beginFlash, myArbIx, endFlash);
 * ```
 */
export function localBuild(params: LocalBuildParams): LocalBuildResult {
  // 1. Resolve token
  let tokenMint: PublicKey;
  let decimals: number;

  if (params.token instanceof PublicKey) {
    tokenMint = params.token;
    // Find decimals from registry
    const entry = Object.values(TOKEN_REGISTRY).find(
      t => t.mint.equals(params.token as PublicKey)
    );
    decimals = entry?.decimals ?? 9; // default to 9 for unknown
  } else {
    const entry = TOKEN_REGISTRY[params.token];
    if (!entry) {
      throw new Error(`Unknown token: ${params.token}. Use PublicKey for custom tokens.`);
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
  const sourceTier = params.source === 'protocol' ? 2 : params.source === 'ui' ? 1 : 0; // 0=SDK, 1=UI, 2=Protocol
  const beginData = Buffer.alloc(8 + 32 + 8 + 8 + 1); // disc + mint + amount + fee + source_tier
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
  const endData = Buffer.alloc(8 + 8); // disc + amount_repaid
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
