/**
 * VAEA Flash MCP — Type definitions
 *
 * All types match the Rust API responses exactly (from vaea-core/src/types.rs).
 */

// ── Capacity ───────────────────────────────────────────────

export interface TokenCapacity {
  symbol: string;
  mint: string;
  name: string;
  decimals: number;
  logo_uri?: string;
  route_type: 'direct';
  source_protocol: string;
  max_amount: number;
  max_amount_usd: number;
  fee_sdk: { bps: number; pct: number; total_pct: number };
  fee_ui: { bps: number; pct: number; total_pct: number };
  status: 'available' | 'degraded' | 'offline';
  updated_at: number;
}

export interface CapacityResponse {
  updated_at: number;
  tokens: TokenCapacity[];
  flash_kits?: unknown[];
}

export interface SourceCapacity {
  protocol: string;
  pool: string;
  available: number;
  available_usd: number;
  utilization_pct: number;
  status: string;
}

export interface AggregatedToken extends TokenCapacity {
  sources: SourceCapacity[];
  total_available: number;
  total_available_usd: number;
}

export interface AggregatedCapacityResponse {
  updated_at: number;
  tokens: AggregatedToken[];
}

// ── Quote ──────────────────────────────────────────────────

export interface FeeBreakdown {
  source_fee: number;
  vaea_fee: number;
  total_fee_sol: number;
  total_fee_usd: number;
  total_fee_pct: number;
}

export interface RouteStep {
  action: string;
  protocol: string;
  token: string;
  amount: number;
  expected_output?: number;
  price_impact?: number;
}

export interface QuoteResponse {
  token: string;
  mint: string;
  amount_requested: number;
  source: string;
  route: {
    type: 'direct';
    steps: RouteStep[];
  };
  fee_breakdown: FeeBreakdown;
  price_impact: number;
  valid_until: number;
  valid_for_slots: number;
  available_protocols?: string[];
  source_allocations?: Array<{
    protocol: string;
    pool: string;
    amount: number;
    pct: number;
  }>;
  multi_source?: boolean;
}

// ── Build ──────────────────────────────────────────────────

export interface SerializedAccount {
  pubkey: string;
  is_signer: boolean;
  is_writable: boolean;
}

export interface SerializedInstruction {
  program_id: string;
  data: string; // base64
  accounts: SerializedAccount[];
}

export interface BuildResponse {
  prefix_instructions: SerializedInstruction[];
  suffix_instructions: SerializedInstruction[];
  lookup_tables: string[];
  estimated_fee_lamports: number;
  valid_for_slots: number;
  available_protocols?: string[];
}

export interface FlashBuildResponse {
  instructions: SerializedInstruction[];
  instruction_count: number;
  estimated_cu: number;
  total_amount: number;
  sources_used: Array<{ protocol: string; amount: number }>;
  lookup_tables: string[];
  valid_for_slots: number;
  flash_mode: string;
}

// ── VTE (Truth Engine) ─────────────────────────────────────

export interface RouteCandidate {
  strategy_type: string;
  protocol: string;
  available_liquidity: number;
  protocol_fee_bps: number;
  vaea_fee_bps: number;
  total_cost_bps: number;
  total_cost_usd: number;
  sufficient_liquidity: boolean;
  feasible: boolean;
}

export interface VteResponse {
  token_mint: string;
  token_symbol: string;
  amount: number;
  amount_usd: number;
  strategy: Record<string, unknown>;
  candidates: RouteCandidate[];
  reasoning: string;
}

// ── Health ──────────────────────────────────────────────────

export interface ProtocolHealth {
  status: string;
  paused: boolean;
  token_count: number;
}

export interface HealthResponse {
  status: string;
  timestamp: number;
  components: {
    redis: { status: string };
    scanner: { status: string; cache_age_ms: number };
    program: { status: string; program_id: string };
  };
  protocols: {
    marginfi: ProtocolHealth;
    kamino: ProtocolHealth;
    jupiter_lend: ProtocolHealth;
  };
  active_protocols: number;
  total_protocols: number;
}

// ── Matrix ─────────────────────────────────────────────────

export interface MatrixToken {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  is_direct: boolean;
  logo_uri?: string;
  liquidity: Record<string, number>;
  total_liquidity: number;
  total_liquidity_usd: number;
  cheapest_source_fee_bps: number;
  best_protocol: string | null;
}

export interface MatrixResponse {
  updated_at: number;
  total_tokens: number;
  total_direct: number;
  protocols: string[];
  tokens: MatrixToken[];
}

// ── Sources ────────────────────────────────────────────────

export interface SourcesResponse {
  protocols: Array<{
    id: string;
    name: string;
    program_id: string;
    token_count?: number;
    tokens: string[];
  }>;
  discovery: string;
  fee_tiers: {
    sdk: { bps: number };
    ui: { bps: number };
    protocol: { bps: number };
  };
}

// ── Stats ──────────────────────────────────────────────────

export interface StatsResponse {
  status: string;
  version: string;
  engine: string;
  uptime_secs: number;
  uptime_human: string;
  available_tokens: number;
  requests: {
    total_quotes: number;
    total_builds: number;
    total_flash_builds: number;
    total_vte_calls: number;
    total_capacity_calls: number;
    total_errors: number;
  };
  config: {
    rate_limit_per_ip: number;
    rate_limit_global: number;
    fee_bps: number;
  };
  program_id: string;
}

// ── Profitability ──────────────────────────────────────────

export interface ProfitabilityResult {
  profitable: boolean;
  net_profit: number;
  recommendation: 'send' | 'wait' | 'abort';
  breakdown: {
    revenue: number;
    vaea_fee: number;
    network_fee: number;
    priority_fee: number;
    jito_tip: number;
    total_cost: number;
  };
  quote: QuoteResponse;
}

// ── MCP Tool definition helper ─────────────────────────────

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}
