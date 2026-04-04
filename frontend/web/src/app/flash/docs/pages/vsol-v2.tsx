import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function FlashMintWsol() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: '#823FFF10', color: '#823FFF', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      SIMD Proposal — V3 Vision
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Flash Mint wSOL</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>A native runtime-level flash mint for wSOL — <strong>unlimited flash loans without any liquidity pool</strong>. Requires a Solana SIMD (Solana Improvement Document) to modify the Token Program.</p>

    <Callout type="warn">This is a <strong>long-term vision</strong> (V3). VAEA must first prove its infrastructure (V1 aggregator + CTX No-CPI) before submitting this proposal to the Solana Foundation. The current V1 (60+ direct tokens via 3-protocol aggregation) is live on devnet today.</Callout>

    <h2 id="problem" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>The Problem</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Every flash loan on Solana depends on a <strong>physical liquidity pool</strong>. During market crashes — exactly when liquidations are most critical — all pools get drained simultaneously:</p>
    <Code code={`Market crash → thousands of liquidations needed simultaneously

With pool-based flash loans (current):
  Pool: 500,000 SOL

  Block N:
    Bot 1:  flash 50K → pool = 450K  ✅
    Bot 2:  flash 50K → pool = 400K  ✅
    ...
    Bot 10: flash 50K → pool = 0     ✅
    Bot 11: flash 50K → FAIL ❌ pool empty
    Bot 12-200 → ALL FAIL ❌

  Result:
    → Positions not liquidated = bad debt
    → Liquidators lose gas + Jito tips
    → Systemic risk for all Solana DeFi`} lang="text" />

    <h2 id="solution" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>The Solution — Native Flash Mint</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>A <strong>flash mint</strong> creates wSOL on-demand during a transaction and burns it at the end — atomically. No pool to drain, no congestion, no dependency on third-party protocols.</p>
    <Code code={`Start of TX  : 0 wSOL minted
During TX    : X wSOL minted → used by borrower
End of TX    : X wSOL burned + fee paid
               → net: 0 wSOL created, only fee collected

If TX fails → atomic rollback → nothing happened
If TX succeeds → wSOL existed for ~400ms, now destroyed`} lang="text" />
    <Callout type="info">This mechanism does <strong>not create value from nothing</strong>. The minted wSOL must be repaid in the same TX. Solana{"'"}s atomicity guarantees it is impossible to keep flash-minted wSOL without repaying.</Callout>

    <h2 id="math" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Formal Solvency Proof</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>The system maintains four invariants that mathematically prove it can never become insolvent:</p>
    <Code code={`Definitions:
  M(t) = total wSOL supply at time t
  C(t) = real SOL collateral at time t
  L    = amount flash-minted
  F    = fee rate (e.g. 0.0002 for 2 bps)

Invariant 1 — Mass Conservation (outside flash):
  ∀t outside flash TX:  M(t) = C(t)   ← 1 wSOL = 1 SOL guaranteed

Invariant 2 — Atomicity:
  Start TX  : M(t₀) = C(t₀)               ← invariant holds
  During TX : M(t₀+ε) = C(t₀) + L         ← L wSOL minted without collateral
  End TX    : M(t₀+δ) = C(t₀) + fee       ← L burned, only fee remains
              C(t₀+δ) = C(t₀) + fee       ← fee converted to real SOL
              M(t₀+δ) = C(t₀+δ)           ← invariant restored ✅

Invariant 3 — Global Cap:
  ∀t : L(t) ≤ CAP = 100M SOL              ← hard-coded, immutable

Invariant 4 — No Net Creation:
  ΔM_net = Σ fee_i = Σ (L_i × F) ≥ 0     ← all creation is collateralized`} lang="text" />

    <h2 id="architecture" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Technical Architecture</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Two new instructions in the Token Program, validated via sysvar introspection (same pattern as Kamino/Marginfi flash loans):</p>
    <Code code={`// New Token Program instructions (SIMD proposal)

pub struct FlashMintWsol {
    pub amount: u64,               // wSOL to mint
    pub burn_instruction_index: u8, // index of FlashBurnWsol in TX
}

pub struct FlashBurnWsol {
    pub amount: u64,               // wSOL to burn (>= amount + fee)
    pub mint_instruction_index: u8, // index of FlashMintWsol in TX
}

// Global state account (managed by Token Program)
pub struct FlashMintState {
    pub current_circulating: u64,  // total wSOL in flight
    pub hard_cap: u64,             // 100M SOL — immutable, not governance
    pub fee_bps: u16,              // configurable by Solana Foundation
    pub fee_vault: Pubkey,         // where fees go
}`} lang="rust" />

    <h2 id="validation" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Validation Flow</h2>
    <DocTable headers={['Step', 'FlashMintWsol (IX N)', 'FlashBurnWsol (IX M)']} rows={[
      ['1', 'Verify IX[burn_index] is a FlashBurnWsol', 'Verify IX[mint_index] is a FlashMintWsol'],
      ['2', 'Verify amounts match (burn ≥ mint + fee)', 'Burn wSOL from source account'],
      ['3', 'Check current_circulating + amount ≤ CAP', 'Decrement current_circulating'],
      ['4', 'Mint wSOL to destination', 'Transfer fee to fee_vault'],
      ['5', 'Increment current_circulating', '—'],
    ]} />

    <h2 id="cap" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>The 100M$ Cap</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>The hard cap is <strong>coded in the program bytecode</strong>, not in governance. No multisig, no vote can lift it — only a separate SIMD (months of public process) could change it.</p>
    <Code code={`Solana DeFi TVL: ~$10-15B (2025)
Reasonable max simultaneous flash loans: <1% of TVL
100M$ = ~0.7% of TVL → comfortable for liquidations
                      → insufficient for systemic attack

Thread safety proof:
  Slot N:
    TX A: FlashMintWsol(60M$)
    TX B: FlashMintWsol(60M$)
    CAP = 100M$

    Solana serializes write access to FlashMintState:
    TX A executes first: 0 + 60M ≤ 100M → ✅ (circulating = 60M)
    TX B executes next:  60M + 60M = 120M > 100M → ❌ REJECTED

    → Impossible to exceed CAP even with concurrent TXs ✅`} lang="text" />

    <h2 id="vaea-layer" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>VAEA as Application Security Layer</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>The SIMD alone is not enough. VAEA provides the <strong>application-level security layer</strong> on top of the native flash mint:</p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 24 }}>
      <div style={{ background: 'white', borderRadius: 20, padding: '20px 22px', border: '1px solid var(--border)' }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-3)', marginBottom: 8 }}>Without VAEA (raw flash mint)</div>
        <ul style={{ fontSize: '0.82rem', lineHeight: 1.8, paddingLeft: 18, color: 'var(--text-2)', margin: 0 }}>
          <li>Any program can call FlashMintWsol directly</li>
          <li>No traceability of purpose (liquidation? arb? attack?)</li>
          <li>No per-use-case limitation</li>
          <li>Only Token Program fee</li>
        </ul>
      </div>
      <div style={{ background: 'white', borderRadius: 20, padding: '20px 22px', border: '1px solid var(--border)' }}>
        <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--emerald)', marginBottom: 8 }}>With VAEA SDK (application layer)</div>
        <ul style={{ fontSize: '0.82rem', lineHeight: 1.8, paddingLeft: 18, color: 'var(--text-2)', margin: 0 }}>
          <li>VAEA orchestrates FlashMintWsol + verification</li>
          <li>Purpose tagging (LIQUIDATION / ARB / COLLATERAL_SWAP)</li>
          <li>FlashState PDA always created → full traceability</li>
          <li>Caller verification → which program uses the mint</li>
        </ul>
      </div>
    </div>

    <h2 id="roadmap" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Roadmap</h2>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
      {[
        { phase: 'V1', title: 'Flash Loan Aggregator (Now)', desc: 'Marginfi + Kamino + JupLend. 3 SDKs. CTX No-CPI. Live on devnet.', done: true },
        { phase: 'V1.5', title: 'Consolidation', desc: 'Save (ex-Solend) integration. 3-5 protocols adopt CTX. OtterSec audit.', done: false },
        { phase: 'V2', title: 'Ecosystem', desc: 'CTX becomes de-facto standard. Official partnerships. Solana Foundation grant.', done: false },
        { phase: 'V3', title: 'Flash Mint wSOL (This Page)', desc: 'SIMD submission. Collaborative implementation with Solana core devs. VAEA as official application layer.', done: false },
      ].map(r => (
        <div key={r.phase} style={{ display: 'flex', alignItems: 'center', gap: 14, background: 'white', borderRadius: 16, padding: '14px 18px', border: '1px solid var(--border)' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: r.done ? 'var(--emerald)' : '#823FFF40', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-3)', textTransform: 'uppercase' }}>{r.phase}</div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>{r.title}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{r.desc}</div>
          </div>
        </div>
      ))}
    </div>

    <Callout type="info"><strong>Build first. Propose second.</strong> This SIMD will be submitted only when VAEA has proven its infrastructure in V1/V2 with measurable on-chain volume, protocol partnerships, and a complete security audit.</Callout>
  </>);
}
