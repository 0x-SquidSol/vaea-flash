use solana_program::pubkey::Pubkey;
use crate::constants::FLASH_STATE_DISCRIMINATOR;

/// FlashState v2 — mirror of the on-chain struct (99 bytes total with discriminator).
///
/// Seeds: [b"flash", payer, token_mint]
/// Owner: VAEA Flash program
///
/// Layout (99 bytes):
/// - [0..8]   discriminator (Anchor)
/// - [8..40]  payer (Pubkey)
/// - [40..72] token_mint (Pubkey)
/// - [72..80] amount (u64 LE)
/// - [80..88] fee_lamports (u64 LE)
/// - [88]     source_tier (u8: 0=SDK, 1=UI, 2=Protocol)
/// - [89..97] slot_created (u64 LE)
/// - [97]     bump (u8)
/// - [98]     version (u8: 1=current)
#[derive(Debug, Clone, Copy)]
pub struct FlashState {
    pub payer: Pubkey,       // 32
    pub token_mint: Pubkey,  // 32
    pub amount: u64,         // 8
    pub fee_lamports: u64,   // 8
    pub source_tier: u8,     // 1  — 0=SDK, 1=UI, 2=Protocol
    pub slot_created: u64,   // 8  — anti-replay
    pub bump: u8,            // 1
    pub version: u8,         // 1  — v1 = current
}

/// Source tier enum for better ergonomics
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FlashTier {
    /// SDK integration — 2 bps (0.02%)
    SDK = 0,
    /// UI / frontend — 2 bps (0.02%)
    UI = 1,
    /// Protocol CPI — 2 bps (0.02%)
    Protocol = 2,
}

impl FlashState {
    /// Account data size (without discriminator): 91 bytes
    pub const DATA_LEN: usize = 32 + 32 + 8 + 8 + 1 + 8 + 1 + 1;
    /// Account total size (with 8-byte Anchor discriminator): 99 bytes
    pub const ACCOUNT_LEN: usize = 8 + Self::DATA_LEN;
    /// Current version
    pub const CURRENT_VERSION: u8 = 1;

    /// Deserialize FlashState from raw account data (includes 8-byte discriminator).
    ///
    /// Performs discriminator validation to prevent spoofed accounts.
    pub fn try_from_slice(data: &[u8]) -> Result<Self, &'static str> {
        if data.len() < Self::ACCOUNT_LEN {
            return Err("FlashState data too short");
        }

        // P1 FIX: Verify Anchor discriminator BEFORE deserializing
        let disc: [u8; 8] = data[0..8].try_into().map_err(|_| "bad discriminator")?;
        if disc != FLASH_STATE_DISCRIMINATOR {
            return Err("Invalid FlashState discriminator — not a VAEA FlashState account");
        }

        // Skip 8-byte Anchor discriminator
        let d = &data[8..];

        let payer = Pubkey::try_from(&d[0..32]).map_err(|_| "bad payer")?;
        let token_mint = Pubkey::try_from(&d[32..64]).map_err(|_| "bad mint")?;
        let amount = u64::from_le_bytes(d[64..72].try_into().map_err(|_| "bad amount")?);
        let fee_lamports = u64::from_le_bytes(d[72..80].try_into().map_err(|_| "bad fee")?);
        let source_tier = d[80];
        let slot_created = u64::from_le_bytes(d[81..89].try_into().map_err(|_| "bad slot")?);
        let bump = d[89];
        let version = if d.len() > 90 { d[90] } else { 0 }; // Backward compat with 98-byte v1

        Ok(Self {
            payer,
            token_mint,
            amount,
            fee_lamports,
            source_tier,
            slot_created,
            bump,
            version,
        })
    }

    /// Get the source tier as an enum
    pub fn tier(&self) -> Option<FlashTier> {
        match self.source_tier {
            0 => Some(FlashTier::SDK),
            1 => Some(FlashTier::UI),
            2 => Some(FlashTier::Protocol),
            _ => None,
        }
    }
}
