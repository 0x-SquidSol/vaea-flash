use anchor_lang::prelude::*;
use crate::{state::Config, errors::FlashError};

#[derive(Accounts)]
pub struct InitConfig<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,

    #[account(
        init,
        payer = authority,
        space = Config::LEN,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, Config>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<InitConfig>, fee_bps: u16, ui_fee_bps: u16) -> Result<()> {
    // In production builds, restrict init to the deployer keypair.
    // This prevents front-running attacks where an attacker calls init_config
    // before the legitimate deployer after program deployment.
    #[cfg(not(feature = "testing"))]
    {
        use anchor_lang::solana_program::pubkey;
        const DEPLOYER: Pubkey = pubkey!("6Jiop19yLzazX6vig4i4jKMRXRjFJumTWBZNgU2cAodM");
        require!(ctx.accounts.authority.key() == DEPLOYER, FlashError::Unauthorized);
    }

    // Enforce fee bounds (mirrors update_config constraints)
    require!(fee_bps >= 1 && fee_bps <= 500, FlashError::FeeMismatch);
    require!(ui_fee_bps >= 1 && ui_fee_bps <= 500, FlashError::FeeMismatch);

    let config = &mut ctx.accounts.config;
    config.authority = ctx.accounts.authority.key();
    config.fee_bps = fee_bps;
    config.ui_fee_bps = ui_fee_bps;
    config._reserved = 0;
    config.paused = false;
    config.bump = ctx.bumps.config;
    Ok(())
}
