use solana_program::pubkey::Pubkey;

/// VAEA Flash program ID (devnet + mainnet)
pub const VAEA_PROGRAM_ID: Pubkey = solana_program::pubkey!("HoYiwkNB7a3gmZXEkTqLkborNDc976vKEUAzBm8YpK5E");

/// PDA seed prefix for FlashState accounts
pub const FLASH_STATE_SEED: &[u8] = b"flash";

/// PDA seed prefix for Config account
pub const CONFIG_SEED: &[u8] = b"config";

/// Anchor account discriminator for FlashState (first 8 bytes of sha256("account:FlashState"))
pub const FLASH_STATE_DISCRIMINATOR: [u8; 8] = [202, 236, 190, 57, 247, 175, 198, 232];

/// Anchor instruction discriminator for begin_flash (first 8 bytes of sha256("global:begin_flash"))
pub const BEGIN_FLASH_DISCRIMINATOR: [u8; 8] = [54, 10, 86, 234, 134, 224, 197, 175];

/// Anchor instruction discriminator for end_flash (first 8 bytes of sha256("global:end_flash"))
pub const END_FLASH_DISCRIMINATOR: [u8; 8] = [250, 67, 80, 166, 104, 231, 216, 151];
