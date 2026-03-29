use serde::{Deserialize, Serialize};
use std::fmt;

// ═══════════════════════════════════════════════════════════
//  Config
// ═══════════════════════════════════════════════════════════

#[derive(Debug, Clone)]
pub struct VaeaConfig {
    pub api_url: String,
    pub source: Source,
}

impl Default for VaeaConfig {
    fn default() -> Self {
        Self {
            api_url: "https://api.vaea.fi".to_string(),
            source: Source::Sdk,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Sdk,
    Ui,
    Protocol,
}

impl fmt::Display for Source {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            Source::Sdk => write!(f, "sdk"),
            Source::Ui => write!(f, "ui"),
            Source::Protocol => write!(f, "protocol"),
        }
    }
}

// ═══════════════════════════════════════════════════════════
//  Error types
// ═══════════════════════════════════════════════════════════

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum VaeaErrorCode {
    InsufficientLiquidity,
    TokenNotSupported,
    SlippageExceeded,
    FeeTooHigh,
    RepayFailed,
    TxExpired,
    SourceUnavailable,
    ProgramPaused,
    InvalidAmount,
    InsufficientSolForFee,
    ApiError,
    NetworkError,
}

impl fmt::Display for VaeaErrorCode {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        match self {
            VaeaErrorCode::InsufficientLiquidity => write!(f, "INSUFFICIENT_LIQUIDITY"),
            VaeaErrorCode::TokenNotSupported => write!(f, "TOKEN_NOT_SUPPORTED"),
            VaeaErrorCode::SlippageExceeded => write!(f, "SLIPPAGE_EXCEEDED"),
            VaeaErrorCode::FeeTooHigh => write!(f, "FEE_TOO_HIGH"),
            VaeaErrorCode::RepayFailed => write!(f, "REPAY_FAILED"),
            VaeaErrorCode::TxExpired => write!(f, "TX_EXPIRED"),
            VaeaErrorCode::SourceUnavailable => write!(f, "SOURCE_UNAVAILABLE"),
            VaeaErrorCode::ProgramPaused => write!(f, "PROGRAM_PAUSED"),
            VaeaErrorCode::InvalidAmount => write!(f, "INVALID_AMOUNT"),
            VaeaErrorCode::InsufficientSolForFee => write!(f, "INSUFFICIENT_SOL_FOR_FEE"),
            VaeaErrorCode::ApiError => write!(f, "API_ERROR"),
            VaeaErrorCode::NetworkError => write!(f, "NETWORK_ERROR"),
        }
    }
}

// ═══════════════════════════════════════════════════════════
//  Capacity types
// ═══════════════════════════════════════════════════════════

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CapacityResponse {
    pub updated_at: u64,
    pub tokens: Vec<TokenCapacity>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenCapacity {
    pub symbol: String,
    pub mint: String,
    pub name: String,
    pub decimals: u8,
    pub route_type: String,
    pub source_protocol: String,
    pub swap_protocol: Option<String>,
    pub max_amount: f64,
    pub max_amount_usd: f64,
    pub fee_sdk: FeeInfo,
    pub fee_ui: FeeInfo,
    pub status: String,
    pub updated_at: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeeInfo {
    pub bps: u16,
    pub pct: f64,
    pub swap_bps: Option<u16>,
    pub total_pct: f64,
}

// ═══════════════════════════════════════════════════════════
//  Quote types
// ═══════════════════════════════════════════════════════════

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuoteResponse {
    pub token: String,
    pub mint: String,
    pub amount_requested: f64,
    pub source: String,
    pub route: RouteQuote,
    pub fee_breakdown: FeeBreakdown,
    pub price_impact: f64,
    pub valid_until: u64,
    pub valid_for_slots: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RouteQuote {
    #[serde(rename = "type")]
    pub route_type: String,
    pub steps: Vec<RouteStep>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RouteStep {
    pub action: String,
    pub protocol: String,
    pub token: String,
    pub amount: f64,
    pub expected_output: Option<f64>,
    pub price_impact: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeeBreakdown {
    pub source_fee: f64,
    pub swap_in_fee: f64,
    pub swap_out_fee: f64,
    pub vaea_fee: f64,
    pub total_fee_sol: f64,
    pub total_fee_usd: f64,
    pub total_fee_pct: f64,
}

// ═══════════════════════════════════════════════════════════
//  Build types
// ═══════════════════════════════════════════════════════════

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuildRequest {
    pub token: String,
    pub amount: f64,
    pub user_pubkey: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slippage_bps: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_fee_bps: Option<u16>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiInstructionData {
    pub program_id: String,
    pub data: String,
    pub accounts: Vec<ApiAccountMeta>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiAccountMeta {
    pub pubkey: String,
    pub is_signer: bool,
    pub is_writable: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuildResponse {
    pub prefix_instructions: Vec<ApiInstructionData>,
    pub suffix_instructions: Vec<ApiInstructionData>,
    pub lookup_tables: Vec<String>,
    pub estimated_fee_lamports: u64,
    pub valid_for_slots: u64,
}

// ═══════════════════════════════════════════════════════════
//  Health types
// ═══════════════════════════════════════════════════════════

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthResponse {
    pub status: String,
    pub timestamp: u64,
    pub components: serde_json::Value,
    pub sources: serde_json::Value,
}

// ═══════════════════════════════════════════════════════════
//  Borrow params
// ═══════════════════════════════════════════════════════════

pub struct BorrowParams {
    pub token: String,
    pub amount: f64,
    pub instructions: Vec<solana_sdk::instruction::Instruction>,
    pub slippage_bps: Option<u16>,
    pub max_fee_bps: Option<u16>,
}

// ═══════════════════════════════════════════════════════════
//  Constants
// ═══════════════════════════════════════════════════════════

pub const VAEA_API_URL: &str = "https://api.vaea.fi";
pub const VAEA_PROGRAM_ID: &str = "HoYiwkNB7a3gmZXEkTqLkborNDc976vKEUAzBm8YpK5E";

/// Pre-loaded Address Lookup Table with VAEA fixed accounts.
/// Saves ~124 bytes per transaction by compressing 4 account addresses.
pub const VAEA_LOOKUP_TABLE: solana_sdk::pubkey::Pubkey =
    solana_sdk::pubkey!("DjncKSi9KqtnFx6hFYa7ARmwJ7B4Y7UH3XpR2XEuXNJr");

pub const SUPPORTED_TOKENS: &[&str] = &[
    // Direct routes
    "SOL", "USDC", "USDT", "JitoSOL", "JupSOL", "JUP", "JLP", "cbBTC",
    // Synthetic — LSTs
    "mSOL", "bSOL", "INF", "laineSOL",
    // Synthetic — Majors
    "TRUMP", "PENGU",
    // Synthetic — Mid-caps
    "BONK", "WIF", "RAY", "HNT", "RNDR", "JITO", "KMNO",
    // Synthetic — Stablecoins
    "PYUSD", "USDS", "USD1", "USDG", "EURC",
    // Synthetic — Infrastructure
    "wETH", "PYTH", "W", "ORCA",
];

/// Fee constants — v2 Zero-CPI Standard
pub const FEE_BPS_SDK: u16 = 2;
pub const FEE_BPS_UI: u16 = 3;
pub const FEE_BPS_CPI: u16 = 5;

// ═══════════════════════════════════════════════════════════
//  Extended types
// ═══════════════════════════════════════════════════════════

/// Result of a transaction simulation.
#[derive(Debug, Clone)]
pub struct SimulateResult {
    /// Whether the TX would succeed
    pub success: bool,
    /// Error details if simulation failed
    pub error: Option<String>,
    /// Exact compute units consumed
    pub compute_units: u64,
    /// Full program logs
    pub logs: Vec<String>,
}

/// A single loan request in a multi-borrow.
pub struct MultiBorrowRequest {
    /// Token symbol or mint
    pub token: String,
    /// Borrow amount in human units
    pub amount: f64,
}

/// Params for multi-token atomic flash loans.
pub struct BorrowMultiParams {
    /// Array of loans to execute atomically
    pub loans: Vec<MultiBorrowRequest>,
    /// User instructions to insert between all borrows and all repays
    pub instructions: Vec<solana_sdk::instruction::Instruction>,
    /// Max slippage in bps
    pub slippage_bps: Option<u16>,
    /// Max fee guard in bps
    pub max_fee_bps: Option<u16>,
}

// ═══════════════════════════════════════════════════════════
//  v2: Zero-CPI Types
// ═══════════════════════════════════════════════════════════

/// Source tier for fee routing
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FlashTier {
    Sdk = 0,
    Ui = 1,
    Protocol = 2,
}

impl FlashTier {
    pub fn from_u8(v: u8) -> Option<Self> {
        match v {
            0 => Some(Self::Sdk),
            1 => Some(Self::Ui),
            2 => Some(Self::Protocol),
            _ => None,
        }
    }

    pub fn fee_bps(&self) -> u16 {
        match self {
            Self::Sdk => FEE_BPS_SDK,
            Self::Ui => FEE_BPS_UI,
            Self::Protocol => FEE_BPS_CPI,
        }
    }
}

/// On-chain FlashState v2 (98 bytes)
#[derive(Debug, Clone)]
pub struct FlashStateInfo {
    /// Borrower pubkey
    pub payer: solana_sdk::pubkey::Pubkey,
    /// Token mint borrowed
    pub token_mint: solana_sdk::pubkey::Pubkey,
    /// Amount borrowed in native units
    pub amount: u64,
    /// Fee in native units
    pub fee: u64,
    /// Source tier (0=SDK, 1=UI, 2=Protocol)
    pub source_tier: u8,
    /// Human-readable tier
    pub tier: FlashTier,
    /// Slot when created
    pub slot_created: u64,
    /// PDA bump
    pub bump: u8,
}

/// Per-source capacity detail
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SourceCapacity {
    pub protocol: String,
    pub pool: String,
    pub available: f64,
    pub available_usd: f64,
    pub utilization_pct: f64,
    pub status: String,
}

/// Aggregated capacity for a token across all sources
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AggregatedTokenCapacity {
    #[serde(flatten)]
    pub base: TokenCapacity,
    pub sources: Vec<SourceCapacity>,
    pub total_available: f64,
    pub total_available_usd: f64,
}
