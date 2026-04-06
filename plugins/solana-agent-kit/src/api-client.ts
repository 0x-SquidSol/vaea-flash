/**
 * VAEA Flash — Internal API Client
 *
 * Lightweight HTTP wrapper used by all plugin tools.
 * No dependency on the full SDK — keeps the plugin self-contained.
 */

const DEFAULT_API_URL = 'https://api.vaea.fi';
const TIMEOUT_MS = 8_000;

export interface VaeaPluginConfig {
  /** VAEA API base URL (default: https://api.vaea.fi) */
  apiUrl?: string;
  /** Fee source identifier */
  source?: 'sdk' | 'ui' | 'protocol';
}

/**
 * Internal fetch wrapper with timeout and error handling.
 */
async function apiFetch<T>(
  baseUrl: string,
  path: string,
  options?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-VAEA-Source': 'agent-kit-plugin',
        ...(options?.headers ?? {}),
      },
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`VAEA API error ${res.status}: ${body}`);
    }

    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// ── Types ────────────────────────────────────────────────

export interface TokenCapacity {
  symbol: string;
  mint: string;
  name: string;
  decimals: number;
  route_type: string;
  source_protocol: string;
  max_amount: number;
  max_amount_usd: number;
  status: string;
}

export interface CapacityResponse {
  updated_at: number;
  tokens: TokenCapacity[];
}

export interface FeeBreakdown {
  source_fee: number;
  vaea_fee: number;
  total_fee_sol: number;
  total_fee_usd: number;
  total_fee_pct: number;
}

export interface QuoteResponse {
  token: string;
  mint: string;
  amount_requested: number;
  source: string;
  fee_breakdown: FeeBreakdown;
  price_impact: number;
  valid_until: number;
}

export interface BuildResponse {
  prefix_instructions: any[];
  suffix_instructions: any[];
  lookup_tables: string[];
  estimated_fee_lamports: number;
  instruction_count: number;
}

export interface RouteCandidate {
  protocol: string;
  available_liquidity: number;
  total_cost_bps: number;
  total_cost_usd: number;
  sufficient_liquidity: boolean;
  feasible: boolean;
}

export interface RouteResponse {
  token_mint: string;
  token_symbol: string;
  amount: number;
  amount_usd: number;
  candidates: RouteCandidate[];
  reasoning: string;
}

export interface MatrixEntry {
  mint: string;
  symbol: string;
  name: string;
  liquidity: Record<string, number>;
  total_liquidity: number;
  total_liquidity_usd: number;
  best_protocol: string | null;
}

export interface MatrixResponse {
  updated_at: number;
  total_tokens: number;
  protocols: string[];
  tokens: MatrixEntry[];
}

// ── API Methods ──────────────────────────────────────────

export class VaeaApiClient {
  private readonly baseUrl: string;
  private readonly source: string;

  constructor(config?: VaeaPluginConfig) {
    this.baseUrl = config?.apiUrl ?? DEFAULT_API_URL;
    this.source = config?.source ?? 'sdk';
  }

  async getCapacity(): Promise<CapacityResponse> {
    return apiFetch<CapacityResponse>(this.baseUrl, '/v1/capacity');
  }

  async getQuote(token: string, amount: number): Promise<QuoteResponse> {
    return apiFetch<QuoteResponse>(
      this.baseUrl,
      `/v1/quote?token=${encodeURIComponent(token)}&amount=${amount}&source=${this.source}`,
    );
  }

  async findBestRoute(token: string, amount: number): Promise<RouteResponse> {
    return apiFetch<RouteResponse>(
      this.baseUrl,
      `/v1/route?token=${encodeURIComponent(token)}&amount=${amount}`,
    );
  }

  async build(params: {
    token: string;
    amount: number;
    user_pubkey: string;
    source?: string;
    max_fee_bps?: number;
  }): Promise<BuildResponse> {
    return apiFetch<BuildResponse>(this.baseUrl, '/v1/build', {
      method: 'POST',
      body: JSON.stringify({
        token: params.token,
        amount: params.amount,
        user_pubkey: params.user_pubkey,
        source: params.source ?? this.source,
        max_fee_bps: params.max_fee_bps,
      }),
    });
  }

  async getMatrix(): Promise<MatrixResponse> {
    return apiFetch<MatrixResponse>(this.baseUrl, '/v1/matrix');
  }
}
