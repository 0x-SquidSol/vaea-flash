import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function ZeroCpiIntegration() {
  return (<>
    <div style={{ display: 'inline-flex', padding: '5px 14px', borderRadius: 'var(--r-full)', background: 'var(--vaea-accent-light)', color: 'var(--emerald)', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>
      For Protocol Developers
    </div>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Zero-CPI Integration Guide</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Verify that your program is executing inside a flash loan <strong>without consuming any CPI depth</strong>. Read a 102-byte PDA. Keep your full 4-level CPI budget.
    </p>

    <Callout type="info">
      This guide is for <strong>Solana program developers</strong> (Anchor or native) building protocols that need to detect or validate flash loans. If you{"'"}re building a bot or script, see the <a href="/flash/docs/quickstart" style={{color:'var(--emerald)'}}>SDK Quick Start</a> instead.
    </Callout>

    {/* ── Problem ── */}
    <h2 id="problem" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>The Problem: CPI Depth</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Solana enforces a <strong>hard CPI depth limit of 4 levels</strong>. Every cross-program invocation consumes one level. Flash loan verification via CPI consumes one level. In deep call chains, this leaves no room for your protocol{"'"}s own logic.
    </p>
    <DocTable headers={['Call Chain', 'With CPI Verification', 'With VAEA CTX']} rows={[
      ['Protocol → token_program', <Tag>2 levels ✅</Tag>, <Tag>1 level ✅</Tag>],
      ['Protocol → Jupiter → AMM → token', <Tag color="coral">4 levels ⚠️</Tag>, <Tag>3 levels ✅</Tag>],
      ['Proto_A → Proto_B → Jupiter → AMM', <Tag color="coral">5 levels ❌</Tag>, <Tag>4 levels ✅</Tag>],
      ['Protocol → Marginfi → oracle → token', <Tag color="coral">4 levels ⚠️</Tag>, <Tag>3 levels ✅</Tag>],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      The third row is the critical case. When Protocol A calls Protocol B, which routes through Jupiter into an AMM, that{"'"}s 4 levels. Adding CPI-based flash loan verification makes it 5 — transaction fails. With VAEA CTX, the verification is a PDA read (0 CPI), so it stays at 4.
    </p>

    {/* ── Solution ── */}
    <h2 id="how-it-works" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>How It Works</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      When a user borrows via <code>VAEA.begin_flash</code>, the on-chain program creates a <strong>FlashState PDA</strong> (102 bytes). This PDA exists only for the duration of the transaction. Your program reads this account as a standard Solana account — no CPI, no cross-program invocation.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The <code>vaea-flash-ctx</code> crate provides a single function — <code>verify()</code> — that validates:
    </p>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { title: 'Owner Check', desc: 'flash_state.owner == VAEA_PROGRAM_ID — ensures the PDA was created by VAEA, not forged' },
        { title: 'PDA Derivation', desc: 'Seeds match ["flash", payer, token_mint] — prevents cross-token or cross-user collisions' },
        { title: 'Instruction Introspection', desc: 'Scans the sysvar to confirm begin_flash exists BEFORE and end_flash exists AFTER the current instruction' },
        { title: 'Slot Freshness', desc: 'Verifies the PDA was created in the current slot — cannot be replayed from a stale transaction' },
      ].map(c => (
        <div key={c.title} style={{ background: 'white', borderRadius: 16, padding: '14px 16px', border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 800, fontSize: '0.82rem', marginBottom: 4, color: 'var(--emerald)' }}>✅ {c.title}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{c.desc}</div>
        </div>
      ))}
    </div>

    {/* ── Install ── */}
    <h2 id="install" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>1. Install</h2>
    <Code code={`[dependencies]
vaea-flash-ctx = "0.1"`} lang="toml" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      The crate has zero external dependencies beyond <code>solana-program</code>. No Anchor dependency required. Works with native programs.
    </p>

    {/* ── Transaction Structure ── */}
    <h2 id="tx-structure" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>2. Transaction Structure</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      A flash loan with Zero-CPI verification produces this transaction layout:
    </p>
    <Code code={`IX 0:  ComputeBudget.set_limit(400_000)
IX 1:  VAEA.begin_flash(token, amount)         ← creates FlashState PDA
IX 2:  YourProtocol.execute(flash_state_pda)    ← reads PDA, ZERO CPI to VAEA
IX 3:  VAEA.end_flash()                         ← closes FlashState PDA, collects fee`} lang="text" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      Your instruction (IX 2) runs between <code>begin_flash</code> and <code>end_flash</code>. The <code>verify()</code> function confirms this via instruction sysvar introspection — it scans the transaction{"'"}s instruction list to find the matching begin/end pair.
    </p>

    {/* ── Anchor Example ── */}
    <h2 id="anchor-example" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>3. Anchor Integration</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Full Anchor example — a self-liquidation handler that verifies the flash loan context:
    </p>
    <Code code={`use anchor_lang::prelude::*;
use vaea_flash_ctx::FlashLoan;

#[program]
pub mod my_protocol {
    use super::*;

    pub fn flash_liquidate(ctx: Context<FlashLiquidate>) -> Result<()> {
        // ─── Step 1: Verify flash loan (0 CPI, ~2K CU) ───
        let loan = FlashLoan::verify(
            &ctx.accounts.flash_state,
            &ctx.accounts.sysvar_instructions,
        )?;

        // loan.amount       → u64 — borrowed amount in native units
        // loan.token_mint   → Pubkey — which token was borrowed
        // loan.fee_lamports → u64 — VAEA fee in native units
        // loan.payer        → Pubkey — who initiated the flash loan
        // loan.tier         → FlashTier — SDK, UI, or Protocol
        // loan.ix_index     → u8 — v2 security: position of begin_flash
        // loan.gap          → u8 — v2 security: IX between begin/end
        // loan.num_ix       → u8 — v2 security: total IX in TX

        msg!("Verified: {} native of {}", loan.amount, loan.token_mint);

        // ─── Step 2: Your logic — full 4-level CPI budget ───
        // Withdraw collateral, repay debt, swap, etc.
        marginfi::cpi::withdraw(...)?;      // Level 1→2→3
        jupiter::cpi::route(...)?;          // Level 1→2→3→4 ← works

        Ok(())
    }
}

#[derive(Accounts)]
pub struct FlashLiquidate<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    /// The VAEA FlashState PDA — read-only, verified by vaea_flash_ctx
    /// CHECK: Ownership and derivation verified inside verify()
    pub flash_state: AccountInfo<'info>,

    /// Instructions sysvar for introspection
    /// CHECK: Must be sysvar::instructions::ID
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub sysvar_instructions: AccountInfo<'info>,

    // ... your protocol's accounts
}`} lang="rust" />

    {/* ── Native Program Example ── */}
    <h2 id="native-example" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>4. Native Program Integration</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      If you{"'"}re not using Anchor, the integration is the same — pass the FlashState account and sysvar instructions account to <code>verify()</code>:
    </p>
    <Code code={`use solana_program::{account_info::AccountInfo, entrypoint::ProgramResult, sysvar};
use vaea_flash_ctx;

pub fn process_instruction(accounts: &[AccountInfo]) -> ProgramResult {
    let flash_state = &accounts[0];
    let sysvar_ix = &accounts[1];

    // Verify — returns FlashLoan or error
    let flash = vaea_flash_ctx::verify(flash_state, sysvar_ix)?;

    // Use flash.amount, flash.token_mint, etc.
    msg!("Flash loan verified: {} tokens", flash.amount);

    // Your logic here — full CPI budget available
    Ok(())
}`} lang="rust" />

    {/* ── FlashState PDA ── */}
    <h2 id="flash-state" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>5. FlashState PDA Layout</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The FlashState account is 102 bytes (v2). It{"'"}s created by <code>begin_flash</code> and closed by <code>end_flash</code> within the same transaction.
    </p>
    <DocTable headers={['Offset', 'Size', 'Field', 'Type', 'Description']} rows={[
      ['0', '8', 'discriminator', 'u8[8]', 'Anchor account discriminator'],
      ['8', '32', 'payer', 'Pubkey', 'Borrower public key'],
      ['40', '32', 'token_mint', 'Pubkey', 'Borrowed token mint address'],
      ['72', '8', 'amount', 'u64', 'Amount borrowed (native units)'],
      ['80', '8', 'fee_lamports', 'u64', 'VAEA fee (native units)'],
      ['88', '1', 'source_tier', 'u8', '0 = SDK, 1 = UI, 2 = Protocol'],
      ['89', '8', 'slot_created', 'u64', 'Slot when begin_flash executed'],
      ['97', '1', 'bump', 'u8', 'PDA bump seed'],
      ['98', '1', 'version', 'u8', 'Schema version (currently 2)'],
      ['99', '1', 'ix_index', 'u8', <><Tag>v2</Tag> Position of begin_flash in the TX</>],
      ['100', '1', 'gap', 'u8', <><Tag>v2</Tag> IX between begin_flash and end_flash</>],
      ['101', '1', 'num_ix', 'u8', <><Tag>v2</Tag> Total instructions in the TX</>],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      <strong>PDA seeds:</strong> <code>[&quot;flash&quot;, payer.key(), token_mint.key()]</code>
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      <strong>Program ID:</strong> <code>VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b</code> (devnet). Only this program can create the FlashState PDA.
    </p>

    {/* ── Why only VAEA ── */}
    <h2 id="exclusivity" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>6. Why Only VAEA Creates This PDA</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      A flash loan borrowed directly from Kamino or Marginfi — without going through VAEA — does <strong>not</strong> produce a FlashState PDA. There is no account for your program to read.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      This means a protocol that integrates <code>vaea-flash-ctx</code> only accepts flash loans that pass through the VAEA program. This isn{"'"}t a vendor lock-in — it{"'"}s the mechanism itself. The PDA is the proof. No PDA, no verification. VAEA is the only program that produces this proof without consuming CPI depth.
    </p>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      In practice, VAEA sources liquidity from Marginfi, Kamino, and Jupiter Lend. The user gets aggregated access to all three protocols. Your program gets a clean verification path at zero CPI cost.
    </p>

    {/* ── Security ── */}
    <h2 id="security" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>7. Security Model</h2>
    <DocTable headers={['Property', 'Guarantee']} rows={[
      [<strong>Atomicity</strong>, 'If end_flash fails (repayment insufficient), the entire transaction reverts. No partial execution.'],
      [<strong>Owner verification</strong>, 'verify() checks flash_state.owner == VAEA_PROGRAM_ID. A forged account from another program is rejected.'],
      [<strong>PDA derivation</strong>, 'Seeds are validated to match the expected payer + token_mint. Cross-user or cross-token forgery is impossible.'],
      [<strong>Instruction introspection</strong>, 'verify() scans the sysvar to confirm begin_flash and end_flash exist in the correct order. Cannot be spoofed.'],
      [<strong>Slot enforcement</strong>, 'The PDA\'s slot_created must match the current slot. A PDA from a prior transaction cannot be replayed.'],
      [<strong>Non-custodial</strong>, 'Tokens flow: lending protocol → borrower → lending protocol. VAEA never holds funds.'],
    ]} />

    {/* ── Costs ── */}
    <h2 id="costs" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>8. Cost Breakdown</h2>
    <DocTable headers={['Metric', 'Value', 'Notes']} rows={[
      ['CPI consumed', <Tag>0</Tag>, 'PDA read, not a cross-program call'],
      ['Compute Units', '~2,000 CU', 'Owner check + deserialization + sysvar scan'],
      ['Account size', '102 bytes', 'Rent: ~0.001 SOL (reclaimed at end_flash)'],
      ['Integration cost for your protocol', <Tag>Free</Tag>, 'Reading the PDA costs nothing — no fee for protocol developers'],
      ['Flash loan fee (paid by borrower)', '2 bps (0.02%)', 'Charged to the user who initiates the flash loan, not to your protocol'],
      ['Protocol fee (from lending source)', '0–0.1 bps', 'Depends on source: Marginfi 0, Kamino ~0.1, JupLend 0'],
    ]} />
    <Callout type="info">
      <strong>CTX is free for protocol developers.</strong> The 2 bps VAEA fee is paid by the end user who borrows via <code>begin_flash</code>, not by the protocol that calls <code>verify()</code>. Your protocol adds zero cost by integrating <code>vaea-flash-ctx</code>.
    </Callout>

    {/* ── Use Cases ── */}
    <h2 id="use-cases" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>9. Protocol Use Cases</h2>
    <DocTable headers={['Use Case', 'How', 'Why CTX Helps']} rows={[
      ['Self-liquidation', 'User borrows to repay their own underwater position', 'Protocol verifies loan is active before releasing collateral'],
      ['Leverage vaults', 'User borrows, deposits as collateral, borrows more', 'Protocol needs to know the initial funds are flash-loaned (rolled back if not repaid)'],
      ['Atomic rebalancing', 'Protocol rebalances across lending markets', 'Needs to compose with Jupiter + AMM — impossible at CPI depth 4 with CPI verification'],
      ['Flash mint', 'Protocol mints synthetic tokens backed by flash loan collateral', 'Must verify the collateral exists within a flash loan context before minting'],
      ['Risk gates', 'Protocol applies different risk parameters during flash loans', 'Reads flash.amount to adjust position limits or fee multipliers'],
    ]} />

    {/* ── FAQ ── */}
    <h2 id="faq" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>FAQ</h2>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>Can someone forge a FlashState PDA?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      No. <code>verify()</code> checks that the account{"'"}s owner is the VAEA program ID. Only the VAEA program can create accounts owned by itself. A malicious program cannot create an account with VAEA{"'"}s program ID as owner.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>Can a FlashState PDA be replayed from a previous transaction?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      No. The PDA is created by <code>begin_flash</code> and closed by <code>end_flash</code> within the same transaction. The <code>slot_created</code> field is checked against the current slot. A PDA that somehow persists across transactions would fail the slot check.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>Does this work with native (non-Anchor) programs?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Yes. The <code>vaea-flash-ctx</code> crate has no Anchor dependency. It takes two <code>AccountInfo</code> references and returns a <code>FlashLoan</code> struct. See the <a href="#native-example" style={{ color: 'var(--emerald)' }}>native example</a> above.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>What if VAEA is down?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The VAEA on-chain program is immutable once deployed. It has no admin key, no pause function, and no upgrade authority post-mainnet. The program will continue to function as long as Solana is running. The backend (Smart Router) is only used for off-chain routing — the on-chain verify flow is fully decentralized.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>What happens if end_flash fails?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      The entire transaction reverts atomically. No collateral released, no state changed, no tokens moved. This is standard Solana transaction semantics — either all instructions succeed or none do.
    </p>

    <Callout type="tip">
      Ready to integrate? The <code>vaea-flash-ctx</code> crate is available in the <a href="https://github.com/vaea-protocol/vaea-flash" style={{color:'var(--emerald)'}}>VAEA monorepo</a>. Mainnet deployment: April 2026. Program ID (devnet): <code>VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b</code>.
    </Callout>
  </>);
}
