import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function AiMcp() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>MCP Server</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      For <strong>interactive AI assistants</strong> like Claude Desktop, Cursor, or Windsurf. The MCP server exposes all VAEA tools via the <a href="https://modelcontextprotocol.io" target="_blank" rel="noopener" style={{color:'#823FFF'}}>Model Context Protocol</a> standard.
    </p>
    <Callout type="info">MCP is for <strong>human-in-the-loop</strong> agents (chat assistants). For <strong>autonomous agents</strong>, use the <a href="/flash/docs/ai-overview" style={{color:'var(--emerald)'}}>Agent Kit or GOAT plugins</a> instead — they{"'"}re more direct and don{"'"}t require an MCP client.</Callout>

    <h2 id="claude" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Claude Desktop</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Add to <code>claude_desktop_config.json</code>:
    </p>
    <Code lang="json" code={`{
  "mcpServers": {
    "vaea-flash": {
      "command": "npx",
      "args": ["-y", "@vaea/mcp-server"],
      "env": { "VAEA_API_URL": "https://api.vaea.fi" }
    }
  }
}`} />

    <h2 id="cursor" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Cursor / Windsurf</h2>
    <Code lang="json" code={`{
  "mcpServers": {
    "vaea-flash": {
      "command": "npx",
      "args": ["-y", "@vaea/mcp-server"]
    }
  }
}`} />

    <h2 id="tools" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>MCP Tools</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The MCP server exposes <strong>8 tools</strong> — the 5 core tools shared with all plugins, plus 3 bonus tools:
    </p>
    <DocTable headers={['Tool', 'Type', 'Description']} rows={[
      [<strong>vaea_check_capacity</strong>, <Tag>Core</Tag>, 'Available liquidity per token'],
      [<strong>vaea_get_quote</strong>, <Tag>Core</Tag>, 'Fee breakdown for a borrow'],
      [<strong>vaea_find_best_route</strong>, <Tag>Core</Tag>, 'Best protocol + comparison'],
      [<strong>vaea_check_profitability</strong>, <Tag>Core</Tag>, 'Profit/loss after all costs'],
      [<strong>vaea_build_flash_loan</strong>, <Tag>Core</Tag>, 'Build unsigned TX'],
      ['vaea_get_protocol_status', <Tag color="purple">MCP only</Tag>, 'Health of each lending protocol'],
      ['vaea_get_liquidity_matrix', <Tag color="purple">MCP only</Tag>, 'Token × Protocol capacity grid'],
      ['vaea_build_sandwich', <Tag color="purple">MCP only</Tag>, 'Build multi-token flash loan TX'],
    ]} />

    <h2 id="resources" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>MCP Resources (6)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Live data exposed as MCP resources for context injection:
    </p>
    <DocTable headers={['URI', 'Description']} rows={[
      ['vaea://liquidity', 'Real-time token liquidity across all protocols'],
      ['vaea://fees', 'Current fee configuration and per-protocol rates'],
      ['vaea://protocols', 'Lending protocol list, status, and health'],
      ['vaea://matrix', 'Full liquidity matrix (token × protocol)'],
      ['vaea://stats', 'API usage stats and uptime'],
      ['vaea://discovery', 'Token discovery summary'],
    ]} />

    <h2 id="prompts" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>MCP Prompts (3)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Pre-built strategy prompts for common use cases:
    </p>
    <DocTable headers={['Prompt', 'What It Does']} rows={[
      [<strong>flash_arbitrage</strong>, 'Guides the agent through a full arbitrage flow: discover → route → build'],
      [<strong>flash_liquidation</strong>, 'Walks through borrowing to liquidate an undercollateralized position'],
      [<strong>flash_collateral_swap</strong>, 'Steps the agent through a collateral swap without closing the position'],
    ]} />

    <h2 id="rust" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Rust Server</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      For lower memory and faster startup, use the native Rust binary (~4 MB, starts in milliseconds):
    </p>
    <Code lang="bash" code={`cd mcp/rust && cargo build --release
# Binary: target/release/vaea-mcp`} />
    <Code lang="json" code={`{
  "mcpServers": {
    "vaea-flash": {
      "command": "/path/to/vaea-mcp",
      "env": { "VAEA_API_URL": "https://api.vaea.fi" }
    }
  }
}`} />
  </>);
}
