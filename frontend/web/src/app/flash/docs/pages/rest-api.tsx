import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function RestApi() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>REST API</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Direct HTTP integration for custom integrations or languages without an SDK.</p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}><strong>Base URL:</strong> <code>https://api.vaea.fi</code></p>
    <Callout type="info">If you{"'"}re using the TypeScript, Rust, or Python SDK, you <strong>don{"'"}t need the REST API</strong> — the SDK handles everything. Use the API for custom integrations or unsupported languages.</Callout>

    <h2 id="capacity" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/capacity</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Returns real-time borrowing capacity for all 60+ supported tokens.</p>
    <Code code={`curl https://api.vaea.fi/v1/capacity

// Response:
{
  "updated_at": "2026-03-28T20:00:00Z",
  "tokens": [
    {
      "symbol": "SOL",
      "mint": "So11111111111111111111111111111111111111112",
      "decimals": 9,
      "max_amount": 50000,
      "route_type": "direct",
      "source_protocol": "Marginfi",
      "status": "available"
    },
    {
      "symbol": "mSOL",
      "mint": "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",
      "decimals": 9,
      "max_amount": 12000,
      "route_type": "direct",
      "source_protocol": "Marginfi",
      "status": "available"
    }
  ]
}`} lang="bash" />

    <h2 id="quote" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/quote</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Get a fee quote with full cost breakdown.</p>
    <Code code={`curl "https://api.vaea.fi/v1/quote?token=SOL&amount=1000&source=sdk"

// Response:
{
  "token": "SOL",
  "amount": 1000,
  "route_type": "direct",
  "source_protocol": "Marginfi",
  "fee_breakdown": {
    "source_fee": 0,
    "swap_in_fee": 0,
    "swap_out_fee": 0,
    "vaea_fee": 0.2,
    "total_fee_sol": 0.2,
    "total_fee_usd": 16.6,
    "total_fee_pct": 0.02
  }
}`} lang="bash" />

    <h2 id="build" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>POST /v1/build</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Build flash loan instructions server-side. Returns base64-encoded instructions.</p>
    <Code code={`curl -X POST https://api.vaea.fi/v1/build \\
  -H "Content-Type: application/json" \\
  -d '{"token":"SOL","amount":1000,"payer":"YOUR_PUBKEY","source":"sdk"}'

// Response:
{
  "prefix_instructions": [
    {
      "program_id": "VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b",
      "data": "BASE64_ENCODED...",
      "accounts": [
        { "pubkey": "...", "is_signer": true, "is_writable": true }
      ]
    }
  ],
  "suffix_instructions": [ ... ],
  "lookup_tables": ["DjncKSi9KqtnFx6hFYa7ARmwJ7B4Y7UH3XpR2XEuXNJr"],
  "estimated_fee_lamports": 300000
}`} lang="bash" />

    <h2 id="parse" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>parseApiInstruction()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>SDK helper to convert API response instructions into native <code>TransactionInstruction</code>:</p>
    <Code code={`import { parseApiInstruction } from '@vaea/flash';

// Convert /v1/build response to native instructions
const buildResponse = await fetch('https://api.vaea.fi/v1/build', { ... });
const data = await buildResponse.json();

const prefixIxs = data.prefix_instructions.map(parseApiInstruction);
const suffixIxs = data.suffix_instructions.map(parseApiInstruction);

// Sandwich: prefix + your logic + suffix
const allIxs = [...prefixIxs, myArbIx, ...suffixIxs];`} lang="typescript" />

    <h2 id="health" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/health</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Check the health of all VAEA Flash components — scanner, Redis cache, and <strong>per-protocol pause status</strong>. Uses on-chain data to detect Marginfi PanicStateCache and Kamino emergency_mode.</p>
    <Code code={`curl https://api.vaea.fi/v1/health

// Response:
{
  "status": "ok",
  "timestamp": 1711828800,
  "components": {
    "redis": { "status": "ok" },
    "scanner": { "status": "ok", "cache_age_ms": 1200 },
    "program": { "status": "ok", "program_id": "VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b" }
  },
  "protocols": {
    "marginfi": { "status": "paused", "paused": true, "token_count": 85 },
    "kamino": { "status": "active", "paused": false, "token_count": 45 },
    "jupiter_lend": { "status": "active", "paused": false, "token_count": 33 }
  },
  "active_protocols": 2,
  "total_protocols": 3
}`} lang="bash" />

    <h2 id="matrix" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/matrix</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Returns the full <strong>liquidity matrix</strong> — per-protocol per-token available liquidity. This is the aggregator{"'"}s core data structure: it shows exactly how much of each token is available on each lending protocol.</p>
    <Code code={`curl https://api.vaea.fi/v1/matrix

// Response:
{
  "updated_at": "2026-03-28T20:00:00Z",
  "total_tokens": 63,
  "total_direct": 63,
  "tokens": [
    {
      "symbol": "SOL",
      "mint": "So11111111111111111111111111111111111111112",
      "name": "Solana",
      "decimals": 9,
      "route_type": "direct",
      "liquidity": {
        "marginfi": 50000.0,
        "kamino": 30000.0,
        "jupiter_lend": 35000.0
      },
      "total_liquidity_usd": 64422672.67,
      "logo_uri": "https://cdn.jupiter.so/..."
    }
  ]
}`} lang="bash" />

    <h2 id="vte" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/vte</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Resolve the <strong>optimal flash loan route</strong> via the Truth Engine. Evaluates all direct paths across lending protocols, scores confidence, and selects the cheapest feasible option.</p>
    <Code code={`curl "https://api.vaea.fi/v1/vte?token=SOL&amount=50000&source=sdk"

// Response:
{
  "token_symbol": "SOL",
  "token_mint": "So11111111111111111111111111111111111111112",
  "amount": 50000,
  "amount_usd": 4200000,
  "best_route": {
    "strategy": { "type": "direct", "protocol": "marginfi", "available": 391413.79 },
    "breakdown": { "protocol_bps": 0, "vaea_bps": 2, "gas_bps": 0, "total_bps": 2 },
    "confidence": { "score": 1.0, "label": "high" },
    "reasoning": "Direct borrow from marginfi — 2 bps total (0 protocol + 2 VAEA). 37815.30 SOL available (confidence: 100%)."
  },
  "candidates": [
    {
      "strategy_type": "direct",
      "protocol": "marginfi",
      "total_cost_bps": 2,
      "feasible": true,
      "available_liquidity": 37815.30
    }
  ]
}`} lang="bash" />

    <h2 id="sources" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/sources</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>List all supported lending protocols, their program IDs, token counts, and fee tiers.</p>
    <Code code={`curl https://api.vaea.fi/v1/sources

// Response:
{
  "protocols": [
    { "id": "marginfi", "name": "Marginfi", "program_id": "MFv2hWf31Z9kbCa...", "token_count": 143 },
    { "id": "kamino", "name": "Kamino Lend", "program_id": "KLend2g3cP87fff...", "token_count": 51 },
    { "id": "jupiter_lend", "name": "Jupiter Lend", "program_id": "jupeiUmn818Jg1e...", "token_count": 39 }
  ],
  "discovery": "dynamic",
  "fee_tiers": {
    "sdk": { "bps": 2 },
    "ui": { "bps": 2 },
    "protocol": { "bps": 2 }
  }
}`} lang="bash" />

    <h2 id="discovery" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/discovery</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Returns a summary of the dynamic token discovery process — how many tokens were found across all protocols at scanner boot time.</p>
    <Code code={`curl https://api.vaea.fi/v1/discovery

// Response:
{
  "total_tokens": 123,
  "protocols": {
    "marginfi": { "banks": 143, "valid": 85 },
    "kamino": { "reserves": 51, "valid": 45 },
    "jupiter_lend": { "reserves": 39, "valid": 33 }
  },
  "discovered_at": "2026-03-30T12:00:00Z"
}`} lang="bash" />

    <h2 id="aggregated" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GET /v1/capacity/aggregated</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Like <code>/v1/capacity</code> but with <strong>per-source breakdown</strong> — shows exactly how much each lending protocol can provide per token.</p>
    <Code code={`curl https://api.vaea.fi/v1/capacity/aggregated

// Response:
{
  "updated_at": 1711828800,
  "tokens": [
    {
      "symbol": "SOL",
      "sources": [
        { "protocol": "marginfi", "pool": "main", "available": 50000 },
        { "protocol": "kamino", "pool": "main", "available": 30000 },
        { "protocol": "jupiter_lend", "pool": "main", "available": 35000 }
      ],
      "total_available": 115000,
      "total_available_usd": 9315000.0
    }
  ]
}`} lang="bash" />

    <h2 id="limits" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Rate Limits</h2>
    <DocTable headers={['Scope', 'Limit', 'Notes']} rows={[
      [<strong>Per IP</strong>, <Tag>30 req/sec</Tag>, 'Applies to all endpoints'],
      [<strong>Global</strong>, <Tag color="sky">500 req/sec</Tag>, 'Server-wide cap across all clients'],
    ]} />
    <Callout type="tip">For high-frequency bots, use <code>executeLocal()</code> in <a href="/flash/docs/turbo-mode" style={{color:'var(--emerald)'}}>Turbo Mode</a> — it doesn{"'"}t call the API at all, so no rate limit applies.</Callout>
  </>);
}
