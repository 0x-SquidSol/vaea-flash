import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function ExecuteSmart() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>executeSmart()</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>Auto-routed multi-source execution — <strong>splits across protocols</strong> for maximum capacity and reliability.</p>

    <h2 id="what" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>What is executeSmart?</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>When you call <code>execute()</code> or <code>executeLocal()</code>, VAEA picks one protocol. But what if Marginfi has 50K SOL and Kamino has 80K SOL, and you need 100K? <strong>executeSmart()</strong> automatically evaluates capacity across all sources and routes your request optimally.</p>
    <Code code={`// Standard — fails if single source < 100K
await flash.execute({ token: 'SOL', amount: 100_000 }); // ❌ INSUFFICIENT_LIQUIDITY

// Smart — auto-splits across protocols
await flash.executeSmart({ token: 'SOL', amount: 100_000 }); // ✅ splits 50K Marginfi + 50K Kamino`} lang="typescript" />

    <h2 id="how" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>How It Works</h2>
    <Code code={`executeSmart({ token: 'SOL', amount: 100_000 })
  ↓
1. Query /v1/capacity → get available amounts per source
   → Marginfi: 50,000 SOL
   → Kamino:   80,000 SOL
   → Jupiter Lend: 35,000 SOL
  ↓
2. Route optimizer:
   → Need: 100,000 SOL
   → Plan: 50K from Marginfi (cheapest) + 50K from Kamino
  ↓
3. Build nested sandwich:
   begin_flash(SOL, 50K, marginfi)
   begin_flash(SOL, 50K, kamino)
   [your instructions]
   end_flash(SOL, kamino)
   end_flash(SOL, marginfi)
  ↓
4. Single atomic TX — all or nothing`} lang="text" />

    <h2 id="code" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Code Examples</h2>
    <CodeTabs
      ts={`const sig = await flash.executeSmart({
  token: 'SOL',
  amount: 100_000,
  onFunds: async (ixs) => {
    ixs.push(myLargeArbInstruction);
    return ixs;
  },
}, {
  maxSources: 3,              // max protocols to split across
  priorityMicroLamports: 5000,
});

console.log('Executed:', sig);`}
      rust={`let sig = flash.execute_smart(SmartParams {
    token: "SOL".into(),
    amount: 100_000.0,
    instructions: vec![my_large_arb_ix],
    max_sources: Some(3),
    ..Default::default()
}).await?;`}
      python={`sig = await flash.execute_smart(
    token="SOL",
    amount=100_000,
    on_funds=lambda ixs: ixs + [my_large_arb_ix],
    max_sources=3,
)`}
    />

    <h2 id="vs-execute" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>executeSmart() vs execute()</h2>
    <DocTable headers={['', 'execute()', 'executeSmart()']} rows={[
      ['Sources', '1 protocol', <Tag>1-3 protocols</Tag>],
      ['Max capacity', 'Single pool limit', <Tag>Aggregate across all pools</Tag>],
      ['TX size', 'Smaller', 'Larger (nested sandwich)'],
      ['CU cost', '~25K', '~25K per source'],
      ['Use case', 'Standard borrows', 'Large borrows, max capacity'],
    ]} />
    <Callout type="tip">Use <code>executeSmart()</code> when your borrow amount might exceed the capacity of a single lending protocol. For standard amounts, <code>execute()</code> is simpler and uses less CU.</Callout>
  </>);
}
