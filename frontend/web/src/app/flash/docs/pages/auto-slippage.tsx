import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function AutoSlippage() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Auto Slippage</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>Dynamic slippage calculation optimized per token category, liquidity depth, and trade size.</p>

    <h2 id="code" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Usage</h2>
    <CodeTabs
      ts={`// Auto — SDK calculates optimal slippage
await flash.executeLocal(params, { slippage: 'auto' });

// Manual override — exact bps value
await flash.executeLocal(params, { slippage: 50 }); // 50 bps

// Modes: 'auto', 'aggressive', 'safe', or exact number
import { calculateSlippageBps } from '@vaea/flash';
const bps = calculateSlippageBps('auto', 'direct', 0.05);
// Returns 10 bps for a direct route with 0.05% price impact`}
      rust={`flash.execute_local(params, ExecuteOptions {
    slippage: Slippage::Auto,
    ..Default::default()
}).await?;

// Or fixed value
flash.execute_local(params, ExecuteOptions {
    slippage: Slippage::Fixed(50),
    ..Default::default()
}).await?;`}
      python={`await flash.execute_local(params, slippage="auto")
await flash.execute_local(params, slippage=50)`}
    />

    <h2 id="by-token" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Slippage by Mode</h2>
    <DocTable headers={['Mode', 'Slippage', 'Best For']} rows={[
      [<Tag>auto</Tag>, '10 bps (0.1%)', 'Recommended for most use cases'],
      [<Tag color="sky">aggressive</Tag>, '5 bps (0.05%)', 'High-frequency bots with tight margins'],
      [<Tag color="orange">safe</Tag>, '50 bps (0.5%)', 'Large amounts or volatile markets'],
    ]} />

    <h2 id="manual" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Calculate Manually</h2>
    <Code code={`import { calculateSlippageBps } from '@vaea/flash';

// Modes: 'auto', 'aggressive', 'safe'
const bps = calculateSlippageBps('auto', 'direct', priceImpact);
// 'aggressive' — minimal slippage (may fail on volatile markets)
// 'safe'       — wide margin (always lands but costs more)
// 'auto'       — balanced, recommended for most use cases`} lang="typescript" />
    <Callout type="info">For direct routes, slippage is minimal because no swap is involved. The SDK uses sensible defaults — <strong>10 bps for auto mode</strong> — which works for the vast majority of flash loan operations.</Callout>
  </>);
}
