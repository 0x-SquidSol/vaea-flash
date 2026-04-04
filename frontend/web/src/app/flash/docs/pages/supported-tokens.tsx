import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function SupportedTokens() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Supported Tokens</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>VAEA Flash supports <Tag>60+ direct</Tag> tokens from <strong>Marginfi, Kamino, and Jupiter Lend</strong>. The <strong>Smart Router</strong> automatically picks the cheapest direct lending source.</p>

    {/* ═══ Section 1: How the Smart Router works ═══ */}
    <h2 id="direct" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Direct Route Tokens</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>All tokens are borrowed directly from lending protocols. No swap needed. The Smart Router compares fees, liquidity, and CU cost across protocols to pick the best source.</p>

    <Callout type="info">The Smart Router evaluates all available lending protocols at runtime and selects the cheapest source — or splits liquidity across protocols for large amounts.</Callout>

    {/* ═══ Section 2: Per-protocol breakdown ═══ */}
    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 28 }}>Protocol Coverage</h3>
    <DocTable headers={['Protocol', 'Flash Fee', 'Key Tokens']} rows={[
      [<strong>Marginfi</strong>, '0 bps', 'SOL, USDC, USDT, JitoSOL, mSOL, bSOL, JupSOL, JUP'],
      [<strong>Kamino</strong>, '~0.1 bps', 'SOL, USDC, USDT, JitoSOL, mSOL, bSOL, JupSOL, JLP, cbBTC, JUP'],
      [<strong>Jupiter Lend</strong>, '0 bps', 'SOL, USDC, USDT, JupSOL, cbBTC, JLP, JUP, mSOL'],
    ]} />

    {/* ═══ Section 3: All supported tokens ═══ */}
    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 28 }}>All Supported Tokens</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>These 60+ tokens are natively borrowable from lending protocols.</p>
    <DocTable headers={['Token', 'Name', 'Available On']} rows={[
      [<strong>SOL</strong>,      'Solana',               'Marginfi + Kamino + Jupiter Lend'],
      [<strong>USDC</strong>,     'USD Coin',             'Marginfi + Kamino + Jupiter Lend'],
      [<strong>USDT</strong>,     'Tether USD',           'Marginfi + Kamino + Jupiter Lend'],
      [<strong>JitoSOL</strong>,  'Jito Staked SOL',      'Marginfi + Kamino + Jupiter Lend'],
      [<strong>JupSOL</strong>,   'Jupiter Staked SOL',   'Marginfi + Jupiter Lend'],
      [<strong>JUP</strong>,      'Jupiter',              'Marginfi + Kamino + Jupiter Lend'],
      [<strong>JLP</strong>,      'Jupiter Perps LP',     'Kamino + Jupiter Lend'],
      [<strong>cbBTC</strong>,    'Coinbase Wrapped BTC', 'Kamino + Jupiter Lend'],
      [<strong>mSOL</strong>,     'Marinade Staked SOL',  'Marginfi + Kamino + Jupiter Lend'],
      [<strong>bSOL</strong>,     'BlazeStake Staked SOL','Marginfi + Kamino'],
    ]} />

    <Callout type="info">Use the <code>/v1/matrix</code> API endpoint to see the <strong>full real-time token × protocol matrix</strong> with liquidity per source. Use <code>/v1/capacity</code> to see real-time availability and pricing.</Callout>
  </>);
}
