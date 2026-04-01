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

export interface RouteCandidate {
  strategy_type: 'direct';
  protocol: string;
  available_liquidity: number;
  protocol_fee_bps: number;
  vaea_fee_bps: number;
  total_cost_bps: number;
  total_cost_usd: number;
  sufficient_liquidity: boolean;
  feasible: boolean;
}

export interface ResolvedRoute {
  token_mint: string;
  token_symbol: string;
  amount: number;
  amount_usd: number;
  best_route: {
    strategy: { type: string; protocol: string; available: number };
    breakdown: { protocol_bps: number; vaea_bps: number; gas_bps: number; total_bps: number };
    confidence: { score: number; label: string };
    reasoning: string;
  };
  candidates: RouteCandidate[];
  reasoning: string;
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
