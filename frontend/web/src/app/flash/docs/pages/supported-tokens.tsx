import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function SupportedTokens() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Supported Tokens</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>VAEA Flash supports <Tag>90+ direct</Tag> tokens and <Tag>1,300+</Tag> via synthetic routing. Direct tokens are borrowed from <strong>Marginfi, Kamino, Save, and Jupiter Lend</strong> (0.02% SDK fee). Any other SPL token is routed via Jupiter swap (~0.04–0.14%). The <strong>Smart Router</strong> automatically picks the cheapest path.</p>

    {/* ═══ Section 1: How the Smart Router works ═══ */}
    <h2 id="direct" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Direct Route (90+ Tokens)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Borrowed directly from one or more lending protocols with a flat <strong>0.02%</strong> VAEA fee (SDK tier). No swap needed. The Smart Router discovers all available tokens dynamically via <code>getProgramAccounts</code> on each protocol, then selects the cheapest source by total cost (protocol fee + VAEA fee).</p>

    <Callout type="info">The numbers below are the <strong>unique token count per protocol</strong>, discovered dynamically at boot. Tokens shared by multiple protocols (like SOL or USDC) allow the Smart Router to pick the cheapest or split liquidity across protocols.</Callout>

    {/* ═══ Section 2: Per-protocol breakdown ═══ */}
    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 28 }}>Protocol Coverage</h3>
    <DocTable headers={['Protocol', 'Banks / Reserves', 'Flash Fee', 'Key Tokens']} rows={[
      [<strong>Marginfi</strong>, <Tag>~38</Tag>, '0 bps', 'SOL, USDC, USDT, JitoSOL, mSOL, bSOL, JupSOL, JUP, BONK, WIF, JTO, PYTH, RAY, HNT, RNDR, W, ORCA, wETH, KMNO, PYUSD, USDS…'],
      [<strong>Kamino</strong>, <Tag>~26</Tag>, '~5 bps', 'SOL, USDC, USDT, JitoSOL, mSOL, bSOL, JupSOL, JLP, cbBTC, JUP, wETH, JITO, tBTC…'],
      [<strong>Save</strong>, <Tag>~10</Tag>, '~5 bps', 'SOL, USDC, USDT, mSOL, JitoSOL, RAY, ORCA…'],
      [<strong>Jupiter Lend</strong>, <Tag>~10</Tag>, '0 bps', 'SOL, USDC, USDT, JitoSOL, JupSOL, cbBTC, JLP, JUP, PYUSD…'],
    ]} />

    {/* ═══ Section 3: Multi-source tokens ═══ */}
    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 28 }}>Multi-Source Tokens (Available on 2+ Protocols)</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>When a token exists on multiple protocols, the Smart Router compares fees, liquidity, and CU cost to pick the best source — or splits across them for large amounts.</p>
    <DocTable headers={['Token', 'Available On', 'Smart Router Picks']} rows={[
      [<strong>SOL</strong>,     'Marginfi + Kamino + Save + Jupiter Lend', <Tag>4 sources — auto-split</Tag>],
      [<strong>USDC</strong>,    'Marginfi + Kamino + Save + Jupiter Lend', <Tag>4 sources — auto-split</Tag>],
      [<strong>USDT</strong>,    'Marginfi + Kamino + Save + Jupiter Lend', <Tag>4 sources</Tag>],
      [<strong>JitoSOL</strong>, 'Marginfi + Kamino + Save + Jupiter Lend', <Tag>4 sources</Tag>],
      [<strong>mSOL</strong>,    'Marginfi + Kamino + Save',                <Tag>3 sources</Tag>],
      [<strong>bSOL</strong>,    'Marginfi + Kamino',                       '2 sources'],
      [<strong>JupSOL</strong>,  'Marginfi + Jupiter Lend',                 '2 sources'],
      [<strong>JUP</strong>,     'Marginfi + Kamino + Jupiter Lend',        <Tag>3 sources</Tag>],
      [<strong>JLP</strong>,     'Kamino + Jupiter Lend',                   '2 sources'],
      [<strong>cbBTC</strong>,   'Kamino + Jupiter Lend',                   '2 sources'],
      [<strong>wETH</strong>,    'Marginfi + Kamino',                       '2 sources'],
      [<strong>JITO</strong>,    'Marginfi + Kamino',                       '2 sources'],
      [<strong>RAY</strong>,     'Marginfi + Save',                         '2 sources'],
      [<strong>ORCA</strong>,    'Marginfi + Save',                         '2 sources'],
      [<strong>PYUSD</strong>,   'Marginfi + Jupiter Lend',                 '2 sources'],
    ]} />

    {/* ═══ Section 4: Single-source tokens ═══ */}
    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 28 }}>Single-Source Tokens (Examples)</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Many tokens are available on only one protocol — still direct route, still 0.02% VAEA fee.</p>
    <DocTable headers={['Token', 'Protocol', 'SDK Fee']} rows={[
      [<strong>BONK</strong>,    'Marginfi', <Tag>0.02%</Tag>],
      [<strong>WIF</strong>,     'Marginfi', <Tag>0.02%</Tag>],
      [<strong>PYTH</strong>,    'Marginfi', <Tag>0.02%</Tag>],
      [<strong>HNT</strong>,     'Marginfi', <Tag>0.02%</Tag>],
      [<strong>RNDR</strong>,    'Marginfi', <Tag>0.02%</Tag>],
      [<strong>KMNO</strong>,    'Marginfi', <Tag>0.02%</Tag>],
      [<strong>W</strong>,       'Marginfi', <Tag>0.02%</Tag>],
      [<strong>USDS</strong>,    'Marginfi', <Tag>0.02%</Tag>],
      [<strong>tBTC</strong>,    'Kamino',   <Tag>0.02%</Tag>],
      [<strong>TRUMP</strong>,   <em>Synthetic only</em>, <Tag color="orange">~0.09%</Tag>],
      [<strong>PENGU</strong>,   <em>Synthetic only</em>, <Tag color="orange">~0.09%</Tag>],
    ]} />
    <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginTop: 8, fontStyle: 'italic' }}>This is not an exhaustive list. The Smart Router discovers all tokens dynamically — any token with a lending pool on any of the 4 protocols is automatically available as a direct route.</p>

    <Callout type="info">Use the <code>/v1/matrix</code> API endpoint to see the <strong>full real-time token × protocol matrix</strong> with liquidity per source. Use <code>/v1/discovery</code> to see all dynamically discovered tokens.</Callout>

    {/* ═══ Section 5: Synthetic ═══ */}
    <h2 id="synthetic" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Synthetic Route (1,300+ Tokens)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>Any SPL token with Jupiter liquidity. The Smart Router borrows the cheapest bridge token (SOL, USDC, or USDT) from the cheapest lending protocol, swaps to your target via Jupiter, you use it, then swaps back to repay. Total fee = VAEA (0.02%) + swap cost.</p>

    <h3 id="lst" style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 24 }}>LSTs via Sanctum (~0.05%)</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 12, fontSize: '0.88rem' }}>Liquid Staking Tokens that aren't on any lending protocol are routed via Sanctum's infinite pool — very low slippage:</p>
    <DocTable headers={['Token', 'Swap Provider', 'Swap Cost', 'Total Fee']} rows={[
      [<strong>laineSOL</strong>, 'Sanctum', '~0.03%', <Tag color="sky">~0.05%</Tag>],
      [<strong>INF</strong>,      'Sanctum', '~0.03%', <Tag color="sky">~0.05%</Tag>],
      [<strong>hSOL</strong>,     'Sanctum', '~0.03%', <Tag color="sky">~0.05%</Tag>],
      [<strong>compassSOL</strong>, 'Sanctum', '~0.03%', <Tag color="sky">~0.05%</Tag>],
    ]} />
    <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginTop: 4, fontStyle: 'italic' }}>Note: mSOL, bSOL, JitoSOL, JupSOL are now <strong>direct route</strong> tokens (on Marginfi/Kamino) — no swap needed.</p>

    <h3 id="majors" style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 24 }}>Majors via Jupiter (~0.08–0.10%)</h3>
    <DocTable headers={['Token', 'Swap Provider', 'Total Fee']} rows={[
      [<strong>TRUMP</strong>,   'Jupiter', <Tag color="orange">~0.09%</Tag>],
      [<strong>PENGU</strong>,   'Jupiter', <Tag color="orange">~0.09%</Tag>],
      [<strong>VIRTUAL</strong>, 'Jupiter', <Tag color="orange">~0.10%</Tag>],
      [<strong>AI16Z</strong>,   'Jupiter', <Tag color="orange">~0.10%</Tag>],
    ]} />

    <h3 id="midcaps" style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 24 }}>Mid-caps via Jupiter (~0.10–0.16%)</h3>
    <DocTable headers={['Token', 'Swap Provider', 'Total Fee']} rows={[
      [<strong>FARTCOIN</strong>, 'Jupiter', <Tag color="coral">~0.12%</Tag>],
      [<strong>POPCAT</strong>,   'Jupiter', <Tag color="coral">~0.11%</Tag>],
      [<strong>MEW</strong>,      'Jupiter', <Tag color="coral">~0.13%</Tag>],
      [<strong>GRASS</strong>,    'Jupiter', <Tag color="coral">~0.12%</Tag>],
      [<strong>RENDER</strong>,   'Jupiter', <Tag color="coral">~0.13%</Tag>],
    ]} />

    <h3 id="stables" style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: 8, marginTop: 24 }}>Stablecoins via Jupiter (~0.04–0.08%)</h3>
    <DocTable headers={['Token', 'Total Fee']} rows={[
      [<strong>EURC</strong>,  <Tag color="sky">~0.06%</Tag>],
      [<strong>USD1</strong>,  <Tag color="sky">~0.06%</Tag>],
      [<strong>USDG</strong>,  <Tag color="sky">~0.06%</Tag>],
    ]} />
    <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', marginTop: 4, fontStyle: 'italic' }}>Note: USDC, USDT, PYUSD, USDS are <strong>direct route</strong> (on lending protocols) — 0.02% flat.</p>

    <Callout type="info">These are sample synthetic tokens. <strong>Any SPL token</strong> with Jupiter liquidity can be flash-loaned via synthetic routing. Just pass any mint to the SDK — the Smart Router handles bridge selection, protocol selection, and swap routing automatically.</Callout>
  </>);
}
