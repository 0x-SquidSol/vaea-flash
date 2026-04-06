import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';

export default function AiBuildTx() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Building Atomic Transactions</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      How an AI agent builds and executes a complete flash loan — from discovery to signed transaction.
    </p>

    <h2 id="flow" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Agent Flow</h2>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
      {[
        { step: '1', title: 'Discover', tool: 'vaea_check_capacity', desc: 'Agent checks what tokens and how much liquidity is available.' },
        { step: '2', title: 'Plan', tool: 'vaea_find_best_route', desc: 'Agent finds the optimal protocol. Evaluates cost and alternatives.' },
        { step: '3', title: 'Validate', tool: 'vaea_check_profitability', desc: 'Agent checks if the strategy is profitable after all costs (fee + gas + tip).' },
        { step: '4', title: 'Build', tool: 'vaea_build_flash_loan', desc: 'Agent gets prefix/suffix instructions with an _agent_hint marker.' },
        { step: '5', title: 'Insert', tool: '(agent logic)', desc: 'Agent builds its own instructions (arb, liquidation, swap) and inserts them at _agent_hint.' },
        { step: '6', title: 'Sign', tool: '(user wallet)', desc: 'Agent presents the TX to the user for signing. Plugins never touch keys.' },
      ].map(s => (
        <div key={s.step} style={{ display: 'flex', gap: 14, padding: '14px 18px', borderRadius: 14, border: '1px solid var(--border)', background: 'white', alignItems: 'flex-start' }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: '#823FFF10', color: '#823FFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '0.82rem', flexShrink: 0 }}>{s.step}</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.85rem', marginBottom: 2 }}>{s.title} <code style={{ fontSize: '0.72rem', color: 'var(--text-3)' }}>{s.tool}</code></div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-2)', lineHeight: 1.6 }}>{s.desc}</div>
          </div>
        </div>
      ))}
    </div>

    <h2 id="structure" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Transaction Structure</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      <code>vaea_build_flash_loan</code> returns prefix + suffix instructions that wrap the agent{"'"}s logic:
    </p>
    <div style={{ background: '#1E1E2E', borderRadius: 14, padding: '20px 24px', marginBottom: 24, fontFamily: "'JetBrains Mono', monospace", fontSize: '0.75rem', lineHeight: 1.8, color: '#CDD6F4' }}>
      <div style={{ color: '#6C7086' }}>{'// Atomic sandwich transaction'}</div>
      <div>┌──────────────────────────────────┐</div>
      <div>│ <span style={{ color: '#A6E3A1' }}>begin_flash</span>(SOL, 1000)          │  ← VAEA borrows from protocol</div>
      <div>│                                  │</div>
      <div>│ <span style={{ color: '#FAB387' }}>_agent_hint: INSERT_LOGIC_HERE</span>  │  ← Agent inserts its IX here</div>
      <div>│                                  │</div>
      <div>│ <span style={{ color: '#A6E3A1' }}>end_flash</span>(SOL, 1000 + fee)      │  ← VAEA repays + collects fee</div>
      <div>└──────────────────────────────────┘</div>
    </div>
    <Callout type="warn">The borrowed funds must be fully repaid (amount + fee) by the end of the transaction. If repayment fails, the entire transaction reverts atomically.</Callout>

    <h2 id="sign" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Signing &amp; Sending</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The plugin returns an <strong>unsigned</strong> serialized transaction. The agent must:
    </p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { title: 'Present to user', desc: 'Show the TX details for review and approval.' },
        { title: 'Sign with wallet', desc: 'Use the user\'s wallet (Phantom, Solflare) to sign.' },
        { title: 'Send to RPC', desc: 'Submit the signed TX to Solana.' },
        { title: 'Confirm', desc: 'Wait for confirmation. Reverts atomically on failure.' },
      ].map(c => (
        <div key={c.title} style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'white' }}>
          <div style={{ fontWeight: 800, fontSize: '0.82rem', marginBottom: 4 }}>{c.title}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.6 }}>{c.desc}</div>
        </div>
      ))}
    </div>

    <h2 id="example" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Full Example</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Complete interaction between an AI agent and the VAEA plugin:
    </p>
    <div style={{ background: '#1E1E2E', borderRadius: 14, padding: '20px 24px', marginBottom: 24, fontFamily: "'JetBrains Mono', monospace", fontSize: '0.72rem', lineHeight: 2, color: '#CDD6F4' }}>
      <div style={{ color: '#89B4FA' }}>{'Agent: "I want to arbitrage SOL across Orca and Raydium"'}</div>
      <div style={{ color: '#6C7086' }}>{''}</div>
      <div>→ <span style={{ color: '#A6E3A1' }}>vaea_check_capacity</span>({`{"token":"SOL"}`})</div>
      <div style={{ color: '#6C7086' }}>{'  ← 245,000 SOL available, $36.7M'}</div>
      <div style={{ color: '#6C7086' }}>{''}</div>
      <div>→ <span style={{ color: '#A6E3A1' }}>vaea_find_best_route</span>({`{"token":"SOL","amount":1000}`})</div>
      <div style={{ color: '#6C7086' }}>{'  ← Marginfi, 2.1 bps, confidence 0.95'}</div>
      <div style={{ color: '#6C7086' }}>{''}</div>
      <div>→ <span style={{ color: '#A6E3A1' }}>vaea_check_profitability</span>({`{"token":"SOL","amount":1000,"expected_revenue":0.5}`})</div>
      <div style={{ color: '#6C7086' }}>{'  ← net: 0.29 SOL, recommendation: "send"'}</div>
      <div style={{ color: '#6C7086' }}>{''}</div>
      <div>→ <span style={{ color: '#A6E3A1' }}>vaea_build_flash_loan</span>({`{"token":"SOL","amount":1000,"user_pubkey":"..."}`})</div>
      <div style={{ color: '#6C7086' }}>{'  ← serialized TX with _agent_hint'}</div>
      <div style={{ color: '#6C7086' }}>{''}</div>
      <div style={{ color: '#89B4FA' }}>{'Agent: "Here\'s the transaction. It borrows 1000 SOL, swaps on Orca,'}</div>
      <div style={{ color: '#89B4FA' }}>{'        sells on Raydium, and repays. Expected profit: 0.29 SOL.'}</div>
      <div style={{ color: '#89B4FA' }}>{'        Please sign to execute."'}</div>
    </div>
  </>);
}
