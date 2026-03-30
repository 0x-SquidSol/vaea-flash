import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function Fees() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Fees & Pricing</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>3 transparent tiers — from <Tag>0.02%</Tag> SDK to <Tag color="orange">0.05%</Tag> Protocol. No hidden costs.</p>

    <h2 id="tiers" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Fee Tiers</h2>
    <DocTable headers={['Tier', 'source_tier', 'Fee', 'Use Case']} rows={[
      [<strong>SDK</strong>, <code>0</code>, <Tag>2 bps (0.02%)</Tag>, 'Bots, scripts, CLI tools'],
      [<strong>UI</strong>, <code>1</code>, <Tag color="purple">3 bps (0.03%)</Tag>, 'Frontend dApps, dashboards'],
      [<strong>Protocol</strong>, <code>2</code>, <Tag color="orange">5 bps (0.05%)</Tag>, 'On-chain CPI via Zero-CPI crate'],
    ]} />

    <Callout type="info">The <code>source_tier</code> byte is passed in the <code>begin_flash</code> instruction. The on-chain program selects the correct fee from Config automatically.</Callout>

    <h2 id="on-chain" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>On-Chain Fee Logic</h2>
    <Code code={`// On-chain: fee routing per tier
let fee_bps = match source_tier {
    0 => config.fee_bps,       // SDK: 2 bps
    1 => config.ui_fee_bps,    // UI:  3 bps
    2 => config.cpi_fee_bps,   // CPI: 5 bps
    _ => return Err(FlashError::InvalidTier),
};
let min_fee = max(amount * fee_bps / 10_000, 1);`} lang="rust" />

    <h2 id="calculator" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Fee Calculator</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Total cost = VAEA fee + swap cost (synthetic routes only). Use <code>maxFeeBps</code> in SDK to auto-reject if fee exceeds your threshold.</p>

    <h2 id="direct-example" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Direct Route Example</h2>
    <Code code={`Borrow: 10,000 SOL (direct from Marginfi)
  VAEA fee (SDK):  0.02% = 2 SOL
  Swap cost:       0 SOL (no swap needed)
  ─────────────────────────────
  Total cost:      2 SOL (0.02%)
  You repay:       10,002 SOL`} lang="text" />

    <h2 id="synthetic-example" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Synthetic Route Example</h2>
    <Code code={`Borrow: 10,000 mSOL (synthetic via Sanctum)
  VAEA fee (SDK):    0.02% ≈ 2 SOL equivalent
  Swap SOL→mSOL:     ~0.03% ≈ 3 SOL
  Swap mSOL→SOL:     ~0.03% ≈ 3 SOL
  ─────────────────────────────
  Total cost:        ~8 SOL (~0.08%)`} lang="text" />

    <h2 id="comparison" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Protocol Comparison</h2>
    <DocTable headers={['Protocol', 'Fee', 'State Size', 'CPI Consumed', 'Multi-Source']} rows={[
      [<strong>VAEA Flash</strong>, <Tag>2 bps</Tag>, '98 B', <Tag>0</Tag>, <Tag>✅</Tag>],
      ['Marginfi', <Tag color="sky">0 bps</Tag>, '~4,000 B', '1-2', '❌'],
      ['Kamino', <Tag color="orange">~5 bps</Tag>, '~2,000 B', '1', '❌'],
      ['Jupiter Lend', <Tag color="sky">0 bps</Tag>, '~200 B', '1', '❌'],
    ]} />
    <Callout type="tip">Competitors charge 0 fee but consume 1-2 CPI levels and require 11 accounts. VAEA charges 2 bps but gives you <strong>zero CPI overhead</strong>, <strong>5 accounts</strong>, and <strong>multi-source aggregation</strong>.</Callout>
  </>);
}
