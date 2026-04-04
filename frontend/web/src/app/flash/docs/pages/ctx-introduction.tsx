import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function CtxIntroduction() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: 'var(--vaea-accent-light)', color: 'var(--emerald)', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For Protocol Developers
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>What is CTX No-CPI?</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      <code>vaea-flash-ctx</code> is an on-chain crate that lets any Solana program <strong>verify it{"'"}s executing inside a flash loan</strong> — without consuming any CPI depth. One function call. Zero cross-program invocation.
    </p>

    <Callout type="info">This documentation is for <strong>Solana program developers</strong> building protocols in Rust (Anchor or native). If you{"'"}re building a bot, liquidator, or script that needs to <em>borrow</em> capital, see the <a href="/flash/docs/introduction" style={{color:'var(--emerald)'}}>SDK documentation</a> instead.</Callout>

    <Callout type="tip"><strong>Free to integrate.</strong> Integrating <code>vaea-flash-ctx</code> costs your protocol nothing. The 2 bps VAEA fee is paid by the end user who initiates the flash loan — not by the protocol that calls <code>verify()</code>.</Callout>

    <h2 id="why" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Why CTX Exists</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Many protocols need to know if their instruction is executing inside a flash loan. A lending protocol might want to restrict certain actions during flash loans. A vault protocol might need to confirm that borrowed funds will be repaid atomically.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The naive approach — calling the flash loan program via CPI to ask "is there an active loan?" — <strong>consumes one CPI level</strong>. On Solana, the limit is 4 levels. In complex call chains (Protocol → Jupiter → AMM → Token Program), one lost level can make the transaction impossible.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      CTX solves this by reading a 102-byte PDA instead. Account read. Not a CPI. Zero depth consumed.
    </p>

    <h2 id="how" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>How It Works</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      When a user borrows via VAEA{"'"}s <code>begin_flash</code> instruction, the on-chain program creates a <strong>FlashState PDA</strong> (102 bytes). This account exists only for the duration of the transaction. Your program receives this account as a read-only input and calls <code>vaea_flash_ctx::FlashLoan::verify()</code>, which:
    </p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { title: 'Checks owner', desc: 'flash_state.owner must be the VAEA program ID' },
        { title: 'Validates PDA', desc: 'Seeds match ["flash", payer, token_mint]' },
        { title: 'Scans sysvar', desc: 'Confirms begin_flash before and end_flash after' },
        { title: 'Returns context', desc: 'amount, token, fee, payer, tier + security metadata' },
        { title: 'Security fields', desc: 'ix_index, gap, num_ix — anti-exploit detection' },
      ].map(c => (
        <div key={c.title} style={{ background: 'white', borderRadius: 16, padding: '14px 16px', border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 800, fontSize: '0.82rem', marginBottom: 4, color: 'var(--emerald)' }}>✅ {c.title}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{c.desc}</div>
        </div>
      ))}
    </div>

    <h2 id="what-you-get" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>What verify() Returns</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      On success, <code>verify()</code> returns a <code>FlashLoan</code> struct with all the loan details your program needs:
    </p>
    <DocTable headers={['Field', 'Type', 'Description']} rows={[
      ['amount', 'u64', 'Borrowed amount in native token units'],
      ['token_mint', 'Pubkey', 'Mint address of the borrowed token'],
      ['fee_lamports', 'u64', 'VAEA fee in native units'],
      ['payer', 'Pubkey', 'Public key of the borrower'],
      ['tier', 'FlashTier', 'SDK, UI, or Protocol'],
      ['slot_created', 'u64', 'Slot when the flash loan began'],
      ['version', 'u8', 'Schema version (2 = current with security fields)'],
      [<><Tag>v2</Tag> ix_index</>, 'u8', 'Position of begin_flash in the TX'],
      [<><Tag>v2</Tag> gap</>, 'u8', 'Instructions between begin and end flash'],
      [<><Tag>v2</Tag> num_ix</>, 'u8', 'Total instructions in the transaction'],
    ]} />

    <h2 id="packages" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Package</h2>
    <DocTable headers={['Crate', 'Registry', 'Install', 'Dependencies']} rows={[
      [<strong>vaea-flash-ctx</strong>, 'crates.io', <code>vaea-flash-ctx = &quot;0.1&quot;</code>, 'solana-program only — no Anchor required'],
    ]} />

    <h2 id="status" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Status</h2>
    <DocTable headers={['Milestone', 'Status']} rows={[
      ['Devnet deployment', <Tag>✅ Live</Tag>],
      ['vaea-flash-ctx crate', <Tag>✅ v2 Ready</Tag>],
      ['v2 Security Fields (ix_index, gap, num_ix)', <Tag>✅ Deployed</Tag>],
      ['FlashPolicy enforcement', <Tag>✅ Available</Tag>],
      ['Mainnet launch', <Tag color="orange">April 2026</Tag>],
      ['crates.io publication', <Tag color="orange">Post-mainnet</Tag>],
    ]} />

    <Callout type="tip">Program ID (devnet): <code>VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b</code>. The crate source is available in the <a href="https://github.com/vaea-protocol/vaea-flash" style={{color:'var(--emerald)'}}>VAEA monorepo</a>.</Callout>
  </>);
}
