use anchor_lang::prelude::*;

#[account]
pub struct Config {
    pub authority: Pubkey,   // 32
    pub fee_bps: u16,        // 2  — SDK fee (0.02%)
    pub ui_fee_bps: u16,     // 2  — UI fee (0.03%)
    pub cpi_fee_bps: u16,    // 2  — Protocol CPI fee (0.05%)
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
    pub version: u8,         // 1  — v1 = current, allows future upgrades
}
impl FlashState {
    pub const LEN: usize = 8 + 32 + 32 + 8 + 8 + 1 + 8 + 1 + 1; // 99
    pub const VERSION: u8 = 1;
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
