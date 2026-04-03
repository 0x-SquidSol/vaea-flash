import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function CtxSecurity() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Security Model</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      The Zero-CPI verification pattern relies on multiple layers of validation. This page documents each security guarantee and how it prevents specific attack vectors.
    </p>

    <h2 id="guarantees" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Security Guarantees</h2>
    <DocTable headers={['Property', 'Mechanism', 'Attack Prevented']} rows={[
      [<strong>Owner verification</strong>, <><code>flash_state.owner == VAEA_PROGRAM_ID</code></>, 'Forged PDA from another program'],
      [<strong>PDA derivation</strong>, 'Seeds validated: ["flash", payer, token_mint]', 'Cross-user or cross-token collision'],
      [<strong>Instruction introspection</strong>, 'Sysvar scan for begin_flash before + end_flash after', 'Standalone call without active loan'],
      [<strong>Slot freshness</strong>, 'slot_created checked against current slot', 'Replaying a PDA from a prior transaction'],
      [<strong>Atomicity</strong>, 'If end_flash fails → entire TX reverts', 'Partial execution / fund extraction'],
      [<strong>Non-custodial</strong>, 'Tokens flow: protocol → user → protocol', 'VAEA holding user funds'],
    ]} />

    <h2 id="forgery" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Can the FlashState PDA Be Forged?</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      <strong>No.</strong> On Solana, only a program can modify accounts it owns. The FlashState PDA is owned by the VAEA program (<code>VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b</code>). A malicious program cannot:
    </p>
    <div style={{ paddingLeft: 24, marginBottom: 24 }}>
      <p style={{ color: 'var(--text-2)', lineHeight: 1.8, fontSize: '0.88rem' }}>
        • Create an account owned by the VAEA program — only VAEA can do that<br />
        • Modify an existing FlashState{"'"}s data — only the owner can write<br />
        • Set its own program as the owner and fool <code>verify()</code> — the owner check rejects it
      </p>
    </div>

    <h2 id="replay" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Can a FlashState Be Replayed?</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      <strong>No.</strong> The FlashState PDA is created by <code>begin_flash</code> and closed by <code>end_flash</code> in the same transaction. After the transaction, the account no longer exists. Even if it could persist:
    </p>
    <div style={{ paddingLeft: 24, marginBottom: 24 }}>
      <p style={{ color: 'var(--text-2)', lineHeight: 1.8, fontSize: '0.88rem' }}>
        • The <code>slot_created</code> field would not match the current slot<br />
        • The instruction introspection would not find <code>begin_flash</code> / <code>end_flash</code> in the current TX<br />
        • Both checks must pass — either one prevents replay
      </p>
    </div>

    <h2 id="introspection" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Instruction Introspection</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      <code>verify()</code> uses the instructions sysvar (<code>Sysvar1nstructions1111111111111111111111111</code>) to scan the current transaction{"'"}s instruction list. It verifies:
    </p>
    <Code code={`// Pseudocode of what verify() checks internally:

// 1. Find begin_flash BEFORE current instruction index
for (ix_idx = 0; ix_idx < current_ix_idx; ix_idx++) {
    if ix.program_id == VAEA_PROGRAM_ID
       && ix.data starts with BEGIN_DISCRIMINATOR {
        found_begin = true;
        break;
    }
}

// 2. Find end_flash AFTER current instruction index
for (ix_idx = current_ix_idx + 1; ix_idx < total_ixs; ix_idx++) {
    if ix.program_id == VAEA_PROGRAM_ID
       && ix.data starts with END_DISCRIMINATOR {
        found_end = true;
        break;
    }
}

// Both must be true — otherwise verify() returns Err
require!(found_begin && found_end, "No active flash loan");`} lang="rust" />

    <h2 id="cpi-depth" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>CPI Depth Comparison</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The key advantage of CTX over CPI-based verification:
    </p>
    <DocTable headers={['Scenario', 'With CPI Verification', 'With VAEA CTX']} rows={[
      ['Protocol → token_program', <Tag>2 levels ✅</Tag>, <Tag>1 level ✅</Tag>],
      ['Protocol → Jupiter → AMM → token', <Tag color="coral">4 levels ⚠️</Tag>, <Tag>3 levels ✅</Tag>],
      ['Proto_A → Proto_B → Jupiter → AMM', <Tag color="coral">5 levels ❌</Tag>, <Tag>4 levels ✅</Tag>],
    ]} />
    <Code code={`// With CPI verification — 1 level consumed:
YourProtocol.execute()
  └→ CPI: FlashLoanProgram.is_active()    ← 1 CPI level gone
  └→ CPI: Jupiter.route()
       └→ CPI: AMM.swap()
            └→ CPI: TokenProgram.transfer() ← Level 4 ⚠️

// With VAEA CTX — 0 levels consumed:
YourProtocol.execute()
  └→ READ: flash_state PDA                ← 0 CPI, just a read
  └→ CPI: Jupiter.route()
       └→ CPI: AMM.swap()
            └→ CPI: TokenProgram.transfer() ← Level 3 ✅`} lang="text" />

    <h2 id="immutability" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Program Immutability</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Post-mainnet, the VAEA on-chain program will have <strong>no upgrade authority</strong>. Properties:
    </p>
    <div style={{ paddingLeft: 24, marginBottom: 24 }}>
      <p style={{ color: 'var(--text-2)', lineHeight: 1.8, fontSize: '0.88rem' }}>
        • No admin key — nobody can pause or modify the program<br />
        • No upgrade authority — the bytecode is frozen<br />
        • No fee changes — the 2 bps rate is hardcoded in the config PDA<br />
        • Fully permissionless — anyone can use it, no registration needed
      </p>
    </div>

    <Callout type="info">The VAEA backend (Smart Router, API) is separate from the on-chain program. The <code>verify()</code> flow is <strong>fully decentralized</strong> — it reads on-chain data only, with no dependency on VAEA servers.</Callout>

    <h2 id="v2-security" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>v2 Security Fields</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      FlashState v2 includes <strong>3 unfakeable security fields</strong> derived from the Solana sysvar instructions. These fields are written by the on-chain program and <strong>cannot be spoofed</strong> by borrowers.
    </p>
    <DocTable headers={['Field', 'What It Measures', 'Normal Range', 'Suspicious']} rows={[
      [<><code>ix_index</code></>, 'Position of begin_flash in the TX', '0–2', '> 5'],
      [<><code>gap</code></>, 'Instructions between begin_flash and end_flash', '1–5', '> 10'],
      [<><code>num_ix</code></>, 'Total instructions in the transaction', '3–8', '> 15'],
    ]} />

    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 10, marginTop: 24 }}>What Can These Detect?</h3>
    <DocTable headers={['Pattern', 'Detection Signal', 'Why It Matters']} rows={[
      ['Exploit setup', <><code>ix_index</code> {'>'} 3</>, 'Many instructions before begin_flash = setup phase (oracle manipulation, account creation)'],
      ['Complex operations between borrow/repay', <><code>gap</code> {'>'} 5</>, 'Large gap means more operations between borrow and repay — increases surface for price manipulation'],
      ['Abnormally large TX', <><code>num_ix</code> {'>'} 15</>, 'Extreme instruction count — unusual for normal flash loan usage, may indicate multi-step exploit'],
      ['Normal flash loan', <><code>gap</code> {'<='} 3 and <code>ix_index</code> {'<='} 1</>, 'Standard pattern: ComputeBudget → begin_flash → swap → end_flash'],
    ]} />

    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 10, marginTop: 24 }}>Enforcing Security Policies (FlashPolicy)</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Use <code>FlashPolicy</code> to automatically reject flash loans that don{"'"}t match your expected transaction structure. This lets you accept only VAEA flash loans while blocking suspicious patterns:
    </p>
    <Code code={`use vaea_flash_ctx::{FlashGuard, FlashPolicy};

// Define your protocol's security policy
let policy = FlashPolicy {
    max_gap: Some(5),        // Max 5 IX between begin/end
    max_ix: Some(10),        // Max 10 total IX in TX
    max_ix_index: Some(2),   // begin_flash must be in first 3 positions
};

// verify_with_policy() = verify() + policy enforcement
let loan = guard.verify_with_policy(&policy)?;

// Quick helpers (no policy needed):
if loan.is_suspicious() {
    // num_ix > 15 || gap > 10 → abnormal TX structure
    return Err(ProgramError::InvalidArgument);
}

if loan.is_simple() {
    // ix_index <= 1 && gap <= 5 → standard flash loan
    msg!("Normal flash loan pattern");
}`} lang="rust" />

    <Callout type="warn">FlashPolicy requires FlashState v2. If the account is v1 (pre-upgrade), <code>verify_with_policy()</code> will return an error. Use <code>loan.has_security_fields()</code> to check.</Callout>
  </>);
}
