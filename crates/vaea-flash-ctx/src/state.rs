use solana_program::pubkey::Pubkey;
use crate::constants::FLASH_STATE_DISCRIMINATOR;

/// FlashState v2 — mirror of the on-chain struct.
///
/// Seeds: [b"flash", payer, token_mint]
/// Owner: VAEA Flash program
///
/// Layout v2 (102 bytes):
/// - [0..8]   discriminator (Anchor)
/// - [8..40]  payer (Pubkey)
/// - [40..72] token_mint (Pubkey)
/// - [72..80] amount (u64 LE)
/// - [80..88] fee_lamports (u64 LE)
/// - [88]     source_tier (u8: 0=SDK, 1=UI, 2=Protocol)
/// - [89..97] slot_created (u64 LE)
/// - [97]     bump (u8)
/// - [98]     version (u8: 2=current)
/// - [99]     ix_index (u8) — position of begin_flash in the TX
/// - [100]    gap (u8) — number of IX between begin_flash and end_flash
/// - [101]    num_ix (u8) — total instructions in the TX
#[derive(Debug, Clone, Copy)]
pub struct FlashState {
    pub payer: Pubkey,       // 32
    pub token_mint: Pubkey,  // 32
    pub amount: u64,         // 8
    pub fee_lamports: u64,   // 8
    pub source_tier: u8,     // 1  — 0=SDK, 1=UI, 2=Protocol
    pub slot_created: u64,   // 8  — anti-replay
    pub bump: u8,            // 1
    pub version: u8,         // 1  — v2 = current
    // CTX v2 Security Fields (unfakeable — derived from sysvar)
    pub ix_index: u8,        // 1  — position of begin_flash in the TX
    pub gap: u8,             // 1  — IX between begin_flash and end_flash
    pub num_ix: u8,          // 1  — total instructions in the TX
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
    /// Account data size v1 (without discriminator): 91 bytes
    pub const DATA_LEN_V1: usize = 32 + 32 + 8 + 8 + 1 + 8 + 1 + 1;
    /// Account total size v1: 99 bytes
    pub const ACCOUNT_LEN_V1: usize = 8 + Self::DATA_LEN_V1;

    /// Account data size v2 (without discriminator): 94 bytes
    pub const DATA_LEN: usize = 32 + 32 + 8 + 8 + 1 + 8 + 1 + 1 + 1 + 1 + 1;
    /// Account total size v2 (with 8-byte Anchor discriminator): 102 bytes
    pub const ACCOUNT_LEN: usize = 8 + Self::DATA_LEN;
    /// Current version
    pub const CURRENT_VERSION: u8 = 2;

    /// Deserialize FlashState from raw account data (includes 8-byte discriminator).
    ///
    /// Performs discriminator validation to prevent spoofed accounts.
    /// Backward compatible: accepts both v1 (99 bytes) and v2 (102 bytes) accounts.
    pub fn try_from_slice(data: &[u8]) -> Result<Self, &'static str> {
        // Accept both v1 (99 bytes) and v2 (102 bytes)
        if data.len() < Self::ACCOUNT_LEN_V1 {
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
        let version = if d.len() > 90 { d[90] } else { 0 };

        // CTX v2 fields — default to 0 for v1 accounts
        let (ix_index, gap, num_ix) = if d.len() >= 94 {
            (d[91], d[92], d[93])
        } else {
            (0, 0, 0) // v1 account — security fields not available
        };

        Ok(Self {
            payer,
            token_mint,
            amount,
            fee_lamports,
            source_tier,
            slot_created,
            bump,
            version,
            ix_index,
            gap,
            num_ix,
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

    /// Check if this FlashState has v2 security fields.
    /// Returns false for v1 accounts (pre-upgrade).
    pub fn has_security_fields(&self) -> bool {
        self.version >= 2
    }
}
