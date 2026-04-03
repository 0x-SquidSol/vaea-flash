import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function CtxFlashState() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>FlashState PDA</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      The FlashState PDA is the core data structure that makes Zero-CPI verification possible. It{"'"}s created by <code>begin_flash</code>, read by your program, and closed by <code>end_flash</code> — all within a single transaction.
    </p>

    <h2 id="layout" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Account Layout (102 bytes)</h2>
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
      ['100', '1', 'gap', 'u8', <><Tag>v2</Tag> IX count between begin_flash and end_flash</>],
      ['101', '1', 'num_ix', 'u8', <><Tag>v2</Tag> Total instructions in the transaction</>],
    ]} />

    <h2 id="derivation" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>PDA Derivation</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The FlashState PDA is derived from three seeds:
    </p>
    <Code code={`seeds = [b"flash", payer.key().as_ref(), token_mint.key().as_ref()]
bump = flash_state.bump

// Program ID: VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b`} lang="rust" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      This means each (payer, token_mint) pair produces a unique PDA. A borrower cannot have two simultaneous flash loans for the same token.
    </p>

    <h2 id="lifecycle" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Lifecycle</h2>
    <DocTable headers={['Step', 'Instruction', 'FlashState PDA']} rows={[
      ['1', <code>begin_flash</code>, 'Created — rent paid by payer, 102 bytes allocated'],
      ['2', 'Your instruction(s)', 'Exists — your program reads it via verify()'],
      ['3', <code>end_flash</code>, 'Closed — rent refunded to payer, account deleted'],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      The PDA is <strong>ephemeral</strong> — it exists only for the duration of the transaction. After <code>end_flash</code>, the account no longer exists on-chain. It cannot be replayed or reused.
    </p>

    <h2 id="size" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Why 102 Bytes?</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      102 bytes is the <strong>minimum viable state</strong> for flash loan verification with full security metadata. For comparison:
    </p>
    <DocTable headers={['Protocol', 'State Size', 'Accounts/IX', 'Security Fields']} rows={[
      [<><strong>VAEA FlashState</strong></>, <Tag>102 B</Tag>, <Tag>5</Tag>, <Tag>3 (ix_index, gap, num_ix)</Tag>],
      ['Marginfi flash loan state', '~4,000 B', '11', 'None'],
      ['Kamino flash loan state', '~2,000 B', '11', 'None'],
      ['Jupiter Lend state', '~1,200 B', '9', 'None'],
    ]} />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      Smaller state = less rent = lower transaction cost. The rent for 102 bytes (~0.001 SOL) is reclaimed when the PDA is closed at <code>end_flash</code>. The 3 security fields add only 3 bytes but enable powerful anti-exploit policies.
    </p>

    <h2 id="derive-client" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Deriving from Client (TypeScript)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      If you need to derive the FlashState PDA address from your frontend or bot (e.g., to pass it to your program):
    </p>
    <Code code={`import { deriveFlashStatePDA } from '@vaea/flash';
import { PublicKey } from '@solana/web3.js';

const pda = deriveFlashStatePDA(
  walletPubkey,
  new PublicKey('So11111111111111111111111111111111111111112') // SOL mint
);

// Pass pda as the flash_state account in your instruction`} lang="typescript" />

    <h2 id="read-client" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Reading from Client (TypeScript)</h2>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      You can read an active FlashState PDA from TypeScript using the SDK:
    </p>
    <Code code={`import { readFlashState } from '@vaea/flash';

const state = await readFlashState(connection, pda);

if (state) {
  console.log('Active loan:', state.amount, 'of', state.tokenMint.toString());
  console.log('Fee:', state.fee);
  console.log('Slot:', state.slotCreated);
}`} lang="typescript" />

    <Callout type="info">The FlashState PDA is read-only for your program. Only the VAEA program can create or close it. This is enforced by Solana{"'"}s ownership model — only the owner program can modify an account{"'"}s data.</Callout>
  </>);
}
