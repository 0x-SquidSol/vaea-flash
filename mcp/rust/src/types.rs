use serde::{Deserialize, Serialize};
use std::collections::HashMap;

// ── Capacity ───────────────────────────────────────────────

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
    pub total_pct: f64,
}

// ── Quote ──────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuoteResponse {
    pub token: String,
    pub mint: String,
    pub amount_requested: f64,
    pub source: String,
    pub fee_breakdown: FeeBreakdown,
    pub price_impact: f64,
    pub valid_until: u64,
    pub valid_for_slots: u64,
    #[serde(default)]
    pub available_protocols: Vec<String>,
    #[serde(default)]
    pub multi_source: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FeeBreakdown {
    pub source_fee: f64,
    pub vaea_fee: f64,
    pub total_fee_sol: f64,
    pub total_fee_usd: f64,
    pub total_fee_pct: f64,
}

// ── Build ──────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FlashBuildResponse {
    pub instructions: Vec<serde_json::Value>,
    pub instruction_count: usize,
    pub estimated_cu: u64,
    pub total_amount: u64,
    pub sources_used: Vec<SourceUsed>,
    pub lookup_tables: Vec<String>,
    pub valid_for_slots: u64,
    pub flash_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SourceUsed {
    pub protocol: String,
    pub amount: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuildResponse {
    pub prefix_instructions: Vec<serde_json::Value>,
    pub suffix_instructions: Vec<serde_json::Value>,
    pub lookup_tables: Vec<String>,
    pub estimated_fee_lamports: u64,
    pub valid_for_slots: u64,
}

// ── Health ──────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HealthResponse {
    pub status: String,
    pub timestamp: u64,
    pub protocols: HashMap<String, ProtocolHealth>,
    pub active_protocols: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProtocolHealth {
    pub status: String,
    pub paused: bool,
    pub token_count: u32,
}

// ── VTE ────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VteResponse {
    pub token_symbol: String,
    pub token_mint: String,
    pub amount: f64,
    pub amount_usd: f64,
    pub best_route: serde_json::Value,
    pub all_candidates: Vec<VteCandidate>,
    pub candidates_evaluated: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VteCandidate {
    pub protocol: String,
    pub strategy_type: String,
    pub feasible: bool,
    pub total_cost_bps: u16,
    pub total_cost_usd: f64,
    pub available_liquidity: f64,
    pub reasoning: String,
}

// ── Matrix ─────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatrixResponse {
    pub updated_at: u64,
    pub total_tokens: usize,
    pub protocols: Vec<String>,
    pub tokens: Vec<MatrixToken>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatrixToken {
    pub mint: String,
    pub symbol: String,
    pub liquidity: HashMap<String, f64>,
    pub total_liquidity: f64,
    pub total_liquidity_usd: f64,
    pub best_protocol: Option<String>,
}
