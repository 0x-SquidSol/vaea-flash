use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions::{load_current_index_checked, load_instruction_at_checked};
use crate::{state::{Config, FlashState, FlashLoanStarted}, errors::FlashError};

#[derive(Accounts)]
#[instruction(token_mint: Pubkey, amount: u64, expected_fee_lamports: u64, source_tier: u8)]
pub struct BeginFlash<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    
    #[account(
        init,
        payer = payer,
        space = FlashState::LEN,
        seeds = [b"flash", payer.key().as_ref(), token_mint.as_ref()],
        bump
    )]
    pub flash_state: Account<'info, FlashState>,
    
    #[account(
        seeds = [b"config"],
        bump = config.bump,
        constraint = !config.paused @ FlashError::Paused
    )]
    pub config: Account<'info, Config>,
    
    /// CHECK: Instructions sysvar checked in logic
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID @ FlashError::InvalidSysvarInstructions)]
    pub sysvar_instructions: AccountInfo<'info>,
    
    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<BeginFlash>,
    token_mint: Pubkey,
    amount: u64,
    expected_fee_lamports: u64,
    source_tier: u8,
) -> Result<()> {
    // Reject zero amount
    require!(amount > 0, FlashError::ZeroAmount);
    
    // Validate source_tier (0=SDK, 1=UI, 2=Protocol — tracking only)
    let config = &ctx.accounts.config;
    require!(source_tier <= 2, FlashError::InvalidTier);
    
    // All tiers pay the same fee: fee_bps (2 bps = 0.02%)
    // source_tier is for analytics/tracking, NOT for pricing
    let fee_bps = config.fee_bps;
    
    // Verify fee matches config: expected_fee_lamports >= max(amount * fee_bps / 10_000, 1)
    let calculated_fee = (amount as u128)
        .checked_mul(fee_bps as u128)
        .and_then(|v| v.checked_div(10_000))
        .ok_or(FlashError::ZeroAmount)? as u64;
    let min_fee = std::cmp::max(calculated_fee, 1); // Floor: at least 1 lamport
    require!(expected_fee_lamports >= min_fee, FlashError::FeeMismatch);
    // --- Anti-CPI guard: reject CPI calls (like Kamino FlashBorrowCpi) ---
    let current_index = load_current_index_checked(&ctx.accounts.sysvar_instructions)?;
    let current_ix = load_instruction_at_checked(current_index as usize, &ctx.accounts.sysvar_instructions)?;
    require!(
        current_ix.program_id == crate::ID,
        FlashError::CpiCallForbidden
    );

    // --- Instruction Introspection: Verify end_flash + derive security fields ---
    
    let end_flash_hash = anchor_lang::solana_program::hash::hash(b"global:end_flash");
    let end_flash_discriminator: [u8; 8] = end_flash_hash.to_bytes()[..8].try_into().unwrap();
    
    // Scan forward to find end_flash — capture its index for gap computation
    let mut end_flash_index: u16 = 0;
    let mut index = current_index as usize + 1;
    while let Ok(ix) = load_instruction_at_checked(index, &ctx.accounts.sysvar_instructions) {
        if ix.program_id == *ctx.program_id && ix.data.len() >= 8 {
            let discrim: [u8; 8] = ix.data[0..8].try_into().unwrap();
            if discrim == end_flash_discriminator {
                end_flash_index = index as u16;
                break;
            }
        }
        index += 1;
    }
    
    require!(end_flash_index > 0, FlashError::MissingEndFlash);

    // CTX v2: Read total instruction count from sysvar data[0..2] (O(1), ~100 CU)
    let sysvar_data = ctx.accounts.sysvar_instructions.try_borrow_data()?;
    let total_ix = u16::from_le_bytes([sysvar_data[0], sysvar_data[1]]);
    drop(sysvar_data); // Release borrow immediately

    // CTX v2: Compute security fields (unfakeable — derived from sysvar)
    let ix_index = current_index as u8;
    let gap = (end_flash_index - current_index - 1) as u8;
    let num_ix = total_ix as u8;

    let slot = Clock::get()?.slot;

    // Save state — FlashState v2 with security fields
    let flash_state = &mut ctx.accounts.flash_state;
    flash_state.payer = ctx.accounts.payer.key();
    flash_state.token_mint = token_mint;
    flash_state.amount = amount;
    flash_state.fee_lamports = expected_fee_lamports;
    flash_state.source_tier = source_tier;
    flash_state.slot_created = slot;
    flash_state.bump = ctx.bumps.flash_state;
    flash_state.version = FlashState::VERSION;
    flash_state.ix_index = ix_index;
    flash_state.gap = gap;
    flash_state.num_ix = num_ix;

    // Emit indexable event
    emit!(FlashLoanStarted {
        payer: ctx.accounts.payer.key(),
        token_mint,
        amount,
        fee_lamports: expected_fee_lamports,
        tier: source_tier,
        slot,
        version: FlashState::VERSION,
        ix_index,
        gap,
        num_ix,
    });

    Ok(())
}
