import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable } from '../components/DocTable';

export default function McpIntroduction() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>MCP — Flash Loans for AI Agents</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      The VAEA MCP Server gives AI agents (Claude, Cursor, ElizaOS, GPT) direct access to <strong>flash loan liquidity</strong> on Solana. Discover pools, simulate strategies, and build atomic transactions — all through the standard <a href="https://modelcontextprotocol.io" target="_blank" rel="noopener" style={{color:'#823FFF'}}>Model Context Protocol</a>.
    </p>

    <Callout type="info">This documentation is for <strong>AI agent developers</strong> who want to give their agents access to flash loan capital. If you{"'"}re writing bot code directly, see the <a href="/flash/docs/introduction" style={{color:'var(--emerald)'}}>SDK documentation</a>. If you{"'"}re building a Solana protocol, see <a href="/flash/docs/ctx-introduction" style={{color:'var(--emerald)'}}>CTX</a>.</Callout>

    <h2 id="what" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>What is VAEA MCP</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      An MCP server is a standard interface that lets AI agents call <strong>tools</strong>, read <strong>resources</strong>, and use <strong>prompts</strong>. VAEA{"'"}s MCP server exposes flash loan operations as tools that any MCP-compatible AI agent can invoke.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      The agent doesn{"'"}t need to understand Solana transactions, PDAs, or lending protocols. It calls <code>vaea_get_capacity</code> to discover available liquidity, <code>vaea_find_best_route</code> to plan its strategy, and <code>vaea_build_flash_loan</code> to get a ready-to-sign transaction.
    </p>

    <h2 id="how" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>How It Works</h2>
    <div style={{ background: '#1E1E2E', borderRadius: 14, padding: '20px 24px', marginBottom: 24, fontFamily: "'JetBrains Mono', monospace", fontSize: '0.75rem', lineHeight: 1.8, color: '#CDD6F4' }}>
      <div style={{ color: '#6C7086' }}>{'// Agent flow — 4 steps to a flash loan'}</div>
      <div><span style={{ color: '#CBA6F7' }}>1.</span> Agent calls <span style={{ color: '#A6E3A1' }}>vaea_get_capacity</span>{'("SOL")'}</div>
      <div style={{ color: '#6C7086' }}>{'   → "245,000 SOL available across 3 protocols"'}</div>
      <div><span style={{ color: '#CBA6F7' }}>2.</span> Agent calls <span style={{ color: '#A6E3A1' }}>vaea_find_best_route</span>{'("SOL", 1000)'}</div>
      <div style={{ color: '#6C7086' }}>{'   → "Best: Marginfi, 2.1 bps total, 0.95 confidence"'}</div>
      <div><span style={{ color: '#CBA6F7' }}>3.</span> Agent calls <span style={{ color: '#A6E3A1' }}>vaea_build_flash_loan</span>{'("SOL", 1000, user_pubkey)'}</div>
      <div style={{ color: '#6C7086' }}>{'   → Serialized TX with begin_flash + end_flash'}</div>
      <div><span style={{ color: '#CBA6F7' }}>4.</span> Agent asks user to <span style={{ color: '#FAB387' }}>sign and send</span> the transaction</div>
      <div style={{ color: '#6C7086' }}>{'   → Agent inserts its arb/liquidation logic between borrow and repay'}</div>
    </div>

    <Callout type="tip"><strong>Zero private keys.</strong> The MCP server never handles private keys. It builds unsigned transactions that the agent asks the user (or a separate signing service) to sign. This is by design — the agent constructs, the user approves.</Callout>

    <h2 id="tools" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Tools Overview</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The MCP server exposes <strong>8 tools</strong>, <strong>6 resources</strong>, and <strong>3 prompts</strong>.
    </p>
    <DocTable headers={['Tool', 'Category', 'What It Does']} rows={[
      ['vaea_get_capacity', '👁️ Eyes', 'Available liquidity per token across all protocols'],
      ['vaea_get_quote', '👁️ Eyes', 'Fee breakdown for a specific borrow'],
      ['vaea_find_best_route', '👁️ Eyes', 'Best protocol + confidence score'],
      ['vaea_check_profitability', '👁️ Eyes', 'Net profit after all costs'],
      ['vaea_get_protocol_status', '👁️ Eyes', 'Protocol health (active/paused)'],
      ['vaea_get_liquidity_matrix', '👁️ Eyes', 'Full token × protocol breakdown'],
      ['vaea_build_flash_loan', '🤲 Hands', 'Build unsigned flash loan TX'],
      ['vaea_build_sandwich', '🤲 Hands', 'Build multi-token sandwich TX'],
    ]} />

    <h2 id="security" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Security Model</h2>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { title: 'No private keys', desc: 'MCP server never touches keys. TX is unsigned.' },
        { title: 'Read-only discovery', desc: '6 of 8 tools are read-only (Eyes). No state mutation.' },
        { title: 'User signs', desc: 'Agent builds TX, user reviews & signs via wallet.' },
        { title: 'Atomic', desc: 'If repay fails, entire TX reverts. Zero partial execution.' },
      ].map(c => (
        <div key={c.title} style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'white' }}>
          <div style={{ fontWeight: 800, fontSize: '0.82rem', marginBottom: 4 }}>{c.title}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.6 }}>{c.desc}</div>
        </div>
      ))}
    </div>

    <h2 id="packages" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Packages</h2>
    <DocTable headers={['Package', 'Language', 'Install']} rows={[
      ['@vaea/mcp-server', 'TypeScript', 'npx @vaea/mcp-server'],
      ['vaea-mcp (binary)', 'Rust', 'cargo install vaea-mcp'],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginTop: 12, fontSize: '0.88rem' }}>
      Both implementations expose the exact same 8 tools, 6 resources, and 3 prompts. Use TypeScript for quick setup, Rust for performance-critical deployments.
    </p>
  </>);
}
