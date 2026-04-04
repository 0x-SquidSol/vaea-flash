import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function Fees() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Fees</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      VAEA Flash charges a flat <Tag>0.02%</Tag> fee (2 bps) on every flash loan. No tiers, no hidden costs.
    </p>

    <h2 id="how-it-works" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>How It Works</h2>
    <DocTable headers={['', 'Detail']} rows={[
      [<strong>VAEA fee</strong>, <><Tag>2 bps (0.02%)</Tag> — applied to the borrowed amount</>],
      [<strong>Who pays</strong>, 'The user who initiates the flash loan (bot, script, dApp)'],
      [<strong>Minimum fee</strong>, '1 lamport (floor)'],
      [<strong>Protocol fee</strong>, 'Depends on the lending source: Marginfi 0, Kamino ~0.1 bps, Jupiter Lend 0'],
    ]} />

    <Callout type="info">The fee is enforced on-chain in the <code>begin_flash</code> instruction. The user passes the expected fee, and the program verifies it matches <code>amount × fee_bps / 10,000</code>.</Callout>

    <h2 id="example" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Example</h2>
    <Code code={`Borrow: 10,000 SOL from Marginfi
  VAEA fee:        0.02% = 2 SOL
  Protocol fee:    0 (Marginfi charges 0)
  ─────────────────────────────
  Total cost:      2 SOL
  You repay:       10,002 SOL`} lang="text" />

    <h2 id="on-chain" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>On-Chain Logic</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The fee is a single <code>fee_bps</code> value stored in the on-chain Config account. There are no tiers — all flash loans pay the same rate.
    </p>
    <Code code={`// begin_flash.rs — actual on-chain logic
let fee_bps = config.fee_bps;  // 2 bps — same for everyone

let calculated_fee = amount * fee_bps / 10_000;
let min_fee = max(calculated_fee, 1);  // floor: 1 lamport

require!(expected_fee_lamports >= min_fee, FlashError::FeeMismatch);`} lang="rust" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      The <code>source_tier</code> field (0=SDK, 1=UI, 2=Protocol) is passed for analytics tracking only. It does <strong>not</strong> affect the fee.
    </p>

    <h2 id="comparison" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Protocol Comparison</h2>
    <DocTable headers={['Protocol', 'Flash Fee', 'State Size', 'CPI Consumed', 'Multi-Source']} rows={[
      [<strong>VAEA Flash</strong>, <Tag>2 bps</Tag>, '102 B', <Tag>0</Tag>, <Tag>✅</Tag>],
      ['Marginfi', <Tag color="sky">0 bps</Tag>, '~4,000 B', '1-2', '❌'],
      ['Kamino', <Tag color="sky">~0.1 bps</Tag>, '~2,000 B', '1', '❌'],
      ['Jupiter Lend', <Tag color="sky">0 bps</Tag>, '~200 B', '1', '❌'],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      VAEA charges 2 bps on top of the underlying protocol fee. In exchange: aggregated routing across 3 protocols, automatic fallback when a protocol is paused, and 11 SDK features including Jito bundles, smart retry, and Zero-CPI verification.
    </p>

    <h2 id="fee-guard" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Fee Guard</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Use <code>maxFeeBps</code> in the SDK to automatically reject a flash loan if the total fee exceeds your threshold. See the <a href="/flash/docs/fee-guard" style={{ color: 'var(--emerald)' }}>Fee Guard documentation</a>.
    </p>
  </>);
}
