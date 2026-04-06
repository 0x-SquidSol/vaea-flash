use anchor_lang::prelude::*;

#[account]
pub struct Config {
    pub authority: Pubkey,   // 32
    pub fee_bps: u16,        // 2  — Universal fee: 2 bps (0.02%) for ALL tiers
    pub ui_fee_bps: u16,     // 2  — Reserved for future UI-specific pricing
    pub _reserved: u16,      // 2  — Unused (was cpi_fee_bps) — keeps on-chain layout
    pub paused: bool,        // 1
    pub bump: u8,            // 1
}
impl Config {
    pub const LEN: usize = 8 + 32 + 2 + 2 + 2 + 1 + 1; // 48
}

#[account]
pub struct FlashState {
    pub payer: Pubkey,       // 32
    pub token_mint: Pubkey,  // 32
    pub amount: u64,         // 8
    pub fee_lamports: u64,   // 8
    pub source_tier: u8,     // 1  — 0=SDK, 1=UI, 2=Protocol
    pub slot_created: u64,   // 8  — anti-replay: slot when created
    pub bump: u8,            // 1
    pub version: u8,         // 1  — v2 = current
    // ── CTX v2 Security Fields (derived from sysvar, unfakeable) ──
    pub ix_index: u8,        // 1  — position of begin_flash in the TX
    pub gap: u8,             // 1  — number of IX between begin_flash and end_flash
    pub num_ix: u8,          // 1  — total instructions in the TX
}
impl FlashState {
    pub const LEN: usize = 8 + 32 + 32 + 8 + 8 + 1 + 8 + 1 + 1 + 1 + 1 + 1; // 102
    pub const VERSION: u8 = 2;
}

// ═══════════════════════════════════════════════════════════
//  On-chain Events — trackable by Helius, Triton, indexers
// ═══════════════════════════════════════════════════════════

#[event]
pub struct FlashLoanStarted {
    pub payer: Pubkey,
    pub token_mint: Pubkey,
    pub amount: u64,
    pub fee_lamports: u64,
    pub tier: u8,
    pub slot: u64,
    pub version: u8,
    // CTX v2
    pub ix_index: u8,
    pub gap: u8,
    pub num_ix: u8,
}

#[event]
pub struct FlashLoanCompleted {
    pub payer: Pubkey,
    pub token_mint: Pubkey,
    pub amount: u64,
    pub fee_collected: u64,
    pub tier: u8,
    pub slot: u64,
}

#[event]
pub struct FeesWithdrawn {
    pub authority: Pubkey,
    pub amount: u64,
    pub remaining: u64,
}
