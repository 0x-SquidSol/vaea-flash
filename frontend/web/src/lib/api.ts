export const API_URL = process.env.NEXT_PUBLIC_VAEA_API_URL || 'https://api.vaea.fi';

// ═══════════════════════════════════════════════════════════
//  Capacity types
// ═══════════════════════════════════════════════════════════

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
}

// ═══════════════════════════════════════════════════════════
//  Quote types
// ═══════════════════════════════════════════════════════════

export interface QuoteResponse {
  token: string;
  mint: string;
  amount_requested: number;
  source: string;
  route: { type: 'direct'; steps: any[] };
  fee_breakdown: {
    source_fee: number;
    vaea_fee: number;
    total_fee_sol: number;
    total_fee_usd: number;
    total_fee_pct: number;
  };
  price_impact: number;
  valid_until: number;
  valid_for_slots: number;
  multi_source?: boolean;
  source_allocations?: { protocol: string; pool: string; amount: number; pct: number }[];
}

// ═══════════════════════════════════════════════════════════
//  Smart Router types
// ═══════════════════════════════════════════════════════════

// VTE Route Strategy — tagged union (Direct or MultiSource)
export interface VteRouteStrategy {
  type: 'direct' | 'multi_source';
  protocol?: string;
  available?: number;
  legs?: { protocol: string; amount: number; fee_bps: number }[];
}

// VTE Cost Breakdown — full fee decomposition
export interface VteCostBreakdown {
  vaea_fee_bps: number;
  protocol_fee_bps: number;
  gas_bps: number;
  mev_risk_bps: number;
  total_bps: number;
  total_usd: number;
}

// VTE Confidence Score
export interface VteConfidenceScore {
  score: number;
  liquidity_confidence: number;
  price_freshness: number;
  volatility_confidence: number;
}

// VTE Route Details — one route with full analysis
export interface VteRouteDetails {
  strategy: VteRouteStrategy;
  breakdown: VteCostBreakdown;
  confidence: VteConfidenceScore;
  reasoning: string;
}

// VTE Candidate Summary — lightweight per-candidate data
export interface VteCandidateSummary {
  strategy_type: string;
  protocol: string;
  available_liquidity: number;
  protocol_fee_bps: number;
  vaea_fee_bps: number;
  total_cost_bps: number;
  total_cost_usd: number;
  confidence_score: number;
  feasible: boolean;
  reasoning: string;
}

// TruthEngineResult — the full /v1/vte response
export interface ResolvedRoute {
  token_mint: string;
  token_symbol: string;
  amount: number;
  amount_usd: number;
  best_route: VteRouteDetails;
  alternatives: VteRouteDetails[];
  all_candidates: VteCandidateSummary[];
  computation_ms: number;
  candidates_evaluated: number;
}

// ═══════════════════════════════════════════════════════════
//  Matrix types
// ═══════════════════════════════════════════════════════════

export interface MatrixTokenEntry {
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
  tokens: MatrixTokenEntry[];
}

// ═══════════════════════════════════════════════════════════
//  Sources types
// ═══════════════════════════════════════════════════════════

export interface SourcesResponse {
  discovery: string;
  protocols: { id: string; name: string; program_id: string; token_count: number; tokens: string[] }[];
  fee_tiers: Record<string, { bps: number }>;
}

// ═══════════════════════════════════════════════════════════
//  API functions
// ═══════════════════════════════════════════════════════════

export async function fetchCapacity(): Promise<CapacityResponse> {
  const res = await fetch(`${API_URL}/v1/capacity`, { next: { revalidate: 2 } });
  if (!res.ok) throw new Error('Failed to fetch capacity');
  return res.json();
}

export async function fetchQuote(token: string, amount: number, source = 'sdk'): Promise<QuoteResponse> {
  const res = await fetch(`${API_URL}/v1/quote?token=${token}&amount=${amount}&source=${source}`);
  if (!res.ok) throw new Error('Failed to fetch quote');
  return res.json();
}

export async function fetchRoute(token: string, amount: number, tier = 'sdk'): Promise<ResolvedRoute> {
  const res = await fetch(`${API_URL}/v1/vte?token=${encodeURIComponent(token)}&amount=${amount}&source=${tier}`);
  if (!res.ok) throw new Error('Failed to fetch route');
  return res.json();
}

export async function fetchMatrix(): Promise<MatrixResponse> {
  const res = await fetch(`${API_URL}/v1/matrix`);
  if (!res.ok) throw new Error('Failed to fetch matrix');
  return res.json();
}

export async function fetchSources(): Promise<SourcesResponse> {
  const res = await fetch(`${API_URL}/v1/sources`);
  if (!res.ok) throw new Error('Failed to fetch sources');
  return res.json();
}

export async function fetchHealth() {
  const res = await fetch(`${API_URL}/v1/health`);
  if (!res.ok) throw new Error('Failed to fetch health');
  return res.json();
}
