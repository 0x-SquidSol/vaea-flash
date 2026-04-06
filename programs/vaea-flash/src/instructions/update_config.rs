use anchor_lang::prelude::*;
use crate::{state::Config, errors::FlashError};

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump,
        has_one = authority @ FlashError::Unauthorized
    )]
    pub config: Account<'info, Config>,

    #[account(mut)]
    pub authority: Signer<'info>,
}

/// Max fee: 5% (500 bps) — prevents rug-pull scenarios
const MAX_FEE_BPS: u16 = 500;
/// Min fee: 0.01% (1 bps) — prevents zero-fee abuse on authority compromise
const MIN_FEE_BPS: u16 = 1;

pub fn handler(
    ctx: Context<UpdateConfig>,
    new_authority: Option<Pubkey>,
    new_fee_bps: Option<u16>,
    new_ui_fee_bps: Option<u16>,
    new_paused: Option<bool>,
) -> Result<()> {
    let config = &mut ctx.accounts.config;

    if let Some(authority) = new_authority {
        // M-1 FIX: Prevent transfer to zero address (irrecoverable lockout)
        require!(authority != Pubkey::default(), FlashError::Unauthorized);
        config.authority = authority;
    }
    if let Some(fee_bps) = new_fee_bps {
        require!(fee_bps >= MIN_FEE_BPS && fee_bps <= MAX_FEE_BPS, FlashError::FeeMismatch);
        config.fee_bps = fee_bps;
    }
    if let Some(ui_fee_bps) = new_ui_fee_bps {
        require!(ui_fee_bps >= MIN_FEE_BPS && ui_fee_bps <= MAX_FEE_BPS, FlashError::FeeMismatch);
        config.ui_fee_bps = ui_fee_bps;
    }
    if let Some(paused) = new_paused {
        config.paused = paused;
    }

    Ok(())
}
