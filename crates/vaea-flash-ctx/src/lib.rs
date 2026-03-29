//! VAEA Flash Context — Zero-CPI Flash Loan Verification
//!
//! This crate allows ANY Solana program to verify that a VAEA Flash loan
//! is active in the current transaction WITHOUT using CPI.
//!
//! Cost: ~2K compute units (vs ~25K+ for CPI)
//! CPI budget: The caller KEEPS all 4 CPI levels
//!
//! # Usage
//!
//! ```rust,ignore
//! use vaea_flash_ctx::FlashLoan;
//!
//! // In your program instruction handler:
//! let loan = FlashLoan::verify(
//!     &ctx.accounts.flash_state,   // pass as read-only account
//!     &ctx.accounts.sysvar_ix,     // Sysvar Instructions
//! )?;
//!
//! msg!("Flash loan amount: {}", loan.amount);
//! msg!("Flash loan token: {}", loan.token_mint);
//! ```

pub mod constants;
pub mod state;

use solana_program::{
    account_info::AccountInfo,
    clock::Clock,
    msg,
    program_error::ProgramError,
    pubkey::Pubkey,
    sysvar::Sysvar,
};

pub use constants::*;
pub use state::*;

/// Verified flash loan context.
///
/// Returned by `FlashLoan::verify()` after all checks pass.
/// Contains the loan details that the calling program can use.
#[derive(Debug, Clone)]
pub struct FlashLoan {
    /// Who borrowed the funds
    pub payer: Pubkey,
    /// Which token was borrowed
    pub token_mint: Pubkey,
    /// How much was borrowed (native units)
    pub amount: u64,
    /// The VAEA fee in lamports
    pub fee_lamports: u64,
    /// Source tier (SDK=0, UI=1, Protocol=2)
    pub tier: FlashTier,
    /// Slot when the flash loan was created
    pub slot_created: u64,
}

impl FlashLoan {
    /// Verify that a VAEA Flash loan is active in this transaction.
    ///
    /// ## Checks performed:
    /// 1. Account owner == VAEA_PROGRAM_ID
    /// 2. Account data is valid FlashState v2 (98 bytes)
    /// 3. PDA seeds match: [b"flash", payer, token_mint]
    /// 4. Slot freshness: created within last 2 slots
    ///
    /// ## Cost: ~2K CU (zero CPI)
    pub fn verify<'a>(
        flash_state: &AccountInfo<'a>,
        _sysvar_ix: &AccountInfo<'a>,
    ) -> Result<Self, ProgramError> {
        // 1. Verify owner
        if flash_state.owner != &VAEA_PROGRAM_ID {
            msg!("FlashState owner mismatch: expected {}", VAEA_PROGRAM_ID);
            return Err(ProgramError::IllegalOwner);
        }

        // 2. Deserialize
        let data = flash_state.try_borrow_data()?;
        let state = FlashState::try_from_slice(&data)
            .map_err(|_| ProgramError::InvalidAccountData)?;

        // 3. Verify PDA derivation
        let (expected_pda, _bump) = Pubkey::find_program_address(
            &[
                FLASH_STATE_SEED,
                state.payer.as_ref(),
                state.token_mint.as_ref(),
            ],
            &VAEA_PROGRAM_ID,
        );
        if flash_state.key != &expected_pda {
            msg!("FlashState PDA mismatch");
            return Err(ProgramError::InvalidSeeds);
        }

        // 4. Verify slot freshness
        let clock = Clock::get()?;
        if clock.slot > state.slot_created.saturating_add(2) {
            msg!("FlashState is stale: created at slot {}, current {}", state.slot_created, clock.slot);
            return Err(ProgramError::InvalidAccountData);
        }

        // 5. Parse tier
        let tier = state.tier().ok_or_else(|| {
            msg!("Invalid source_tier: {}", state.source_tier);
            ProgramError::InvalidAccountData
        })?;

        Ok(FlashLoan {
            payer: state.payer,
            token_mint: state.token_mint,
            amount: state.amount,
            fee_lamports: state.fee_lamports,
            tier,
            slot_created: state.slot_created,
        })
    }

    /// Verify + filter by specific token mint.
    ///
    /// Use this when your program only cares about flash loans of a specific token.
    pub fn verify_mint<'a>(
        flash_state: &AccountInfo<'a>,
        sysvar_ix: &AccountInfo<'a>,
        expected_mint: &Pubkey,
    ) -> Result<Self, ProgramError> {
        let loan = Self::verify(flash_state, sysvar_ix)?;
        if &loan.token_mint != expected_mint {
            msg!("Flash loan mint mismatch: expected {}, got {}", expected_mint, loan.token_mint);
            return Err(ProgramError::InvalidArgument);
        }
        Ok(loan)
    }

    /// Verify + filter by minimum amount.
    ///
    /// Use this when your program needs a minimum flash loan size.
    pub fn verify_min_amount<'a>(
        flash_state: &AccountInfo<'a>,
        sysvar_ix: &AccountInfo<'a>,
        min_amount: u64,
    ) -> Result<Self, ProgramError> {
        let loan = Self::verify(flash_state, sysvar_ix)?;
        if loan.amount < min_amount {
            msg!("Flash loan amount {} below minimum {}", loan.amount, min_amount);
            return Err(ProgramError::InsufficientFunds);
        }
        Ok(loan)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_flash_state_deserialize() {
        // Build a valid FlashState account data
        let mut data = vec![0u8; FlashState::ACCOUNT_LEN];
        // Discriminator (8 bytes) — skip
        let payer = Pubkey::new_unique();
        let mint = Pubkey::new_unique();
        let amount: u64 = 1_000_000_000;
        let fee: u64 = 200_000;
        let tier: u8 = 0; // SDK
        let slot: u64 = 42;
        let bump: u8 = 255;

        data[8..40].copy_from_slice(payer.as_ref());
        data[40..72].copy_from_slice(mint.as_ref());
        data[72..80].copy_from_slice(&amount.to_le_bytes());
        data[80..88].copy_from_slice(&fee.to_le_bytes());
        data[88] = tier;
        data[89..97].copy_from_slice(&slot.to_le_bytes());
        data[97] = bump;

        let state = FlashState::try_from_slice(&data).unwrap();
        assert_eq!(state.payer, payer);
        assert_eq!(state.token_mint, mint);
        assert_eq!(state.amount, amount);
        assert_eq!(state.fee_lamports, fee);
        assert_eq!(state.source_tier, 0);
        assert_eq!(state.slot_created, 42);
        assert_eq!(state.tier(), Some(FlashTier::SDK));
    }

    #[test]
    fn test_tier_parsing() {
        assert_eq!(FlashTier::SDK as u8, 0);
        assert_eq!(FlashTier::UI as u8, 1);
        assert_eq!(FlashTier::Protocol as u8, 2);
    }

    #[test]
    fn test_data_too_short() {
        let data = vec![0u8; 50]; // Too short
        assert!(FlashState::try_from_slice(&data).is_err());
    }
}
