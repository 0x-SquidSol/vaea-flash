use anchor_lang::prelude::*;
use crate::{state::{Config, FeesWithdrawn}, errors::FlashError};

#[derive(Accounts)]
pub struct WithdrawFees<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump,
        has_one = authority @ FlashError::Unauthorized
    )]
    pub config: Account<'info, Config>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
    
    /// CHECK: PDA vault — seeds verified by Anchor, no data stored (0-byte account)
    #[account(
        mut,
        seeds = [b"fee_vault"],
        bump
    )]
    pub fee_vault: AccountInfo<'info>,
    
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<WithdrawFees>, amount: u64) -> Result<()> {
    let fee_vault = &ctx.accounts.fee_vault;
    let authority = &ctx.accounts.authority;
    
    // Keep at least rent-exempt minimum to prevent account closure
    let rent = Rent::get()?;
    let min_balance = rent.minimum_balance(0);
    let available = fee_vault.lamports().saturating_sub(min_balance);
    
    require!(amount <= available, FlashError::InsufficientSolForFee);
    
    let bump = ctx.bumps.fee_vault;
    let seeds = &[b"fee_vault".as_ref(), &[bump]];
    let signer = &[&seeds[..]];

    anchor_lang::system_program::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.system_program.to_account_info(),
            anchor_lang::system_program::Transfer {
                from: fee_vault.to_account_info(),
                to: authority.to_account_info(),
            },
            signer,
        ),
        amount,
    )?;

    // M-3 FIX: Emit event for on-chain accountability
    emit!(FeesWithdrawn {
        authority: authority.key(),
        amount,
        remaining: fee_vault.lamports().saturating_sub(min_balance),
    });
    
    Ok(())
}
