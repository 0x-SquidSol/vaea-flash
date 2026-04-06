/**
 * VAEA Flash — API Client for GOAT SDK Plugin
 *
 * Self-contained HTTP wrapper. No dependency on the full SDK.
 */

const DEFAULT_API_URL = 'https://api.vaea.fi';
const TIMEOUT_MS = 8_000;

export interface VaeaGoatConfig {
  apiUrl?: string;
}

// ── Base58 validation ────────────────────────────────────

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function validatePubkey(pubkey: string, name: string): void {
  if (!pubkey || !BASE58_REGEX.test(pubkey)) {
    throw new Error(
      `Invalid ${name}: '${pubkey}'. Must be a valid Solana base58 address (32-44 chars).`,
    );
  }
}

// ── Fetch wrapper ────────────────────────────────────────

export async function apiFetch<T>(baseUrl: string, path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-VAEA-Source': 'goat-plugin',
        ...(init?.headers ?? {}),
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

export class VaeaGoatClient {
  readonly baseUrl: string;

  constructor(config?: VaeaGoatConfig) {
    this.baseUrl = config?.apiUrl ?? DEFAULT_API_URL;
  }

  async getCapacity(): Promise<any> {
    return apiFetch<any>(this.baseUrl, '/v1/capacity');
  }

  async getQuote(token: string, amount: number): Promise<any> {
    return apiFetch<any>(this.baseUrl, `/v1/quote?token=${encodeURIComponent(token)}&amount=${amount}`);
  }

  async findBestRoute(token: string, amount: number): Promise<any> {
    return apiFetch<any>(this.baseUrl, `/v1/route?token=${encodeURIComponent(token)}&amount=${amount}`);
  }

  async build(params: { token: string; amount: number; user_pubkey: string; max_fee_bps?: number }): Promise<any> {
    return apiFetch<any>(this.baseUrl, '/v1/build', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
}
