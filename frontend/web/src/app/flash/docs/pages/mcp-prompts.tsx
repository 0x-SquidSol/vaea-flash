import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable } from '../components/DocTable';

export default function McpPrompts() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Prompts (3)</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Pre-built strategy prompts that guide the AI agent through complete flash loan workflows. Each prompt includes step-by-step instructions and tool call sequences.
    </p>

    <h2 id="arbitrage" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>flash_arbitrage</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 12, fontSize: '0.88rem' }}>
      Guides the agent through a complete arbitrage strategy: check liquidity, find the best route, verify profitability, build the transaction.
    </p>
    <DocTable headers={['Parameter', 'Type', 'Description']} rows={[
      ['token', 'string (required)', 'Token to borrow (SOL, USDC, mSOL...)'],
      ['amount', 'number (required)', 'Amount to borrow'],
    ]} />
    <div style={{ background: '#1E1E2E', borderRadius: 12, padding: '16px 20px', marginTop: 16, marginBottom: 24, fontFamily: "'JetBrains Mono', monospace", fontSize: '0.72rem', lineHeight: 1.8, color: '#CDD6F4' }}>
      <div style={{ color: '#6C7086' }}>{'// Agent receives this strategy guide:'}</div>
      <div>Step 1: Call <span style={{ color: '#A6E3A1' }}>vaea_get_capacity</span>(token) — check available liquidity</div>
      <div>Step 2: Call <span style={{ color: '#A6E3A1' }}>vaea_find_best_route</span>(token, amount) — find optimal protocol</div>
      <div>Step 3: Call <span style={{ color: '#A6E3A1' }}>vaea_check_profitability</span>() — verify profit after costs</div>
      <div>Step 4: Call <span style={{ color: '#A6E3A1' }}>vaea_build_flash_loan</span>() — construct TX</div>
      <div>Step 5: Insert arb instructions at <span style={{ color: '#FAB387' }}>_agent_hint</span> position</div>
    </div>

    <h2 id="liquidation" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>flash_liquidation</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 12, fontSize: '0.88rem' }}>
      Guides the agent through flash loan-powered liquidation: borrow collateral token, liquidate unhealthy position, receive bonus, repay.
    </p>
    <DocTable headers={['Parameter', 'Type', 'Description']} rows={[
      ['protocol', 'string (required)', 'Lending protocol to liquidate on (marginfi, kamino...)'],
      ['token', 'string (required)', 'Collateral token to borrow'],
    ]} />

    <h2 id="swap" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>flash_collateral_swap</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 12, fontSize: '0.88rem' }}>
      Guides a collateral swap: borrow new collateral, deposit into position, withdraw old collateral, swap, repay.
    </p>
    <DocTable headers={['Parameter', 'Type', 'Description']} rows={[
      ['from_token', 'string (required)', 'Current collateral token'],
      ['to_token', 'string (required)', 'Desired collateral token'],
      ['lending_protocol', 'string (required)', 'Protocol where the position exists'],
    ]} />

    <Callout type="info">Prompts are optional guides. The agent can also compose tool calls freely without following a prompt template. Prompts just provide pre-optimized workflows for common strategies.</Callout>
  </>);
}
