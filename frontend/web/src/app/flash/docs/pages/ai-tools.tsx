import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable } from '../components/DocTable';

export default function AiTools() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Plugin Tools</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Every VAEA plugin (Agent Kit, GOAT, MCP) exposes <strong>5 core tools</strong>. Here{"'"}s what each one does, with examples.
    </p>

    {/* ── check_capacity ── */}
    <h2 id="capacity" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>vaea_check_capacity <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 500, marginLeft: 8 }}>👁️ Read-only</span></h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Discover available flash loan liquidity. Returns all tokens or filter by symbol. <strong>Always call this first</strong> to know what{"'"}s available.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 8, fontSize: '0.82rem' }}>
      <strong>Agent prompt:</strong> <em>{"\""}What tokens can I flash borrow?{"\""}  ·  {"\""}How much SOL is available?{"\""}  ·  {"\""}Show me flash loan liquidity{"\""}
      </em>
    </p>
    <Code lang="typescript" code={`// Agent Kit
const result = await agent.methods.vaea_check_capacity({ token: "SOL" });
// → { total_tokens: 67, tokens: [{ symbol: "SOL", max_amount: 245000, ... }] }

// GOAT — called automatically by the LLM, no code needed`} />

    {/* ── get_quote ── */}
    <h2 id="quote" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>vaea_get_quote <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 500, marginLeft: 8 }}>👁️ Read-only</span></h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Get the exact fee breakdown before borrowing. Shows protocol fee + VAEA fee + total cost.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 8, fontSize: '0.82rem' }}>
      <strong>Agent prompt:</strong> <em>{"\""}How much would it cost to borrow 1000 SOL?{"\""}  ·  {"\""}What{"'"}s the fee for a 5000 USDC flash loan?{"\""}
      </em>
    </p>
    <Code lang="typescript" code={`const quote = await agent.methods.vaea_get_quote({ token: "SOL", amount: 1000 });
// → { source: "kamino", protocol_fee_bps: 0.1, vaea_fee_bps: 2,
//     total_fee_sol: 0.03, total_fee_usd: 4.50 }`} />

    {/* ── find_best_route ── */}
    <h2 id="route" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>vaea_find_best_route <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 500, marginLeft: 8 }}>👁️ Read-only</span></h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Compare all protocols and find the cheapest source. Returns ranked candidates.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 8, fontSize: '0.82rem' }}>
      <strong>Agent prompt:</strong> <em>{"\""}Find the cheapest flash loan for 5000 USDC{"\""}  ·  {"\""}Compare routes for 100 SOL{"\""}
      </em>
    </p>
    <Code lang="typescript" code={`const route = await agent.methods.vaea_find_best_route({ token: "USDC", amount: 5000 });
// → { best_route: { protocol: "marginfi", cost_bps: 2.0 },
//     candidates: [
//       { protocol: "marginfi", cost_bps: 2.0 },
//       { protocol: "kamino",   cost_bps: 2.1 },
//       { protocol: "juplend",  cost_bps: 2.0 }
//     ] }`} />

    {/* ── check_profitability ── */}
    <h2 id="profitability" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>vaea_check_profitability <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 500, marginLeft: 8 }}>👁️ Read-only</span></h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Verify a strategy is profitable after <strong>all costs</strong> — VAEA fee, network fee, Jito tip. The agent should call this before building a TX.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 8, fontSize: '0.82rem' }}>
      <strong>Agent prompt:</strong> <em>{"\""}Is this arb profitable?{"\""}  ·  {"\""}Check if borrowing 1000 SOL for 0.5 SOL revenue makes sense{"\""}
      </em>
    </p>
    <Code lang="typescript" code={`const profit = await agent.methods.vaea_check_profitability({
  token: "SOL", amount: 1000,
  expected_revenue_sol: 0.5, jito_tip_sol: 0.001
});
// → { verdict: "✅ PROFITABLE", net_profit_sol: 0.12,
//     costs: { vaea_fee: 0.03, network_fee: 0.00025, jito_tip: 0.001 } }`} />

    {/* ── build_flash_loan ── */}
    <h2 id="build" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>vaea_build_flash_loan <span style={{ fontSize: '0.7rem', color: '#F97316', fontWeight: 600, marginLeft: 8 }}>🔧 Build</span></h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Build the atomic flash loan transaction. Returns <strong>prefix</strong> and <strong>suffix</strong> instructions that wrap the agent{"'"}s custom logic. The agent inserts its swap/arb/liquidation instructions between them.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 8, fontSize: '0.82rem' }}>
      <strong>Agent prompt:</strong> <em>{"\""}Build a 1000 SOL flash loan for my wallet{"\""}  ·  {"\""}Create a flash loan transaction{"\""}
      </em>
    </p>
    <Code lang="typescript" code={`const tx = await agent.methods.vaea_build_flash_loan({
  token: "SOL", amount: 1000,
  user_pubkey: "7nYvRrpJLDfWZqxfhBFSGQ8n1KFjxJHf2bnvStRcSVEv"
});
// → { prefix_instructions: [...],  // begin_flash
//     suffix_instructions: [...],  // end_flash + fee transfer
//     lookup_tables: [...]         // for VersionedTransaction }`} />

    <Callout type="warn">This is the only tool that creates a transaction. The agent <strong>must not sign or send</strong> — it returns the unsigned TX for the user to review and sign separately.</Callout>

    {/* ── Summary table ── */}
    <h2 id="summary" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Summary</h2>
    <DocTable headers={['Tool', 'Type', 'Input', 'Output']} rows={[
      ['vaea_check_capacity', '👁️', 'token? (optional)', 'Available liquidity per token'],
      ['vaea_get_quote', '👁️', 'token, amount', 'Fee breakdown'],
      ['vaea_find_best_route', '👁️', 'token, amount', 'Ranked protocol routes'],
      ['vaea_check_profitability', '👁️', 'token, amount, revenue, tip', 'Profit/loss verdict'],
      ['vaea_build_flash_loan', '🔧', 'token, amount, pubkey', 'Unsigned TX instructions'],
    ]} />
  </>);
}
