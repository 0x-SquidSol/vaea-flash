import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function AiOverview() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For AI Agents
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>AI Agent Plugins</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>
      Give your AI agent access to <strong>aggregated flash loans</strong> on Solana. One line of code, <Tag>65+ tokens</Tag>, automatic routing across Kamino, Marginfi &amp; Jupiter Lend.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      The agent doesn{"'"}t need to understand Solana transactions, PDAs, or lending protocols. It calls discovery tools, evaluates profitability, and builds atomic transactions — the plugin handles everything else.
    </p>

    <CodeTabs
      ts={`// Solana Agent Kit — 1 line integration
import { SolanaAgentKit } from "solana-agent-kit";
import { VaeaFlashPlugin } from "@vaea/solana-agent-kit-plugin";

const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
  .use(VaeaFlashPlugin());

// Agent now has 5 flash loan tools.
// Ask: "Borrow 1000 SOL and arb across Orca and Raydium"`}
      rust={`// GOAT SDK — framework-agnostic
import { getOnChainTools } from "@goat-sdk/adapter-langchain";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});`}
    />

    <Callout type="info">This documentation is for <strong>AI agent developers</strong>. For direct bot code, see the <a href="/flash/docs/introduction" style={{color:'var(--emerald)'}}>SDK docs</a>. For on-chain protocol integration, see <a href="/flash/docs/ctx-introduction" style={{color:'var(--emerald)'}}>CTX</a>.</Callout>

    {/* ── Plugin comparison ── */}
    <h2 id="compare" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Choose Your Plugin</h2>
    <DocTable headers={['', 'Agent Kit v2', 'GOAT SDK', 'MCP Server']} rows={[
      ['Best for', <Tag>Autonomous agents</Tag>, <Tag>Autonomous agents</Tag>, 'Chat assistants'],
      ['Frameworks', 'ElizaOS, LangChain, Vercel AI', 'LangChain, Vercel AI, ElizaOS', 'Claude, Cursor, Windsurf'],
      ['Install', <code>npm i @vaea/solana-agent-kit-plugin</code>, <code>npm i @vaea/goat-plugin</code>, <code>npx @vaea/mcp-server</code>],
      ['Tools', '5 core tools', '5 core tools', '8 tools + 6 resources + 3 prompts'],
      ['Wallet', 'Via Agent Kit wallet', <Tag color="purple">Auto-fill from wallet</Tag>, 'User provides pubkey'],
      ['License', 'MIT', 'MIT', 'MIT'],
    ]} />
    <Callout type="tip">If your agent runs <strong>autonomously</strong> (no human in the loop), use <strong>Agent Kit or GOAT</strong>. If it runs inside a chat interface (Claude Desktop, Cursor), use <a href="/flash/docs/ai-mcp" style={{color:'var(--emerald)'}}>MCP</a>.</Callout>

    {/* ── Agent Kit deep dive ── */}
    <h2 id="agent-kit" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Solana Agent Kit v2 <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#823FFF', background: '#823FFF10', padding: '3px 10px', borderRadius: 'var(--r-full)', marginLeft: 10 }}>Recommended</span></h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The leading AI agent framework on Solana. Used by <strong>ElizaOS</strong> and the <a href="https://solana.com/skills" target="_blank" rel="noopener" style={{color:'#823FFF'}}>Solana Skills registry</a> (where VAEA will be listed).
    </p>
    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 24, marginBottom: 10, color: 'var(--text)' }}>Installation &amp; Setup</h3>
    <Code lang="bash" code={`npm install @vaea/solana-agent-kit-plugin`} />
    <Code lang="typescript" code={`import { SolanaAgentKit } from "solana-agent-kit";
import { VaeaFlashPlugin } from "@vaea/solana-agent-kit-plugin";

const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
  .use(VaeaFlashPlugin());`} />

    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 28, marginBottom: 10, color: 'var(--text)' }}>Plugin Architecture</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.85rem' }}>
      The plugin implements the official Agent Kit v2 <code>Plugin</code> interface. When registered, it injects 5 <code>Action</code> objects into the agent{"'"}s tool registry. Each action has:
    </p>
    <DocTable headers={['Property', 'Purpose']} rows={[
      [<code>name</code>, 'Tool name the LLM calls (e.g. vaea_check_capacity)'],
      [<code>description</code>, 'Natural language explanation for the LLM'],
      [<code>similes</code>, 'Alternative phrasings — "check liquidity", "how much can I borrow"'],
      [<code>examples</code>, 'Few-shot input/output pairs for accurate LLM tool use'],
      [<code>handler</code>, 'Async function that calls the VAEA API and returns structured data'],
    ]} />

    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 28, marginBottom: 10, color: 'var(--text)' }}>Custom API URL</h3>
    <Code lang="typescript" code={`// Point to a different API (devnet, self-hosted)
const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
  .use(VaeaFlashPlugin({ apiUrl: "https://devnet-api.vaea.fi" }));`} />

    {/* ── GOAT deep dive ── */}
    <h2 id="goat" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>GOAT SDK</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Framework-agnostic plugin ecosystem with <strong>200+ plugins</strong>. Your agent can combine VAEA flash loans with any other GOAT plugin (Jupiter swap, Raydium LP, etc.) in the same tool set.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 24, marginBottom: 10, color: 'var(--text)' }}>Installation</h3>
    <Code lang="bash" code={`npm install @vaea/goat-plugin @goat-sdk/core`} />

    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 28, marginBottom: 10, color: 'var(--text)' }}>With LangChain</h3>
    <Code lang="typescript" code={`import { getOnChainTools } from "@goat-sdk/adapter-langchain";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});

// Use tools with LangChain agent
const agent = createToolCallingAgent({ llm, tools, prompt });`} />

    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 28, marginBottom: 10, color: 'var(--text)' }}>With Vercel AI SDK</h3>
    <Code lang="typescript" code={`import { getOnChainTools } from "@goat-sdk/adapter-vercel-ai";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});

// Use with Vercel AI generateText
const result = await generateText({ model, tools, prompt });`} />

    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginTop: 28, marginBottom: 10, color: 'var(--text)' }}>Plugin Architecture</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.85rem' }}>
      The GOAT plugin extends <code>PluginBase</code> and declares <code>supportsChain(&quot;solana&quot;)</code>. Each tool uses <strong>Zod schemas</strong> for input validation — the LLM sees typed, documented parameters.
    </p>
    <DocTable headers={['Feature', 'Detail']} rows={[
      ['Base class', <code>PluginBase</code>],
      ['Chain support', <><code>supportsChain("solana")</code> — <Tag color="purple">Solana only</Tag></>],
      ['Wallet auto-fill', <><Tag>Yes</Tag> — <code>user_pubkey</code> injected from wallet</>],
      ['Input validation', 'Zod schemas (type-safe, documented parameters)'],
      ['Composable', 'Combine with Jupiter swap, Raydium LP, etc.'],
    ]} />

    {/* ── Agent flow ── */}
    <h2 id="flow" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 48, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Agent Flow</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Every plugin follows the same 4-step flow. The agent calls tools in sequence:
    </p>
    <div style={{ background: '#1E1E2E', borderRadius: 14, padding: '20px 24px', marginBottom: 24, fontFamily: "'JetBrains Mono', monospace", fontSize: '0.75rem', lineHeight: 1.8, color: '#CDD6F4' }}>
      <div style={{ color: '#6C7086' }}>{'// Discovery → Planning → Validation → Execution'}</div>
      <div><span style={{ color: '#CBA6F7' }}>1.</span> <span style={{ color: '#A6E3A1' }}>vaea_check_capacity</span>{'("SOL")'}  <span style={{ color: '#6C7086' }}>→ 245,000 SOL available</span></div>
      <div><span style={{ color: '#CBA6F7' }}>2.</span> <span style={{ color: '#A6E3A1' }}>vaea_find_best_route</span>{'("SOL", 1000)'}  <span style={{ color: '#6C7086' }}>→ Marginfi, 2.1 bps</span></div>
      <div><span style={{ color: '#CBA6F7' }}>3.</span> <span style={{ color: '#A6E3A1' }}>vaea_check_profitability</span>{'(...)'}  <span style={{ color: '#6C7086' }}>→ net +0.29 SOL ✅</span></div>
      <div><span style={{ color: '#CBA6F7' }}>4.</span> <span style={{ color: '#A6E3A1' }}>vaea_build_flash_loan</span>{'(...)'}  <span style={{ color: '#6C7086' }}>→ unsigned TX ready</span></div>
    </div>

    {/* ── Security ── */}
    <h2 id="security" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Security Model</h2>
    <DocTable headers={['Guarantee', 'How']} rows={[
      [<strong>No private keys</strong>, 'Plugins never touch keys. They return unsigned transactions.'],
      [<strong>Read-only discovery</strong>, <>4 of 5 tools are read-only <Tag>👁️ Eyes</Tag>. No state mutation.</>],
      [<strong>User signs</strong>, 'Agent builds TX, user reviews & signs via wallet adapter.'],
      [<strong>Atomic execution</strong>, 'If repay fails, entire TX reverts. Zero partial execution.'],
      [<strong>Anti-CPI guard</strong>, 'On-chain program rejects CPI calls — only direct invocation allowed.'],
    ]} />

    {/* ── Packages ── */}
    <h2 id="packages" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Packages</h2>
    <DocTable headers={['Package', 'Framework', 'Install', 'Type']} rows={[
      [<strong>@vaea/solana-agent-kit-plugin</strong>, 'Agent Kit v2', <code>npm i @vaea/solana-agent-kit-plugin</code>, <Tag>Autonomous</Tag>],
      [<strong>@vaea/goat-plugin</strong>, 'GOAT SDK', <code>npm i @vaea/goat-plugin</code>, <Tag>Autonomous</Tag>],
      ['@vaea/mcp-server', 'MCP', <code>npx @vaea/mcp-server</code>, <Tag color="purple">Interactive</Tag>],
    ]} />

    <h2 id="next" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Next Steps</h2>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { title: '🔧 Plugin Tools', href: '/flash/docs/ai-tools', desc: 'Detailed reference for all 5 tools with examples' },
        { title: '⚡ Build Atomic TX', href: '/flash/docs/ai-build-tx', desc: 'How agents build and execute flash loan transactions' },
        { title: '🖥️ MCP Server', href: '/flash/docs/ai-mcp', desc: 'Setup for Claude Desktop, Cursor, Windsurf' },
      ].map(c => (
        <a key={c.title} href={c.href} style={{ padding: '16px 18px', borderRadius: 12, border: '1px solid var(--border)', background: 'white', textDecoration: 'none', color: 'inherit', transition: 'border-color 0.2s' }}>
          <div style={{ fontWeight: 800, fontSize: '0.85rem', marginBottom: 4 }}>{c.title}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{c.desc}</div>
        </a>
      ))}
    </div>
  </>);
}
