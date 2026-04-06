import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable } from '../components/DocTable';

export default function McpIntroduction() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>AI Agent Integration</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      VAEA provides <strong>native plugins</strong> for <a href="https://github.com/sendaifun/solana-agent-kit" target="_blank" rel="noopener" style={{color:'#823FFF'}}>Solana Agent Kit</a>, <a href="https://github.com/goat-sdk/goat" target="_blank" rel="noopener" style={{color:'#823FFF'}}>GOAT SDK</a>, and the <a href="https://modelcontextprotocol.io" target="_blank" rel="noopener" style={{color:'#823FFF'}}>Model Context Protocol</a>. One line of code gives your AI agent access to <strong>aggregated flash loans</strong> across Kamino, Marginfi, and Jupiter Lend — 65+ tokens, automatic routing, built-in safety.
    </p>

    <Callout type="info">This documentation is for <strong>AI agent developers</strong> who want to give their agents access to flash loan capital. If you{"'"}re writing bot code directly, see the <a href="/flash/docs/introduction" style={{color:'var(--emerald)'}}>SDK documentation</a>. If you{"'"}re building a Solana protocol, see <a href="/flash/docs/ctx-introduction" style={{color:'var(--emerald)'}}>CTX</a>.</Callout>

    <h2 id="what" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Quick Start — Solana Agent Kit</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The <strong>recommended</strong> way to integrate VAEA with AI agents. Works with ElizaOS, LangChain, Vercel AI SDK, and any Agent Kit v2-compatible framework.
    </p>
    <Code lang="typescript" code={`import { SolanaAgentKit } from "solana-agent-kit";
import { VaeaFlashPlugin } from "@vaea/solana-agent-kit-plugin";

const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
  .use(VaeaFlashPlugin());  // ← 1 line, that's it

// Your agent now has 5 flash loan tools:
// vaea_check_capacity, vaea_get_quote, vaea_find_best_route,
// vaea_check_profitability, vaea_build_flash_loan`} />

    <h2 id="goat" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GOAT SDK Plugin</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      For agents built with the GOAT framework (200+ plugins, framework-agnostic).
    </p>
    <Code lang="typescript" code={`import { vaeaFlashPlugin } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlashPlugin()],
});`} />

    <h2 id="mcp" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>MCP Server (Claude, Cursor)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      For AI agents using the Model Context Protocol (Claude Desktop, Cursor, Windsurf). Provides 8 tools, 6 resources, and 3 prompts.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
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

    <h2 id="tools" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Plugin Tools (5)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      All plugins (Agent Kit, GOAT, MCP) share the same <strong>5 core tools</strong>. The MCP server adds 3 bonus tools.
    </p>
    <DocTable headers={['Tool', 'Category', 'What It Does']} rows={[
      ['vaea_check_capacity', '👁️ Eyes', 'Available liquidity per token across all protocols'],
      ['vaea_get_quote', '👁️ Eyes', 'Fee breakdown for a specific borrow'],
      ['vaea_find_best_route', '👁️ Eyes', 'Best protocol + cost comparison'],
      ['vaea_check_profitability', '👁️ Eyes', 'Net profit after all costs'],
      ['vaea_build_flash_loan', '🔧 Build', 'Build unsigned flash loan TX'],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginTop: 12, marginBottom: 16, fontSize: '0.82rem', fontStyle: 'italic' }}>
      MCP also includes: vaea_get_protocol_status, vaea_get_liquidity_matrix, vaea_build_sandwich
    </p>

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
    <DocTable headers={['Package', 'Framework', 'Install']} rows={[
      ['@vaea/solana-agent-kit-plugin', 'Agent Kit v2', 'npm i @vaea/solana-agent-kit-plugin'],
      ['@vaea/goat-plugin', 'GOAT SDK', 'npm i @vaea/goat-plugin'],
      ['@vaea/mcp-server', 'MCP (Claude/Cursor)', 'npx @vaea/mcp-server'],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginTop: 12, fontSize: '0.88rem' }}>
      Use Agent Kit or GOAT for autonomous agents. Use MCP for interactive AI assistants (Claude Desktop, Cursor).
    </p>
  </>);
}
