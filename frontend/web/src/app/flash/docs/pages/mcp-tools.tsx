import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable } from '../components/DocTable';

export default function McpTools() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>MCP Tools (8)</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Complete reference for all 8 tools exposed by the VAEA MCP server. 6 are read-only (Eyes), 2 build transactions (Hands).
    </p>

    {[
      { id: 'capacity', name: 'vaea_get_capacity', cat: '👁️ Eyes', desc: 'Get available flash loan liquidity across all protocols.',
        params: [['token', 'string (optional)', 'Filter by symbol. Omit for all tokens.']],
        returns: 'Available amount, USD value, fee schedule, source protocol, and status per token.',
        example: '{"token": "SOL"} → 245,000 SOL available, $36.7M USD, 2.1 bps total' },
      { id: 'quote', name: 'vaea_get_quote', cat: '👁️ Eyes', desc: 'Get a fee quote for a specific borrow.',
        params: [['token', 'string', 'Token symbol (SOL, USDC, mSOL...)'], ['amount', 'number', 'Amount to borrow']],
        returns: 'Protocol fee, VAEA fee, total cost in bps, route type.',
        example: '{"token": "SOL", "amount": 1000} → 2.1 bps total, Marginfi, direct route' },
      { id: 'route', name: 'vaea_find_best_route', cat: '👁️ Eyes', desc: 'Find the optimal protocol and route for a flash loan.',
        params: [['token', 'string', 'Token symbol'], ['amount', 'number', 'Amount to borrow']],
        returns: 'Best protocol, confidence score, fee breakdown, alternatives evaluated.',
        example: '{"token": "SOL", "amount": 1000} → Marginfi (0.95 confidence), 5 routes evaluated' },
      { id: 'profitability', name: 'vaea_check_profitability', cat: '👁️ Eyes', desc: 'Check if a flash loan strategy is profitable after all costs.',
        params: [['token', 'string', 'Token symbol'], ['amount', 'number', 'Amount'], ['expected_revenue', 'number', 'Expected profit'], ['gas_estimate', 'number (opt)', 'Gas in SOL']],
        returns: 'Net profit, recommendation (send/wait/abort), cost breakdown.',
        example: '{"token": "SOL", "amount": 1000, "expected_revenue": 0.5} → net: 0.29 SOL, send' },
      { id: 'status', name: 'vaea_get_protocol_status', cat: '👁️ Eyes', desc: 'Check health of lending protocols.',
        params: [],
        returns: 'Status (active/paused/degraded), token count per protocol.',
        example: '→ Marginfi: active (143 banks), Kamino: active (51 reserves), JupLend: active (39)' },
      { id: 'matrix', name: 'vaea_get_liquidity_matrix', cat: '👁️ Eyes', desc: 'Full liquidity breakdown per token per protocol.',
        params: [['token', 'string (optional)', 'Filter by symbol']],
        returns: 'Amount available per protocol for each token.',
        example: '{"token": "SOL"} → Marginfi: 120K, Kamino: 85K, JupLend: 40K' },
      { id: 'build', name: 'vaea_build_flash_loan', cat: '🤲 Hands', desc: 'Build an unsigned flash loan transaction.',
        params: [['token', 'string', 'Token symbol'], ['amount', 'number', 'Amount'], ['user_pubkey', 'string', 'Wallet address']],
        returns: 'Serialized transaction (base64), protocol used, fee, _agent_hint for logic insertion.',
        example: '{"token": "SOL", "amount": 1000, "user_pubkey": "..."} → base64 TX' },
      { id: 'sandwich', name: 'vaea_build_sandwich', cat: '🤲 Hands', desc: 'Build a multi-token sandwich transaction.',
        params: [['tokens', 'array', '[{token, amount}]'], ['user_pubkey', 'string', 'Wallet address']],
        returns: 'Serialized nested sandwich TX, with _agent_hint for each layer.',
        example: '{"tokens": [{"token":"SOL","amount":1000},{"token":"USDC","amount":50000}]}' },
    ].map(tool => (
      <div key={tool.id}>
        <h2 id={tool.id} style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
          <code style={{ fontSize: '1.1rem', color: tool.cat.includes('Hands') ? '#823FFF' : 'var(--emerald)' }}>{tool.name}</code>
          <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-3)', marginLeft: 10 }}>{tool.cat}</span>
        </h2>
        <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 12, fontSize: '0.88rem' }}>{tool.desc}</p>
        {tool.params.length > 0 && (
          <DocTable headers={['Parameter', 'Type', 'Description']} rows={tool.params} />
        )}
        <div style={{ marginTop: 12, marginBottom: 8 }}>
          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase' }}>Returns: </span>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>{tool.returns}</span>
        </div>
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', fontSize: '0.78rem', color: 'var(--text-2)', fontFamily: "'JetBrains Mono', monospace", marginBottom: 8 }}>
          {tool.example}
        </div>
      </div>
    ))}

    <Callout type="info">Both the TypeScript and Rust MCP servers expose the exact same 8 tools with identical names, parameters, and response formats.</Callout>
  </>);
}
