import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function Introduction() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em', lineHeight: 1.15 }}>VAEA Flash — Zero-CPI Standard</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.92rem' }}>
      VAEA Flash is the <strong>Zero-CPI flash loan standard for Solana</strong> — the ERC-3156 of Solana, but better. Borrow any SPL token in a <strong>single atomic transaction</strong>, with the lightest footprint possible: <Tag>98 bytes</Tag> of state, <Tag color="purple">5 accounts</Tag> per IX, <Tag color="coral">~25K CU</Tag>.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      One SDK call. Any token. From <Tag>0.02%</Tag> fee (SDK tier). ~<Tag color="purple">100ms</Tag> latency. Zero CPI consumed.
    </p>

    <Code code={`const sig = await flash.executeLocal({
  token: 'mSOL',
  amount: 5000,
  onFunds: async (ixs) => {
    ixs.push(myArbitrageInstruction);
    return ixs;
  },
});`} lang="typescript" />

    <h2 id="why" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Why VAEA Flash</h2>
    <DocTable
      headers={['Metric', 'VAEA Flash', 'Others']}
      rows={[
        ['State size', <Tag>98 B</Tag>, '1,500 — 4,000 B'],
        ['Accounts / IX', <Tag>5</Tag>, '11'],
        ['CU per IX', <Tag>~25K</Tag>, '50K — 80K'],
        ['CPI consumed', <Tag color="coral">0 ✨</Tag>, '1-2 levels'],
        ['Multi-source', <Tag>✅</Tag>, '❌'],
        ['SDK features', <Tag color="purple">11</Tag>, '1'],
        ['Fee', <Tag>2 bps (SDK)</Tag>, '0'],
      ]}
    />

    <h2 id="features" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>11 SDK Features</h2>
    <DocTable
      headers={['Feature', 'Description']}
      rows={[
        [<strong>90+ Direct / 1,300+ Synthetic</strong>, 'Direct from Marginfi + Kamino + Save + Jupiter Lend. Smart Router picks cheapest path. Any SPL token via synthetic routing'],
        [<strong>Zero-CPI</strong>, 'FlashState PDA readable by any program — zero CPI depth consumed (~2K CU)'],
        [<strong>Turbo Mode</strong>, 'Build instructions locally in 0.1ms — zero HTTP, zero API'],
        [<strong>executeSmart()</strong>, 'Smart Router evaluates ALL paths — direct across 4 protocols + synthetic via SOL/USDC/USDT bridge — picks cheapest'],
        [<strong>readFlashState()</strong>, 'Read FlashState PDA on-chain for composability'],
        [<strong>Jito Bundles</strong>, 'Private bundles via Block Engine — invisible to MEV bots'],
        [<strong>Smart Retry</strong>, 'Automatic retry with escalating priority fees — only retries transient errors'],
        [<strong>Simulation</strong>, 'Dry-run against live state — no SOL spent, zero risk'],
        [<strong>Multi-Token Flash</strong>, 'Borrow 2-4 different tokens in a single atomic transaction'],
        [<strong>Fee Guard</strong>, 'Set max fee limit — SDK auto-rejects if cost exceeds threshold'],
        [<strong>Warm Cache</strong>, 'Pre-compute PDAs and ALT at boot for instant calls'],
      ]}
    />

    <h2 id="packages" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Packages</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>VAEA ships <strong>3 client SDKs</strong> (for bots, apps, scripts) + <strong>1 on-chain crate</strong> (for Solana programs that want to verify flash loan context without CPI).</p>
    <DocTable
      headers={['Package', 'Registry', 'Install', 'Usage']}
      rows={[
        [<strong>@vaea/flash</strong>, <Tag>npm</Tag>, <code>npm i @vaea/flash</code>, 'TypeScript SDK — bots, frontends, scripts'],
        [<strong>vaea-flash-sdk</strong>, <Tag color="coral">crates.io</Tag>, <code>cargo add vaea-flash-sdk</code>, 'Rust SDK — high-frequency bots'],
        [<strong>vaea-flash</strong>, <Tag color="purple">PyPI</Tag>, <code>pip install vaea-flash</code>, 'Python SDK — scripts, data science'],
      ]}
    />
    <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', fontWeight: 600, marginTop: 16, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>On-Chain Integration</p>
    <DocTable
      headers={['Crate', 'Registry', 'Install', 'Usage']}
      rows={[
        [<strong>vaea-flash-ctx</strong>, <Tag color="coral">crates.io</Tag>, <code>vaea-flash-ctx = "0.1"</code>, 'Zero-CPI verification — read FlashState PDA from your Solana program, 0 CPI consumed'],
      ]}
    />
    <Callout type="info">The 3 SDKs are <strong>client-side</strong> — they build and send transactions. The <code>vaea-flash-ctx</code> crate is <strong>on-chain</strong> — it lets your Solana program verify a VAEA flash loan is active without a CPI call. Different tools, complementary purposes.</Callout>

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
