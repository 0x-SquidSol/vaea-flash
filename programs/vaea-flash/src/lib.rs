#![allow(ambiguous_glob_reexports)]
#![allow(unexpected_cfgs)]
#![allow(deprecated)]

use anchor_lang::prelude::*;

pub mod errors;
pub mod state;
pub mod instructions;

use instructions::*;

declare_id!("VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b");

#[program]
pub mod vaea_flash {
    use super::*;

    pub fn init_config(ctx: Context<InitConfig>, fee_bps: u16, ui_fee_bps: u16) -> Result<()> {
        instructions::init_config::handler(ctx, fee_bps, ui_fee_bps)
    }

    pub fn update_config(
        ctx: Context<UpdateConfig>,
        new_authority: Option<Pubkey>,
        new_fee_bps: Option<u16>,
        new_ui_fee_bps: Option<u16>,
        new_paused: Option<bool>,
    ) -> Result<()> {
        instructions::update_config::handler(ctx, new_authority, new_fee_bps, new_ui_fee_bps, new_paused)
    }

    pub fn begin_flash(
        ctx: Context<BeginFlash>,
        token_mint: Pubkey,
        amount: u64,
        expected_fee_lamports: u64,
        source_tier: u8,
    ) -> Result<()> {
        instructions::begin_flash::handler(ctx, token_mint, amount, expected_fee_lamports, source_tier)
    }

    pub fn end_flash(ctx: Context<EndFlash>, amount_repaid: u64) -> Result<()> {
        instructions::end_flash::handler(ctx, amount_repaid)
    }

    pub fn withdraw_fees(ctx: Context<WithdrawFees>, amount: u64) -> Result<()> {
        instructions::withdraw_fees::handler(ctx, amount)
    }
}
