import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function CtxQuickstart() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Quick Start</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Add flash loan verification to your Solana program in 3 steps. Works with Anchor and native programs.
    </p>

    <h2 id="install" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>1. Install</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Add <code>vaea-flash-ctx</code> to your program{"'"}s <code>Cargo.toml</code>:
    </p>
    <Code code={`[dependencies]
vaea-flash-ctx = "0.1"`} lang="toml" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      No Anchor dependency required. The crate only depends on <code>solana-program</code>.
    </p>

    <h2 id="accounts" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>2. Add Accounts</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Your instruction needs two additional accounts: the FlashState PDA and the instructions sysvar.
    </p>
    <Code code={`#[derive(Accounts)]
pub struct MyFlashAction<'info> {
    #[account(mut)]
    pub user: Signer<'info>,

    /// The VAEA FlashState PDA — read-only
    /// CHECK: Ownership and derivation verified by vaea_flash_ctx::verify()
    pub flash_state: AccountInfo<'info>,

    /// Instructions sysvar for introspection
    /// CHECK: Must be sysvar::instructions::ID
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub sysvar_instructions: AccountInfo<'info>,

    // ... your other accounts
}`} lang="rust" />

    <h2 id="verify" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>3. Call verify()</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      In your instruction handler, call <code>verify()</code> with the two accounts. It returns a <code>FlashLoan</code> with the loan details:
    </p>
    <Code code={`pub fn my_flash_handler(ctx: Context<MyFlashAction>) -> Result<()> {
    // Verify flash loan — 0 CPI, ~2K CU
    let loan = vaea_flash_ctx::FlashLoan::verify(
        &ctx.accounts.flash_state,
        &ctx.accounts.sysvar_instructions,
    )?;

    // Use the verified loan context
    msg!("Borrower: {}", loan.payer);
    msg!("Amount: {} native of {}", loan.amount, loan.token_mint);
    msg!("Fee: {} native", loan.fee_lamports);

    // v2 Security fields (unfakeable)
    msg!("TX structure: ix={} gap={} total={}", loan.ix_index, loan.gap, loan.num_ix);

    // Your protocol logic — full 4-level CPI budget available
    Ok(())
}`} lang="rust" />

    <Callout type="tip">That{"'"}s it. Your program can now detect and verify flash loans at zero cost. The <code>loan</code> variable contains everything you need — amount, token, borrower, fee, and security metadata. The VAEA fee is paid by the borrower, not by your protocol.</Callout>

    <h2 id="security-policy" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>4. Add Security Policy (Optional)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Use <code>FlashPolicy</code> to automatically reject flash loans with suspicious transaction structures. This makes your protocol accept <strong>only VAEA flash loans</strong> with safe patterns:
    </p>
    <Code code={`use vaea_flash_ctx::{FlashLoan, FlashPolicy};

let policy = FlashPolicy {
    max_gap: Some(5),        // Max 5 IX between begin/end
    max_ix: Some(10),        // Max 10 total IX in TX
    max_ix_index: Some(2),   // begin_flash in first 3 positions
};

let loan = FlashLoan::verify_with_policy(
    &ctx.accounts.flash_state,
    &ctx.accounts.sysvar_instructions,
    &policy,
)?;
// If we reach here, the loan is verified AND safe`} lang="rust" />

    <h2 id="tx-layout" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Transaction Layout</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      A flash loan transaction that calls your program looks like this:
    </p>
    <Code code={`IX 0:  ComputeBudget.set_limit(400_000)
IX 1:  VAEA.begin_flash(token, amount)         ← creates FlashState PDA
IX 2:  YourProtocol.my_flash_handler(...)       ← reads PDA, ZERO CPI
IX 3:  VAEA.end_flash()                         ← verifies repayment, closes PDA`} lang="text" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The user (or their bot) builds this transaction using the <a href="/flash/docs/introduction" style={{ color: 'var(--emerald)' }}>VAEA SDK</a>. Your program only needs to call <code>verify()</code> — the SDK handles everything else.
    </p>

    <h2 id="native" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Native Program (No Anchor)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      If you{"'"}re not using Anchor, pass the raw <code>AccountInfo</code> references directly:
    </p>
    <Code code={`use solana_program::{account_info::AccountInfo, entrypoint::ProgramResult, msg};
use vaea_flash_ctx;

pub fn process_instruction(accounts: &[AccountInfo]) -> ProgramResult {
    let flash_state = &accounts[0];  // FlashState PDA
    let sysvar_ix = &accounts[1];    // Instructions sysvar

    let flash = vaea_flash_ctx::verify(flash_state, sysvar_ix)?;

    msg!("Flash verified: {} of {}", flash.amount, flash.token_mint);

    // Your logic here...
    Ok(())
}`} lang="rust" />

    <h2 id="test" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Test on Devnet</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Deploy your program to devnet and use the VAEA SDK to send a flash loan transaction that calls your program:
    </p>
    <Code code={`import { VaeaFlash } from '@vaea/flash';

const flash = new VaeaFlash({ connection, wallet });

await flash.executeLocal({
  token: 'SOL',
  amount: 10,
  onFunds: async (ixs) => {
    // Add your program's instruction between borrow and repay
    ixs.push(myProtocolInstruction);
    return ixs;
  },
});`} lang="typescript" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      If <code>verify()</code> succeeds in the program logs, the integration is working.
    </p>

    <Callout type="info">
      <strong>Program ID (devnet):</strong> <code>VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b</code><br />
      <strong>ALT:</strong> <code>DjncKSi9KqtnFx6hFYa7ARmwJ7B4Y7UH3XpR2XEuXNJr</code>
    </Callout>
  </>);
}
