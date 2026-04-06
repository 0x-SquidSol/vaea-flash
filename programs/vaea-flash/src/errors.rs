use anchor_lang::prelude::*;

#[error_code]
pub enum FlashError {
    #[msg("end_flash instruction missing from transaction")]
    MissingEndFlash,
    
    #[msg("begin_flash instruction missing from transaction")]
    MissingBeginFlash,
    
    #[msg("Fee amount does not match expected fee from config")]
    FeeMismatch,
    
    #[msg("Program is paused")]
    Paused,
    
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
    
    #[msg("Insufficient SOL to pay the flash loan fee")]
    InsufficientSolForFee,
    
    #[msg("Caller is not the authorized authority")]
    Unauthorized,
    
    #[msg("Invalid Sysvar Instructions account")]
    InvalidSysvarInstructions,

    #[msg("Invalid source tier (must be 0=SDK, 1=UI, or 2=Protocol)")]
    InvalidTier,

    #[msg("FlashState is stale — created more than 2 slots ago")]
    StaleFlashState,

    #[msg("CPI calls to begin_flash/end_flash are forbidden")]
    CpiCallForbidden,
}
