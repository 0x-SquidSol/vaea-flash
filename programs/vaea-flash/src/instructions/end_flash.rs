use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions::{load_current_index_checked, load_instruction_at_checked};
use crate::{state::{FlashState, FlashLoanCompleted}, errors::FlashError};

#[derive(Accounts)]
pub struct EndFlash<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    
    #[account(
        mut,
        close = payer,
        seeds = [b"flash", payer.key().as_ref(), flash_state.token_mint.as_ref()],
        bump = flash_state.bump,
        has_one = payer
    )]
    pub flash_state: Account<'info, FlashState>,
    
    /// CHECK: PDA vault
    #[account(
        mut,
        seeds = [b"fee_vault"],
        bump
    )]
    pub fee_vault: AccountInfo<'info>,

    /// CHECK: Instructions sysvar checked in logic
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID @ FlashError::InvalidSysvarInstructions)]
    pub sysvar_instructions: AccountInfo<'info>,
    
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<EndFlash>, _amount_repaid: u64) -> Result<()> {
    // --- Anti-CPI guard: reject CPI calls (like Kamino FlashBorrowCpi) ---
    let current_index = load_current_index_checked(&ctx.accounts.sysvar_instructions)?;
    let current_ix = load_instruction_at_checked(current_index as usize, &ctx.accounts.sysvar_instructions)?;
    require!(
        current_ix.program_id == crate::ID,
        FlashError::CpiCallForbidden
    );

    // --- Instruction Introspection: Verify begin_flash exists earlier in this TX ---
    let mut found_begin_flash = false;
    
    let begin_flash_hash = anchor_lang::solana_program::hash::hash(b"global:begin_flash");
    let begin_flash_discriminator: [u8; 8] = begin_flash_hash.to_bytes()[..8].try_into().unwrap();
    
    let expected_payer = ctx.accounts.payer.key();
    let expected_mint = ctx.accounts.flash_state.token_mint;
    
    // Look backwards to find begin_flash with matching payer + token_mint
    for i in 0..current_index as usize {
        if let Ok(ix) = load_instruction_at_checked(i, &ctx.accounts.sysvar_instructions) {
            if ix.program_id == *ctx.program_id && ix.data.len() >= 8 {
                let discrim: [u8; 8] = ix.data[0..8].try_into().unwrap();
                if discrim == begin_flash_discriminator {
                    // Verify begin_flash data contains matching token_mint (bytes 8..40)
                    if ix.data.len() >= 40 {
                        let begin_mint = &ix.data[8..40];
                        if begin_mint == expected_mint.as_ref() {
                            // Also verify payer is the first account (index 0)
                            if !ix.accounts.is_empty() && ix.accounts[0].pubkey == expected_payer {
                                found_begin_flash = true;
                                break;
                            }
                        }
                    }
                }
            }
        }
    }
    
    require!(found_begin_flash, FlashError::MissingBeginFlash);

    // Anti-replay: verify FlashState was created in a recent slot
    let current_slot = Clock::get()?.slot;
    require!(
        current_slot <= ctx.accounts.flash_state.slot_created.saturating_add(2),
        FlashError::StaleFlashState
    );

    // Capture state before close for event emission
    let flash = &ctx.accounts.flash_state;
    let token_mint = flash.token_mint;
    let amount = flash.amount;
    let fee_lamports = flash.fee_lamports;
    let tier = flash.source_tier;

    // Transfer fee from payer to fee_vault
    if fee_lamports > 0 {
        let cpi_context = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            anchor_lang::system_program::Transfer {
                from: ctx.accounts.payer.to_account_info(),
                to: ctx.accounts.fee_vault.to_account_info(),
            },
        );
        anchor_lang::system_program::transfer(cpi_context, fee_lamports)?;
    }

    // Emit indexable event
    emit!(FlashLoanCompleted {
        payer: expected_payer,
        token_mint,
        amount,
        fee_collected: fee_lamports,
        tier,
        slot: current_slot,
    });
    
    // flash_state is closed automatically by Anchor (close = payer), rent returned to payer
    Ok(())
}
