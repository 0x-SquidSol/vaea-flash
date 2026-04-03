//! VAEA Flash Context — Zero-CPI Flash Loan Verification
//!
//! This crate allows ANY Solana program to verify that a VAEA Flash loan
//! is active in the current transaction WITHOUT using CPI.
//!
//! Cost: ~2K compute units (vs ~25K+ for CPI)
//! CPI budget: The caller KEEPS all 4 CPI levels
//!
//! # Quick Start (1-liner with FlashGuard)
//!
//! ```rust,ignore
//! use vaea_flash_ctx::FlashGuard;
//!
//! #[derive(Accounts)]
//! pub struct MyInstruction<'info> {
//!     pub user: Signer<'info>,
//!     pub flash_guard: FlashGuard<'info>,  // 1 line = full verification
//! }
//!
//! pub fn handler(ctx: Context<MyInstruction>) -> Result<()> {
//!     let loan = ctx.accounts.flash_guard.verify()?;
//!     msg!("Flash loan: {} of {}", loan.amount, loan.token_mint);
//!     Ok(())
//! }
//! ```
//!
//! # Manual Usage
//!
//! ```rust,ignore
//! use vaea_flash_ctx::FlashLoan;
//!
//! let loan = FlashLoan::verify(
//!     &ctx.accounts.flash_state,
//!     &ctx.accounts.sysvar_ix,
//! )?;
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
    sysvar::instructions::{load_current_index_checked, load_instruction_at_checked},
};

pub use constants::*;
pub use state::*;

// ═══════════════════════════════════════════════════════════
//  FlashLoan — Core verification struct
// ═══════════════════════════════════════════════════════════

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
    /// FlashState version (2 = current with security fields)
    pub version: u8,
    // ── CTX v2 Security Fields ──
    /// Position of begin_flash in the transaction (0-indexed)
    pub ix_index: u8,
    /// Number of instructions between begin_flash and end_flash
    pub gap: u8,
    /// Total instructions in the transaction
    pub num_ix: u8,
}

/// Security policy for flash loan validation.
///
/// Use this to define acceptable transaction structures for your protocol.
/// Rejects transactions that don't match the policy.
///
/// # Example
///
/// ```rust,ignore
/// let policy = FlashPolicy {
///     max_gap: Some(5),      // Max 5 IX between begin/end
///     max_ix: Some(10),      // Max 10 total IX in TX
///     max_ix_index: Some(2), // begin_flash must be in first 3 positions
/// };
/// let loan = guard.verify_with_policy(&policy)?;
/// ```
#[derive(Debug, Clone, Default)]
pub struct FlashPolicy {
    /// Maximum allowed gap between begin_flash and end_flash.
    /// None = no limit.
    pub max_gap: Option<u8>,
    /// Maximum total instructions in the transaction.
    /// None = no limit.
    pub max_ix: Option<u8>,
    /// Maximum position index for begin_flash.
    /// None = no limit.
    pub max_ix_index: Option<u8>,
}

impl FlashLoan {
    /// Verify that a VAEA Flash loan is active in this transaction.
    ///
    /// ## Checks performed:
    /// 1. Account owner == VAEA_PROGRAM_ID
    /// 2. Anchor discriminator matches FlashState
    /// 3. Account data is valid FlashState (102 bytes v2, 99 bytes v1)
    /// 4. PDA seeds match: [b"flash", payer, token_mint]
    /// 5. Slot freshness: created within last 2 slots
    /// 6. TX contains both begin_flash AND end_flash instructions (sysvar introspection)
    ///
    /// ## Cost: ~2-3K CU (zero CPI)
    pub fn verify<'a>(
        flash_state: &AccountInfo<'a>,
        sysvar_ix: &AccountInfo<'a>,
    ) -> Result<Self, ProgramError> {
        // 1. Verify owner
        if flash_state.owner != &VAEA_PROGRAM_ID {
            msg!("FlashState owner mismatch: expected {}", VAEA_PROGRAM_ID);
            return Err(ProgramError::IllegalOwner);
        }

        // 2 + 3. Deserialize (includes discriminator check — P1 fix)
        let data = flash_state.try_borrow_data()?;
        let state = FlashState::try_from_slice(&data)
            .map_err(|e| {
                msg!("FlashState deserialization failed: {}", e);
                ProgramError::InvalidAccountData
            })?;

        // 4. Verify PDA derivation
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

        // 5. Verify slot freshness
        let clock = Clock::get()?;
        if clock.slot > state.slot_created.saturating_add(2) {
            msg!("FlashState is stale: created at slot {}, current {}", state.slot_created, clock.slot);
            return Err(ProgramError::InvalidAccountData);
        }

        // 6. P6 FIX: Verify begin_flash + end_flash exist in THIS transaction
        Self::verify_tx_structure(sysvar_ix)?;

        // 7. Parse tier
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
            version: state.version,
            ix_index: state.ix_index,
            gap: state.gap,
            num_ix: state.num_ix,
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

    /// Verify + filter by specific payer.
    ///
    /// Ensures the flash loan was initiated by a specific user.
    pub fn verify_payer<'a>(
        flash_state: &AccountInfo<'a>,
        sysvar_ix: &AccountInfo<'a>,
        expected_payer: &Pubkey,
    ) -> Result<Self, ProgramError> {
        let loan = Self::verify(flash_state, sysvar_ix)?;
        if &loan.payer != expected_payer {
            msg!("Flash loan payer mismatch");
            return Err(ProgramError::InvalidArgument);
        }
        Ok(loan)
    }

    /// Verify + enforce a security policy on transaction structure.
    ///
    /// Uses the v2 security fields (ix_index, gap, num_ix) to validate
    /// that the transaction matches the protocol's expected structure.
    pub fn verify_with_policy<'a>(
        flash_state: &AccountInfo<'a>,
        sysvar_ix: &AccountInfo<'a>,
        policy: &FlashPolicy,
    ) -> Result<Self, ProgramError> {
        let loan = Self::verify(flash_state, sysvar_ix)?;

        if !loan.has_security_fields() {
            msg!("FlashState v1 — security fields not available");
            return Err(ProgramError::InvalidAccountData);
        }

        if let Some(max_gap) = policy.max_gap {
            if loan.gap > max_gap {
                msg!("Gap {} exceeds max {}", loan.gap, max_gap);
                return Err(ProgramError::InvalidArgument);
            }
        }

        if let Some(max_ix) = policy.max_ix {
            if loan.num_ix > max_ix {
                msg!("TX has {} IX, max allowed {}", loan.num_ix, max_ix);
                return Err(ProgramError::InvalidArgument);
            }
        }

        if let Some(max_idx) = policy.max_ix_index {
            if loan.ix_index > max_idx {
                msg!("begin_flash at index {}, max allowed {}", loan.ix_index, max_idx);
                return Err(ProgramError::InvalidArgument);
            }
        }

        Ok(loan)
    }

    // ── Security helpers ──

    /// Check if this loan has v2 security fields.
    pub fn has_security_fields(&self) -> bool {
        self.version >= 2
    }

    /// Quick check: is this a "simple" flash loan?
    /// Simple = begin_flash at index 0 or 1, and gap ≤ 5.
    pub fn is_simple(&self) -> bool {
        self.ix_index <= 1 && self.gap <= 5
    }

    /// Quick check: does this transaction structure look abnormal?
    /// Abnormal = extreme instruction count or large gap between borrow and repay.
    pub fn is_suspicious(&self) -> bool {
        self.num_ix > 15 || self.gap > 10
    }

    // --- P6: Internal TX structure verification ---

    /// Verify that the current transaction contains both begin_flash and end_flash.
    /// This proves the flash loan is real and atomic within THIS TX.
    fn verify_tx_structure(sysvar_ix: &AccountInfo) -> Result<(), ProgramError> {
        // Verify sysvar address
        if sysvar_ix.key != &solana_program::sysvar::instructions::ID {
            msg!("Invalid sysvar_instructions account");
            return Err(ProgramError::InvalidArgument);
        }

        let _current = load_current_index_checked(sysvar_ix)
            .map_err(|_| ProgramError::InvalidAccountData)?;

        let mut found_begin = false;
        let mut found_end = false;
        let mut idx: usize = 0;

        // Scan all instructions in the TX
        while let Ok(ix) = load_instruction_at_checked(idx, sysvar_ix) {
            if ix.program_id == VAEA_PROGRAM_ID && ix.data.len() >= 8 {
                let disc: [u8; 8] = ix.data[0..8].try_into().unwrap_or([0; 8]);
                if disc == BEGIN_FLASH_DISCRIMINATOR {
                    found_begin = true;
                }
                if disc == END_FLASH_DISCRIMINATOR {
                    found_end = true;
                }
                if found_begin && found_end {
                    break; // Early exit — both found
                }
            }
            idx += 1;
        }

        if !found_begin || !found_end {
            msg!("TX missing begin_flash ({}) or end_flash ({})", found_begin, found_end);
            return Err(ProgramError::InvalidInstructionData);
        }

        Ok(())
    }
}

// ═══════════════════════════════════════════════════════════
//  A2: verify_multi — Verify N simultaneous flash loans
// ═══════════════════════════════════════════════════════════

/// Verify multiple simultaneous flash loans in the same transaction.
///
/// Used with VAEA's `borrowMulti()` SDK method which nests multiple
/// begin_flash/end_flash pairs in a single TX.
///
/// # Example
///
/// ```rust,ignore
/// let loans = verify_multi(
///     &[&flash_state_sol, &flash_state_usdc],
///     &sysvar_ix,
/// )?;
/// // loans[0] = SOL flash loan, loans[1] = USDC flash loan
/// ```
pub fn verify_multi<'a>(
    flash_states: &[&AccountInfo<'a>],
    sysvar_ix: &AccountInfo<'a>,
) -> Result<Vec<FlashLoan>, ProgramError> {
    // TX structure only needs to be verified once (all loans share the same TX)
    FlashLoan::verify_tx_structure(sysvar_ix)?;

    flash_states
        .iter()
        .map(|state| {
            // Skip TX structure re-verification for subsequent loans
            // (already verified above)
            verify_single_no_tx_check(state, sysvar_ix)
        })
        .collect()
}

/// Internal: verify a single FlashState WITHOUT re-checking TX structure.
/// Only used by verify_multi after TX structure is already confirmed.
fn verify_single_no_tx_check<'a>(
    flash_state: &AccountInfo<'a>,
    _sysvar_ix: &AccountInfo<'a>,
) -> Result<FlashLoan, ProgramError> {
    // 1. Verify owner
    if flash_state.owner != &VAEA_PROGRAM_ID {
        return Err(ProgramError::IllegalOwner);
    }

    // 2 + 3. Deserialize with discriminator check
    let data = flash_state.try_borrow_data()?;
    let state = FlashState::try_from_slice(&data)
        .map_err(|_| ProgramError::InvalidAccountData)?;

    // 4. Verify PDA
    let (expected_pda, _) = Pubkey::find_program_address(
        &[FLASH_STATE_SEED, state.payer.as_ref(), state.token_mint.as_ref()],
        &VAEA_PROGRAM_ID,
    );
    if flash_state.key != &expected_pda {
        return Err(ProgramError::InvalidSeeds);
    }

    // 5. Slot freshness
    let clock = Clock::get()?;
    if clock.slot > state.slot_created.saturating_add(2) {
        return Err(ProgramError::InvalidAccountData);
    }

    let tier = state.tier().ok_or(ProgramError::InvalidAccountData)?;

    Ok(FlashLoan {
        payer: state.payer,
        token_mint: state.token_mint,
        amount: state.amount,
        fee_lamports: state.fee_lamports,
        tier,
        slot_created: state.slot_created,
        version: state.version,
        ix_index: state.ix_index,
        gap: state.gap,
        num_ix: state.num_ix,
    })
}

// ═══════════════════════════════════════════════════════════
//  A1: FlashGuard — 1-line Anchor integration
// ═══════════════════════════════════════════════════════════

/// FlashGuard — minimal struct for Anchor integration.
///
/// Pass the FlashState PDA and sysvar instructions as accounts,
/// then call `.verify()` to get a verified `FlashLoan`.
///
/// # Example
///
/// ```rust,ignore
/// use vaea_flash_ctx::FlashGuard;
///
/// #[derive(Accounts)]
/// pub struct MySwap<'info> {
///     pub user: Signer<'info>,
///
///     /// CHECK: Verified by FlashGuard::verify()
///     pub flash_state: AccountInfo<'info>,
///
///     /// CHECK: Sysvar Instructions
///     #[account(address = solana_program::sysvar::instructions::ID)]
///     pub sysvar_ix: AccountInfo<'info>,
///     // ... rest of your accounts
/// }
///
/// pub fn handler(ctx: Context<MySwap>) -> Result<()> {
///     let guard = FlashGuard::new(
///         &ctx.accounts.flash_state,
///         &ctx.accounts.sysvar_ix,
///     );
///     let loan = guard.verify()?;
///
///     // Optional: verify it's for the right token
///     let loan = guard.verify_mint(&expected_mint)?;
///
///     // Optional: verify minimum amount
///     let loan = guard.verify_min_amount(1_000_000)?;
///
///     msg!("Verified flash loan: {} of {}", loan.amount, loan.token_mint);
///     Ok(())
/// }
/// ```
pub struct FlashGuard<'a, 'info> {
    flash_state: &'a AccountInfo<'info>,
    sysvar_ix: &'a AccountInfo<'info>,
}

impl<'a, 'info> FlashGuard<'a, 'info> {
    /// Create a new FlashGuard from account references.
    pub fn new(
        flash_state: &'a AccountInfo<'info>,
        sysvar_ix: &'a AccountInfo<'info>,
    ) -> Self {
        Self { flash_state, sysvar_ix }
    }

    /// Verify the flash loan is active and valid.
    /// Performs all 6 checks (owner, discriminator, PDA, slot, TX structure).
    pub fn verify(&self) -> Result<FlashLoan, ProgramError> {
        FlashLoan::verify(self.flash_state, self.sysvar_ix)
    }

    /// Verify + enforce a security policy.
    pub fn verify_with_policy(&self, policy: &FlashPolicy) -> Result<FlashLoan, ProgramError> {
        FlashLoan::verify_with_policy(self.flash_state, self.sysvar_ix, policy)
    }

    /// Verify + require specific token mint.
    pub fn verify_mint(&self, expected_mint: &Pubkey) -> Result<FlashLoan, ProgramError> {
        FlashLoan::verify_mint(self.flash_state, self.sysvar_ix, expected_mint)
    }

    /// Verify + require minimum amount.
    pub fn verify_min_amount(&self, min_amount: u64) -> Result<FlashLoan, ProgramError> {
        FlashLoan::verify_min_amount(self.flash_state, self.sysvar_ix, min_amount)
    }

    /// Verify + require specific payer.
    pub fn verify_payer(&self, expected_payer: &Pubkey) -> Result<FlashLoan, ProgramError> {
        FlashLoan::verify_payer(self.flash_state, self.sysvar_ix, expected_payer)
    }
}

// ═══════════════════════════════════════════════════════════
//  Utility: derive FlashState PDA address
// ═══════════════════════════════════════════════════════════

/// Derive the FlashState PDA address for a given payer + token mint.
///
/// Useful for building account lists off-chain.
pub fn derive_flash_state(payer: &Pubkey, token_mint: &Pubkey) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[FLASH_STATE_SEED, payer.as_ref(), token_mint.as_ref()],
        &VAEA_PROGRAM_ID,
    )
}

// ═══════════════════════════════════════════════════════════
//  Tests
// ═══════════════════════════════════════════════════════════

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_flash_state_v2_deserialize() {
        let mut data = vec![0u8; FlashState::ACCOUNT_LEN];
        data[0..8].copy_from_slice(&FLASH_STATE_DISCRIMINATOR);

        let payer = Pubkey::new_unique();
        let mint = Pubkey::new_unique();

        data[8..40].copy_from_slice(payer.as_ref());
        data[40..72].copy_from_slice(mint.as_ref());
        data[72..80].copy_from_slice(&1_000_000_000u64.to_le_bytes());
        data[80..88].copy_from_slice(&200_000u64.to_le_bytes());
        data[88] = 0;
        data[89..97].copy_from_slice(&42u64.to_le_bytes());
        data[97] = 255;
        data[98] = 2; // v2
        data[99] = 1;  // ix_index
        data[100] = 3; // gap
        data[101] = 5; // num_ix

        let state = FlashState::try_from_slice(&data).unwrap();
        assert_eq!(state.payer, payer);
        assert_eq!(state.token_mint, mint);
        assert_eq!(state.amount, 1_000_000_000);
        assert_eq!(state.fee_lamports, 200_000);
        assert_eq!(state.version, 2);
        assert_eq!(state.ix_index, 1);
        assert_eq!(state.gap, 3);
        assert_eq!(state.num_ix, 5);
        assert!(state.has_security_fields());
    }

    #[test]
    fn test_flash_state_v1_backward_compat() {
        // v1 account: 99 bytes (no security fields)
        let mut data = vec![0u8; FlashState::ACCOUNT_LEN_V1];
        data[0..8].copy_from_slice(&FLASH_STATE_DISCRIMINATOR);

        let payer = Pubkey::new_unique();
        let mint = Pubkey::new_unique();

        data[8..40].copy_from_slice(payer.as_ref());
        data[40..72].copy_from_slice(mint.as_ref());
        data[72..80].copy_from_slice(&500_000u64.to_le_bytes());
        data[80..88].copy_from_slice(&10u64.to_le_bytes());
        data[88] = 1; // UI tier
        data[89..97].copy_from_slice(&100u64.to_le_bytes());
        data[97] = 254;
        data[98] = 1; // v1

        let state = FlashState::try_from_slice(&data).unwrap();
        assert_eq!(state.version, 1);
        assert_eq!(state.ix_index, 0); // Default for v1
        assert_eq!(state.gap, 0);
        assert_eq!(state.num_ix, 0);
        assert!(!state.has_security_fields());
    }

    #[test]
    fn test_bad_discriminator_rejected() {
        let mut data = vec![0u8; FlashState::ACCOUNT_LEN];
        data[0..8].copy_from_slice(&[0, 0, 0, 0, 0, 0, 0, 0]);
        assert!(FlashState::try_from_slice(&data).is_err());
    }

    #[test]
    fn test_tier_parsing() {
        assert_eq!(FlashTier::SDK as u8, 0);
        assert_eq!(FlashTier::UI as u8, 1);
        assert_eq!(FlashTier::Protocol as u8, 2);
    }

    #[test]
    fn test_data_too_short() {
        let data = vec![0u8; 50];
        assert!(FlashState::try_from_slice(&data).is_err());
    }

    #[test]
    fn test_derive_flash_state() {
        let payer = Pubkey::new_unique();
        let mint = Pubkey::new_unique();
        let (pda, bump) = derive_flash_state(&payer, &mint);
        assert_ne!(bump, 0);
        assert_ne!(pda, Pubkey::default());
    }

    #[test]
    fn test_flash_policy_default() {
        let policy = FlashPolicy::default();
        assert!(policy.max_gap.is_none());
        assert!(policy.max_ix.is_none());
        assert!(policy.max_ix_index.is_none());
    }

    #[test]
    fn test_account_len_constants() {
        assert_eq!(FlashState::ACCOUNT_LEN_V1, 99);
        assert_eq!(FlashState::ACCOUNT_LEN, 102);
        assert_eq!(FlashState::CURRENT_VERSION, 2);
    }
}
