import { Code, CodeTabs } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function ReadFlashState() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>readFlashState()</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>Read the on-chain <code>FlashState</code> PDA to check loan status, compose with other protocols, and build advanced strategies.</p>

    <h2 id="what" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>What is readFlashState?</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>The <code>FlashState</code> PDA is the 102-byte account that tracks active flash loans. <code>readFlashState()</code> lets you deserialize and inspect this account — useful for composability, monitoring, and building protocols on top of VAEA.</p>
    <DocTable headers={['Field', 'Type', 'Size', 'Description']} rows={[
      [<code>payer</code>, 'Pubkey', '32 B', 'Wallet that initiated the flash loan'],
      [<code>token_mint</code>, 'Pubkey', '32 B', 'SPL token being borrowed'],
      [<code>amount</code>, 'u64', '8 B', 'Borrowed amount in native units'],
      [<code>fee</code>, 'u64', '8 B', 'Fee in native units (amount × fee_bps / 10,000)'],
      [<code>source_tier</code>, 'u8', '1 B', 'Source: 0=SDK, 1=UI, 2=Protocol (analytics)'],
      [<code>slot</code>, 'u64', '8 B', 'Slot when begin_flash was called'],
      [<code>bump</code>, 'u8', '1 B', 'PDA bump seed'],
      [<code>version</code>, 'u8', '1 B', 'FlashState version (2 = current)'],
      [<><code>ix_index</code> <Tag>v2</Tag></>, 'u8', '1 B', 'Position of begin_flash in the TX'],
      [<><code>gap</code> <Tag>v2</Tag></>, 'u8', '1 B', 'IX count between begin_flash and end_flash'],
      [<><code>num_ix</code> <Tag>v2</Tag></>, 'u8', '1 B', 'Total instructions in the transaction'],
      [<strong>Total</strong>, '', <Tag>102 B</Tag>, 'Lightest flash loan state on Solana'],
    ]} />

    <h2 id="code" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Code Examples</h2>
    <CodeTabs
      ts={`import { readFlashState, deriveFlashStatePDA } from '@vaea/flash';

// Derive the PDA address for a given payer + token
const pda = deriveFlashStatePDA(walletPubkey, tokenMint);

// Read and deserialize the on-chain state
const state = await readFlashState(connection, pda);

if (state) {
  console.log('Active loan:', {
    payer: state.payer.toBase58(),
    token: state.tokenMint.toBase58(),
    amount: state.amount.toString(),
    fee: state.fee.toString(),
    tier: ['SDK', 'UI', 'Protocol'][state.sourceTier],
    slot: state.slot.toString(),
  });
} else {
  console.log('No active flash loan for this wallet/token');
}`}
      rust={`use vaea_flash_sdk::read_flash_state;

let state = read_flash_state(&connection, &pda).await?;
if let Some(s) = state {
    println!("Amount: {}, Fee: {}", s.amount, s.fee);
}`}
      python={`state = await flash.read_flash_state(wallet_pubkey, token_mint)
if state:
    print(f"Amount: {state.amount}, Fee: {state.fee}")`}
    />

    <h2 id="composability" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Composability</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>Any on-chain program can read the FlashState PDA to verify a flash loan is active — this is the foundation of Zero-CPI integration:</p>
    <Code code={`// On-chain: read FlashState PDA without CPI
pub fn my_handler(ctx: Context<MyAccounts>) -> Result<()> {
    let flash = vaea_flash_ctx::verify(
        &ctx.accounts.flash_state,
        &ctx.accounts.sysvar_ix,
    )?;
    
    // Now you know:
    // - A VAEA flash loan IS active
    // - The exact amount and token borrowed
    // - The fee tier being used
    // All without consuming any CPI depth!
    
    msg!("Flash loan active: {} tokens", flash.amount);
    Ok(())
}`} lang="rust" />

    <h2 id="use-cases" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Use Cases</h2>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 24 }}>
      {[
        { title: 'Protocol Composability', desc: 'Let your protocol verify and react to active flash loans without CPI overhead' },
        { title: 'Monitoring Dashboard', desc: 'Track active flash loans in real-time by polling FlashState PDAs' },
        { title: 'Conditional Logic', desc: 'Execute different strategies based on whether a flash loan is active' },
        { title: 'Audit & Analytics', desc: 'Read historical FlashState data for fee analysis and volume tracking' },
      ].map(u => (
        <div key={u.title} style={{ background: 'white', borderRadius: 16, padding: '14px 16px', border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 800, fontSize: '0.85rem', marginBottom: 4 }}>{u.title}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-2)', lineHeight: 1.5 }}>{u.desc}</div>
        </div>
      ))}
    </div>
    <Callout type="info">FlashState PDAs are ephemeral — they exist only during the transaction. After the TX completes (success or revert), the account is closed and rent is returned. <code>readFlashState()</code> is primarily useful for on-chain composability and real-time monitoring.</Callout>
  </>);
}
