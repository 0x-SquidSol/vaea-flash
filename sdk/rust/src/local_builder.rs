/// VAEA Flash — Local Instruction Builder (Rust)
///
/// Constructs begin_flash and end_flash instructions 100% client-side.
/// Eliminates the HTTP call to /v1/build — saves ~80-100ms per TX.
///
/// Zero RPC, zero HTTP, zero external dependency.

#[allow(deprecated)]
use solana_sdk::{
    instruction::{AccountMeta, Instruction},
    pubkey::Pubkey,
    system_program,
    sysvar,
};
use sha2::{Sha256, Digest};
use std::collections::HashMap;

use crate::types::{VAEA_PROGRAM_ID, FlashTier};

// ═══════════════════════════════════════════════════════════
//  Constants
// ═══════════════════════════════════════════════════════════

lazy_static::lazy_static! {
    static ref PROGRAM_ID: Pubkey = VAEA_PROGRAM_ID.parse().unwrap();

    static ref DISC_BEGIN_FLASH: [u8; 8] = anchor_discriminator("begin_flash");
    static ref DISC_END_FLASH: [u8; 8] = anchor_discriminator("end_flash");

    static ref CONFIG_PDA: Pubkey = derive_config();
    static ref FEE_VAULT_PDA: Pubkey = derive_fee_vault();

    /// Token registry — all mints and decimals for local IX construction
    static ref TOKEN_REGISTRY: HashMap<&'static str, TokenRegistryEntry> = {
        let mut m = HashMap::new();
        m.insert("SOL",      TokenRegistryEntry { mint: "So11111111111111111111111111111111111111112",   decimals: 9 });
        m.insert("USDC",     TokenRegistryEntry { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6 });
        m.insert("USDT",     TokenRegistryEntry { mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", decimals: 6 });
        m.insert("JitoSOL",  TokenRegistryEntry { mint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", decimals: 9 });
        m.insert("JupSOL",   TokenRegistryEntry { mint: "jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v", decimals: 9 });
        m.insert("JUP",      TokenRegistryEntry { mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", decimals: 6 });
        m.insert("JLP",      TokenRegistryEntry { mint: "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4", decimals: 6 });
        m.insert("cbBTC",    TokenRegistryEntry { mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij",  decimals: 8 });
        m.insert("mSOL",     TokenRegistryEntry { mint: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", decimals: 9 });
        m.insert("bSOL",     TokenRegistryEntry { mint: "bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1", decimals: 9 });
        m.insert("INF",      TokenRegistryEntry { mint: "5oVNBeEEQvYi1cX3ir8Dx5n1P7pdxydbGF2X4TxVusJm", decimals: 9 });
        m.insert("laineSOL", TokenRegistryEntry { mint: "LAinEtNLgpmCP9Rvsf5Hn8W6EhNiKLZQti1xfWMLy6X", decimals: 9 });
        m
    };
}

struct TokenRegistryEntry {
    mint: &'static str,
    decimals: u8,
}

// ═══════════════════════════════════════════════════════════
//  PDA derivation
// ═══════════════════════════════════════════════════════════

fn anchor_discriminator(name: &str) -> [u8; 8] {
    let mut hasher = Sha256::new();
    hasher.update(format!("global:{}", name));
    let result = hasher.finalize();
    let mut disc = [0u8; 8];
    disc.copy_from_slice(&result[..8]);
    disc
}

fn derive_flash_state(payer: &Pubkey, token_mint: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(
        &[b"flash", payer.as_ref(), token_mint.as_ref()],
        &PROGRAM_ID,
    ).0
}

fn derive_config() -> Pubkey {
    Pubkey::find_program_address(&[b"config"], &PROGRAM_ID).0
}

fn derive_fee_vault() -> Pubkey {
    Pubkey::find_program_address(&[b"fee_vault"], &PROGRAM_ID).0
}

// ═══════════════════════════════════════════════════════════
//  Public API
// ═══════════════════════════════════════════════════════════

/// Token identifier — symbol or Pubkey.
pub enum TokenId {
    Symbol(String),
    Mint(Pubkey),
}

impl From<&str> for TokenId {
    fn from(s: &str) -> Self { TokenId::Symbol(s.to_string()) }
}
impl From<Pubkey> for TokenId {
    fn from(p: Pubkey) -> Self { TokenId::Mint(p) }
}

/// Parameters for local instruction building.
pub struct LocalBuildParams {
    /// Payer public key
    pub payer: Pubkey,
    /// Token symbol (e.g. "SOL") or mint Pubkey
    pub token: TokenId,
    /// Amount in human units (e.g. 1000.0 for 1000 SOL)
    pub amount: f64,
    /// Fee tier (default: SDK)
    pub tier: FlashTier,
}

/// Result of local instruction building.
pub struct LocalBuildResult {
    /// begin_flash instruction
    pub begin_flash: Instruction,
    /// end_flash instruction
    pub end_flash: Instruction,
    /// Token mint used
    pub token_mint: Pubkey,
    /// Decimals for this token
    pub decimals: u8,
    /// Expected fee in native units
    pub expected_fee_native: u64,
}

/// Build begin_flash and end_flash instructions 100% locally.
///
/// **Zero network calls.** ~0.1ms execution time.
///
/// # Example
/// ```rust,no_run
/// use vaea_flash_sdk::local_builder::{local_build, LocalBuildParams, TokenId};
/// use solana_sdk::pubkey::Pubkey;
/// use vaea_flash_sdk::types::FlashTier;
///
/// let result = local_build(LocalBuildParams {
///     payer: Pubkey::new_unique(),
///     token: TokenId::from("SOL"),
///     amount: 1000.0,
///     tier: FlashTier::Sdk,
/// }).unwrap();
/// ```
pub fn local_build(params: LocalBuildParams) -> Result<LocalBuildResult, String> {
    // 1. Resolve token
    let (token_mint, decimals) = match &params.token {
        TokenId::Symbol(sym) => {
            let entry = TOKEN_REGISTRY.get(sym.as_str())
                .ok_or_else(|| format!("Unknown token: {}. Use TokenId::Mint for custom tokens.", sym))?;
            (entry.mint.parse::<Pubkey>().map_err(|e| e.to_string())?, entry.decimals)
        }
        TokenId::Mint(mint) => {
            let decimals = TOKEN_REGISTRY.values()
                .find(|e| e.mint.parse::<Pubkey>().ok().as_ref() == Some(mint))
                .map(|e| e.decimals)
                .unwrap_or(9);
            (*mint, decimals)
        }
    };

    // 2. Calculate fee — flat 2 bps for all tiers
    let fee_bps = params.tier.fee_bps();
    let decimals_factor = 10u64.pow(decimals as u32);
    let amount_native = (params.amount * decimals_factor as f64) as u64;
    let expected_fee_native = amount_native * fee_bps as u64 / 10_000;

    // 3. Derive PDA
    let flash_state = derive_flash_state(&params.payer, &token_mint);

    // 4. Build begin_flash instruction data (v2: includes source_tier)
    let source_tier = params.tier as u8;
    let mut begin_data = Vec::with_capacity(57);
    begin_data.extend_from_slice(&*DISC_BEGIN_FLASH);         // 8 bytes
    begin_data.extend_from_slice(token_mint.as_ref());         // 32 bytes
    begin_data.extend_from_slice(&amount_native.to_le_bytes()); // 8 bytes
    begin_data.extend_from_slice(&expected_fee_native.to_le_bytes()); // 8 bytes
    begin_data.push(source_tier);                               // 1 byte

    let begin_flash = Instruction {
        program_id: *PROGRAM_ID,
        accounts: vec![
            AccountMeta::new(params.payer, true),
            AccountMeta::new(flash_state, false),
            AccountMeta::new_readonly(*CONFIG_PDA, false),
            AccountMeta::new_readonly(sysvar::instructions::id(), false),
            AccountMeta::new_readonly(system_program::id(), false),
        ],
        data: begin_data,
    };

    // 5. Build end_flash instruction data
    let mut end_data = Vec::with_capacity(16);
    end_data.extend_from_slice(&*DISC_END_FLASH);               // 8 bytes
    end_data.extend_from_slice(&amount_native.to_le_bytes());    // 8 bytes

    let end_flash = Instruction {
        program_id: *PROGRAM_ID,
        accounts: vec![
            AccountMeta::new(params.payer, true),
            AccountMeta::new(flash_state, false),
            AccountMeta::new(*FEE_VAULT_PDA, false),
            AccountMeta::new_readonly(sysvar::instructions::id(), false),
            AccountMeta::new_readonly(system_program::id(), false),
        ],
        data: end_data,
    };

    Ok(LocalBuildResult {
        begin_flash,
        end_flash,
        token_mint,
        decimals,
        expected_fee_native,
    })
}

/// Get the token registry for inspection.
pub fn get_token_registry() -> Vec<(&'static str, Pubkey, u8)> {
    TOKEN_REGISTRY.iter()
        .filter_map(|(sym, entry)| {
            entry.mint.parse::<Pubkey>().ok().map(|pk| (*sym, pk, entry.decimals))
        })
        .collect()
}
