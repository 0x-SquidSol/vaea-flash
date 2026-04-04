import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function Introduction() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em', lineHeight: 1.15 }}>VAEA Flash — Flash Loan SDK</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>
      VAEA Flash is a <strong>Smart Router SDK</strong> that aggregates <strong>Marginfi, Kamino and Jupiter Lend</strong> into a single flash loan interface. One line of code, 60+ tokens, automatic protocol selection.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      The SDK builds transactions locally in <Tag color="purple">~91µs</Tag> (Turbo Mode), picks the cheapest protocol, handles retries, and supports Jito bundles. Fee: <Tag>0.02%</Tag> flat on top of protocol fees.
    </p>

    <CodeTabs
      ts={`const sig = await flash.executeLocal({
  token: 'mSOL',
  amount: 5000,
  onFunds: async (ixs) => {
    ixs.push(myArbitrageInstruction);
    return ixs;
  },
});`}
      rust={`let sig = flash.execute(BorrowParams {
    token: "mSOL".into(),
    amount: 5000.0,
    instructions: vec![my_arb_ix],
    ..Default::default()
}).await?;`}
      python={`sig = await flash.execute(
    "mSOL", 5000, wallet,
    user_instructions=[my_arb_ix],
)`}
    />

    <h2 id="why" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Mainnet-Verified Numbers</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Simulated against mainnet RPC (April 2, 2026). Marginfi is protocol-paused — VAEA auto-routes to Kamino/JupLend.
    </p>
    <DocTable
      headers={['Configuration', 'TX Size', 'CU Cost', 'Accounts', 'IX', 'Protocol Fee', 'Status']}
      rows={[
        [<strong>Kamino (solo)</strong>, <Tag>345 B</Tag>, <Tag>75K</Tag>, '12', '3', '0.1 bps', <Tag>✅ Active</Tag>],
        [<strong>Jupiter Lend (solo)</strong>, <Tag>352 B</Tag>, <Tag>126K</Tag>, '16', '3', '0 bps', <Tag>✅ Active</Tag>],
        [<strong>Marginfi (solo)</strong>, '406 B', '—', '13', '5', '0 bps', <Tag color="coral">⏸ Paused</Tag>],
        [<strong>Kamino + JupLend</strong>, <Tag>452 B</Tag>, <Tag>206K</Tag>, '22', '5', '0.1 bps', <Tag>✅ Active</Tag>],
        ['Marginfi + Kamino', '507 B', '—', '20', '7', '0 bps', <Tag color="coral">⏸ Paused</Tag>],
        ['Marginfi + JupLend', '514 B', '—', '24', '7', '0 bps', <Tag color="coral">⏸ Paused</Tag>],
        [<strong>Triple (all 3)</strong>, '614 B', '—', '30', '9', '0.1 bps', <Tag color="coral">⏸ Paused</Tag>],
      ]}
    />
    <Callout type="info">VAEA adds <strong>2 bps flat</strong> on top of each protocol{"'"}s native fee. In exchange: aggregated routing across 3 protocols, automatic fallback when a protocol is paused, and 11 built-in SDK features. CU shown is the total TX cost including the underlying protocol.</Callout>

    <h2 id="features" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>11 SDK Features</h2>
    <DocTable
      headers={['Feature', 'Description']}
      rows={[
        [<strong>Smart Router</strong>, 'Compares all 3 protocols, picks the cheapest path. Splits across sources when needed'],
        [<strong>60+ Tokens</strong>, 'Dynamically discovered from Marginfi + Kamino + Jupiter Lend'],
        [<strong>Turbo Mode</strong>, 'Build instructions locally in ~91µs — zero HTTP, zero API dependency'],
        [<strong>executeSmart()</strong>, 'Auto-routed execution — evaluates all paths, picks cheapest or splits'],
        [<strong>Jito Bundles</strong>, 'Private MEV-protected execution via Block Engine'],
        [<strong>Smart Retry</strong>, 'Automatic retry with escalating priority fees — only retries transient errors'],
        [<strong>Simulation</strong>, 'Dry-run via simulateTransaction — zero cost on failure'],
        [<strong>Multi-Token Flash</strong>, 'Borrow 2-4 different tokens atomically in one TX (nested sandwich)'],
        [<strong>Profitability Check</strong>, 'isProfitable() — factors VAEA fee, gas, Jito tip, priority fee'],
        [<strong>Fee Guard</strong>, 'maxFeeBps — auto-rejects if total cost exceeds your threshold'],
        [<strong>Warm Cache</strong>, 'Pre-warm capacity data at boot — getCapacity() returns instantly'],
      ]}
    />

    <h2 id="packages" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Packages</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>VAEA ships <strong>3 client SDKs</strong> for building and sending flash loan transactions:</p>
    <DocTable
      headers={['Package', 'Registry', 'Install', 'Usage']}
      rows={[
        [<strong>@vaea/flash</strong>, <Tag>npm</Tag>, <code>npm i @vaea/flash</code>, 'TypeScript SDK — bots, frontends, scripts'],
        [<strong>vaea-flash-sdk</strong>, <Tag color="coral">crates.io</Tag>, <code>cargo add vaea-flash-sdk</code>, 'Rust SDK — high-frequency bots'],
        [<strong>vaea-flash</strong>, <Tag color="purple">PyPI</Tag>, <code>pip install vaea-flash</code>, 'Python SDK — scripts, data science'],
      ]}
    />
    <Callout type="tip">If you{"'"} re a <strong>protocol developer</strong> building a Solana program that needs to verify flash loans, see the <a href="/flash/docs/ctx-introduction" style={{color:'var(--emerald)'}}>CTX No-CPI documentation</a> instead.</Callout>

    <h2 id="audiences" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Who Is It For</h2>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { icon: '🤖', title: 'Liquidation Bots', desc: 'Flash loan collateral tokens (JitoSOL, mSOL) to liquidate lending positions without owning the asset. ~100ms with Turbo Mode.' },
        { icon: '📊', title: 'Arbitrage Bots', desc: 'Instant capital on any token pair. Flash, arb, repay — zero upfront capital. Multi-token flash for cross-pair strategies.' },
        { icon: '🏗️', title: 'DeFi Protocols', desc: 'Integrate via SDK or add vaea-flash-ctx to your program for Zero-CPI verification.' },
        { icon: '👨‍💻', title: 'Solo Developers', desc: 'Build with flash loans in minutes. No routing code, no pool management, no RPC lookups.' },
      ].map(a => (
        <div key={a.title} style={{ background: 'white', borderRadius: 16, padding: '16px 18px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '1.3rem', marginBottom: 6 }}>{a.icon}</div>
          <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: 6 }}>{a.title}</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{a.desc}</div>
        </div>
      ))}
    </div>

    <h2 id="status" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Status & Roadmap</h2>
    <Callout type="warn">
      VAEA Flash v2 (Zero-CPI) is deployed on <strong>Solana Devnet</strong>. Mainnet launch expected <strong>April 2026</strong>.
    </Callout>
    <DocTable
      headers={['Component', 'Status']}
      rows={[
        ['Program v2 (Devnet)', <Tag>✅ Live</Tag>],
        ['REST API v2', <Tag>✅ Live</Tag>],
        ['TypeScript SDK (@vaea/flash)', <Tag>✅ Built</Tag>],
        ['Rust SDK (vaea-flash-sdk)', <Tag>✅ Built</Tag>],
        ['Python SDK (vaea-flash)', <Tag>✅ Built</Tag>],
        ['Zero-CPI Crate (vaea-flash-ctx)', <Tag>✅ Ready</Tag>],
        ['npm + crates.io + PyPI publish', <Tag color="orange">After mainnet</Tag>],
        ['Program (Mainnet)', <Tag color="orange">April 2026</Tag>],
      ]}
    />
  </>);
}
