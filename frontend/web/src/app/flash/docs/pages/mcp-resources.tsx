import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable } from '../components/DocTable';

export default function McpResources() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Resources (6)</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      MCP resources provide live data that the agent can read at any time to understand the current state of flash loan markets.
    </p>

    {[
      { id: 'liquidity', uri: 'vaea://liquidity', name: 'Flash Loan Liquidity', desc: 'Real-time borrowing capacity for all tokens. Refreshes every 2 seconds. Returns token symbol, max amount, USD value, fee tier, and source protocol.' },
      { id: 'fees', uri: 'vaea://fees', name: 'Fee Schedule', desc: 'Current fee structure: 2 bps flat for SDK/UI/Protocol. Includes protocol-specific fees (Kamino ~0.1 bps), VAEA overlay, and minimum fee (1 lamport).' },
      { id: 'protocols', uri: 'vaea://protocols', name: 'Protocol Status', desc: 'Active/paused/degraded status for each lending protocol (Marginfi, Kamino, Jupiter Lend). Includes token count and last check timestamp.' },
      { id: 'matrix', uri: 'vaea://matrix', name: 'Liquidity Matrix', desc: 'Full token × protocol breakdown. Shows exactly how much of each token is available on each protocol. Essential for split-route decisions.' },
      { id: 'stats', uri: 'vaea://stats', name: 'API Statistics', desc: 'Backend performance metrics: uptime, request count, average response time, cache hit rate.' },
      { id: 'discovery', uri: 'vaea://discovery', name: 'Token Discovery', desc: 'Dynamically discovered tokens from on-chain data. Includes newly listed tokens that may not be in the curated list yet.' },
    ].map(r => (
      <div key={r.id}>
        <h2 id={r.id} style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
          <code style={{ fontSize: '1rem', color: '#823FFF' }}>{r.uri}</code>
        </h2>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>{r.name}</div>
        <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.85rem' }}>{r.desc}</p>
      </div>
    ))}

    <Callout type="tip">Resources are read-only and always return the latest data. The agent can poll them to monitor market conditions before executing a strategy.</Callout>
  </>);
}
