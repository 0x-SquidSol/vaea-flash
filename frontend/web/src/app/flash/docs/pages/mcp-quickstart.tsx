import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';

export default function McpQuickstart() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Quick Start</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Get VAEA Flash running in Claude Desktop or Cursor in under 2 minutes.
    </p>

    <h2 id="claude" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Claude Desktop</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Add to your <code>claude_desktop_config.json</code>:
    </p>
    <Code lang="json" code={`{
  "mcpServers": {
    "vaea-flash": {
      "command": "npx",
      "args": ["-y", "@vaea/mcp-server"],
      "env": {
        "VAEA_API_URL": "https://api.vaea.fi"
      }
    }
  }
}`} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem', marginTop: 16 }}>
      Restart Claude Desktop. You{"'"}ll see the VAEA tools in the 🔨 menu. Try: <em>{'"'}What SOL liquidity is available for a flash loan?{'"'}</em>
    </p>

    <h2 id="cursor" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Cursor</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Add to <code>.cursor/mcp.json</code> in your project:
    </p>
    <Code lang="json" code={`{
  "mcpServers": {
    "vaea-flash": {
      "command": "npx",
      "args": ["-y", "@vaea/mcp-server"]
    }
  }
}`} />

    <h2 id="first-call" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>First Tool Call</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Once connected, ask your AI agent:
    </p>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
      {[
        '"What flash loan liquidity is available on Solana right now?"',
        '"Find the cheapest route to borrow 1000 SOL"',
        '"Is a 1000 SOL flash loan profitable if I expect 0.5 SOL revenue?"',
        '"Build me a flash loan transaction for 500 USDC"',
      ].map((q, i) => (
        <div key={i} style={{ padding: '12px 16px', borderRadius: 12, background: '#823FFF06', border: '1px solid #823FFF15', fontSize: '0.85rem', color: 'var(--text)', fontStyle: 'italic' }}>
          💬 {q}
        </div>
      ))}
    </div>

    <Callout type="tip">The agent will automatically choose the right MCP tool based on your question. You don{"'"}t need to know the tool names — just describe what you want in natural language.</Callout>

    <h2 id="rust" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Rust Server</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      For lower memory and faster startup, use the native Rust binary:
    </p>
    <Code lang="json" code={`{
  "mcpServers": {
    "vaea-flash": {
      "command": "/path/to/vaea-mcp",
      "env": {
        "VAEA_API_URL": "https://api.vaea.fi"
      }
    }
  }
}`} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginTop: 12, fontSize: '0.88rem' }}>
      Build with <code>cargo build --release</code> in the <code>mcp/rust/</code> directory. The binary is ~4MB and starts in milliseconds.
    </p>
  </>);
}
