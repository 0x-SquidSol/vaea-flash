/**
 * VAEA Flash MCP — Typed HTTP Client
 *
 * Wraps every VAEA API endpoint with proper types and error handling.
 * No dependency on @vaea/flash SDK — pure HTTP for zero-config operation.
 */

import type {
  CapacityResponse, AggregatedCapacityResponse, QuoteResponse,
  BuildResponse, FlashBuildResponse, VteResponse, HealthResponse,
  MatrixResponse, SourcesResponse, StatsResponse, ProfitabilityResult,
} from './types.js';

const TIMEOUT_MS = 8_000;

export class VaeaApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
    public readonly endpoint: string,
  ) {
    super(`VAEA API ${status} on ${endpoint}: ${body.slice(0, 200)}`);
    this.name = 'VaeaApiError';
  }
}

export class VaeaClient {
  constructor(private readonly baseUrl: string) {}

  // ── Capacity ─────────────────────────────────────────

  async getCapacity(): Promise<CapacityResponse> {
    return this.get('/v1/capacity');
  }

  async getAggregatedCapacity(): Promise<AggregatedCapacityResponse> {
    return this.get('/v1/capacity/aggregated');
  }

  // ── Quote ────────────────────────────────────────────

  async getQuote(token: string, amount: number, source = 'sdk'): Promise<QuoteResponse> {
    return this.get(`/v1/quote?token=${enc(token)}&amount=${amount}&source=${source}`);
  }

  // ── Build (prefix + suffix) ──────────────────────────

  async buildSimple(params: {
    token: string;
    amount: number;
    user_pubkey: string;
    source?: string;
  }): Promise<BuildResponse> {
    return this.post('/v1/build', {
      token: params.token,
      amount: params.amount,
      user_pubkey: params.user_pubkey,
      source: params.source ?? 'sdk',
    });
  }

  // ── Flash Build (full assembler) ─────────────────────

  async buildFlashLoan(params: {
    user_pubkey: string;
    token_mint: string;
    amount: number;
    sources?: Array<{ protocol: string; amount: number }>;
    priority_fee?: string;
    max_fee_bps?: number;
    marginfi_account?: string;
  }): Promise<FlashBuildResponse> {
    return this.post('/v1/flash/build', {
      user_pubkey: params.user_pubkey,
      token_mint: params.token_mint,
      amount: params.amount,
      sources: params.sources ?? [],
      source: 'sdk',
      priority_fee: params.priority_fee ?? 'auto',
      max_fee_bps: params.max_fee_bps,
      marginfi_account: params.marginfi_account,
    });
  }

  // ── VTE (Truth Engine) ───────────────────────────────

  async findBestRoute(token: string, amount: number, opts?: {
    max_fee_bps?: number;
  }): Promise<VteResponse> {
    const params = new URLSearchParams({
      token, amount: String(amount), source: 'sdk', alternatives: 'true',
    });
    if (opts?.max_fee_bps) params.set('max_fee_bps', String(opts.max_fee_bps));
    return this.get(`/v1/vte?${params}`);
  }

  // ── Health ───────────────────────────────────────────

  async getHealth(): Promise<HealthResponse> {
    return this.get('/v1/health');
  }

  // ── Matrix ───────────────────────────────────────────

  async getMatrix(): Promise<MatrixResponse> {
    return this.get('/v1/matrix');
  }

  // ── Sources ──────────────────────────────────────────

  async getSources(): Promise<SourcesResponse> {
    return this.get('/v1/sources');
  }

  // ── Discovery ────────────────────────────────────────

  async getDiscovery(): Promise<unknown> {
    return this.get('/v1/discovery');
  }

  // ── Stats ────────────────────────────────────────────

  async getStats(): Promise<StatsResponse> {
    return this.get('/v1/stats');
  }

  // ── Profitability (computed from quote) ──────────────

  async checkProfitability(params: {
    token: string;
    amount: number;
    expected_revenue: number;
    jito_tip?: number;
    priority_fee?: number;
  }): Promise<ProfitabilityResult> {
    const quote = await this.getQuote(params.token, params.amount);

    const vaea_fee = quote.fee_breakdown.vaea_fee;
    const network_fee = 0.000005; // Solana base fee: 5000 lamports (constant, not variable)
    const priority_fee = params.priority_fee ?? 0;
    const jito_tip = params.jito_tip ?? 0;
    const total_cost = vaea_fee + network_fee + priority_fee + jito_tip;
    const net_profit = params.expected_revenue - total_cost;

    const recommendation: 'send' | 'wait' | 'abort' =
      net_profit > total_cost * 2 ? 'send' :
      net_profit > 0 ? 'wait' : 'abort';

    return {
      profitable: net_profit > 0,
      net_profit,
      recommendation,
      breakdown: {
        revenue: params.expected_revenue,
        vaea_fee,
        network_fee,
        priority_fee,
        jito_tip,
        total_cost,
      },
      quote,
    };
  }

  // ── HTTP primitives ──────────────────────────────────

  private async get<T>(path: string): Promise<T> {
    return this.request('GET', path);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    return this.request('POST', path, body);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method,
        signal: controller.signal,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          'User-Agent': 'vaea-mcp/0.1.0',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new VaeaApiError(res.status, text, path);
      }

      return await res.json() as T;
    } catch (err) {
      if (err instanceof VaeaApiError) throw err;
      if ((err as Error).name === 'AbortError') {
        throw new VaeaApiError(0, `Timeout after ${TIMEOUT_MS}ms`, path);
      }
      throw new VaeaApiError(0, (err as Error).message, path);
    } finally {
      clearTimeout(timer);
    }
  }
}

function enc(s: string): string {
  return encodeURIComponent(s);
}
