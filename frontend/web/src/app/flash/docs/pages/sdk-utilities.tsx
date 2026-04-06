import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function SdkUtilities() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>SDK Utilities</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>Helper methods available on the <code>VaeaFlash</code> client for monitoring and debugging.</p>

    <h2 id="token-capacity" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>getTokenCapacity()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Get capacity for a <strong>single token</strong> without loading the full registry. Throws <code>TOKEN_NOT_SUPPORTED</code> if not found.</p>
    <CodeTabs
      ts={`const msol = await flash.getTokenCapacity('mSOL');
console.log(msol.max_amount);      // 12000
console.log(msol.route_type);      // 'direct'
console.log(msol.source_protocol); // 'Marginfi'
console.log(msol.status);          // 'available' | 'degraded' | 'offline'

// Also works with mint address:
const sol = await flash.getTokenCapacity('So11111111111111111111111111111111111111112');`}
      rust={`let msol = flash.get_token_capacity("mSOL").await?;
println!("Available: {} mSOL", msol.max_amount);`}
    />
    <DocTable headers={['Field', 'Type', 'Description']} rows={[
      [<code>symbol</code>, <code>string</code>, 'Token symbol (e.g. "mSOL")'],
      [<code>mint</code>, <code>string</code>, 'Token mint address'],
      [<code>decimals</code>, <code>number</code>, 'Token decimals'],
      [<code>max_amount</code>, <code>number</code>, 'Maximum borrowable amount (in token units)'],
      [<code>route_type</code>, <code>direct</code>, 'All tokens are borrowed directly from lending protocols'],
      [<code>source_protocol</code>, <code>string</code>, 'Lending protocol providing the liquidity'],
      [<code>status</code>, <><code>available</code> | <code>degraded</code> | <code>offline</code></>, 'Current availability status'],
    ]} />

    <h2 id="health" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>getHealth()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Check the health of all VAEA Flash infrastructure components. Useful for monitoring dashboards and alerting.</p>
    <CodeTabs
      ts={`const health = await flash.getHealth();

console.log(health.status);                    // 'ok'
console.log(health.components.redis.status);   // 'ok'
console.log(health.components.scanner.status); // 'ok'
console.log(health.components.scanner.cache_age_ms); // 1200
console.log(health.components.program.program_id);   // 'HoYiwk...'

// Source availability:
for (const [name, src] of Object.entries(health.sources)) {
  console.log(\`\${name}: \${src.status} — \${src.available_sol ?? 0} SOL\`);
}`}
      rust={`let health = flash.get_health().await?;
println!("Status: {}", health.status);`}
    />
    <DocTable headers={['Component', 'Fields', 'Description']} rows={[
      [<code>components.redis</code>, <code>status</code>, 'Cache layer health'],
      [<code>components.scanner</code>, <><code>status</code>, <code>cache_age_ms</code></>, 'Liquidity scanner freshness'],
      [<code>components.program</code>, <code>program_id</code>, 'On-chain program ID'],
      [<code>sources</code>, <><code>status</code>, <code>available_sol</code></>, 'Per-protocol availability'],
    ]} />
    <Callout type="tip">Use <code>getHealth()</code> in your monitoring system to detect degraded sources. If a source goes <code>offline</code>, the SDK automatically falls back to the next available protocol.</Callout>

    <h2 id="matrix" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>getLiquidityMatrix()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Get the full <strong>per-protocol per-token</strong> liquidity breakdown. Shows exactly how much of each token is available on each lending protocol.</p>
    <CodeTabs
      ts={`const matrix = await flash.getLiquidityMatrix();
console.log(matrix.total_tokens);  // 123
for (const t of matrix.tokens) {
  console.log(t.symbol, t.liquidity); // { marginfi: 50000, kamino: 30000 }
}`}
      rust={`let matrix = flash.get_matrix().await?;
println!("Tokens: {}", matrix.total_tokens);`}
    />

    <h2 id="route" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>getRoute()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Resolve the <strong>optimal route</strong> for any token. Returns all evaluated candidates and the chosen strategy with reasoning.</p>
    <CodeTabs
      ts={`const route = await flash.getRoute('SOL', 50000);
console.log(route.strategy);   // 'direct'
console.log(route.reasoning);  // 'Direct from marginfi — cheapest source'
console.log(route.candidates); // All evaluated options with feasibility`}
      rust={`let route = flash.get_route("SOL", 50000.0, 0).await?;
println!("Strategy: {}", route.strategy);`}
    />

    <h2 id="discovery" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>getDiscovery()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Get the <strong>token discovery summary</strong> — how many tokens were found on each protocol during the scanner{"'"}s boot-time analysis.</p>
    <CodeTabs
      ts={`const disc = await flash.getDiscovery();
console.log(disc.total_tokens); // 123`}
      rust={`let disc = flash.get_discovery().await?;
println!("Found: {} tokens", disc.total_tokens);`}
    />

    <h2 id="aggregated" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>getAggregatedCapacity()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Like <code>getCapacity()</code> but with <strong>per-source breakdown</strong> — shows how much each lending protocol can provide per token.</p>
    <CodeTabs
      ts={`const agg = await flash.getAggregatedCapacity();
for (const t of agg.tokens) {
  console.log(t.symbol, t.total_available);
  for (const src of t.sources) {
    console.log(\`  \${src.protocol}: \${src.available}\`);
  }
}`}
      rust={`let agg = flash.get_aggregated_capacity().await?;
for t in agg.tokens {
    println!("{}: {} total", t.symbol, t.total_available);
}`}
    />
  </>);
}
