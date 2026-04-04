import { Code } from '../components/CodeBlock';
import { Callout } from '../components/Callout';
import { DocTable, Tag } from '../components/DocTable';

export default function CtxReference() {
  return (<>
    <h1 style={{ fontSize: '2.2rem', fontWeight: 900, marginBottom: 10, letterSpacing: '-0.03em' }}>Developer Reference</h1>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.92rem' }}>
      Complete API reference for the <code>vaea-flash-ctx</code> crate — function signatures, error types, constants, and protocol use cases.
    </p>

    <h2 id="verify-api" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>verify()</h2>
    <Code code={`pub fn verify(
    flash_state: &AccountInfo,
    sysvar_instructions: &AccountInfo,
) -> Result<FlashLoan, ProgramError>`} lang="rust" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Validates the flash loan context. Returns <code>FlashLoan</code> on success, or a <code>ProgramError</code> if any check fails.
    </p>
    <DocTable headers={['Parameter', 'Type', 'Description']} rows={[
      ['flash_state', <code>{'&AccountInfo'}</code>, 'The VAEA FlashState PDA — must be owned by the VAEA program'],
      ['sysvar_instructions', <code>{'&AccountInfo'}</code>, 'The instructions sysvar (Sysvar1nstructions...)'],
    ]} />

    <h2 id="flash-context" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>FlashLoan</h2>
    <Code code={`pub struct FlashLoan {
    pub payer: Pubkey,         // Borrower's public key
    pub token_mint: Pubkey,    // Token mint address
    pub amount: u64,           // Borrowed amount (native units)
    pub fee_lamports: u64,     // VAEA fee (native units)
    pub tier: FlashTier,       // SDK, UI, or Protocol
    pub slot_created: u64,     // Slot when loan began
    pub version: u8,           // 2 = current (with security fields)
    // v2 Security Fields:
    pub ix_index: u8,          // Position of begin_flash in TX
    pub gap: u8,               // IX between begin_flash and end_flash
    pub num_ix: u8,            // Total instructions in TX
}`} lang="rust" />
    <DocTable headers={['Field', 'Type', 'Notes']} rows={[
      ['payer', 'Pubkey', 'The user who initiated the flash loan'],
      ['token_mint', 'Pubkey', 'Use this to confirm which token was borrowed'],
      ['amount', 'u64', 'In native token units (e.g. lamports for SOL, 1e6 for USDC)'],
      ['fee_lamports', 'u64', 'The VAEA fee, already calculated. 2 bps of borrowed amount'],
      ['tier', 'FlashTier', 'SDK = bot, UI = web frontend, Protocol = CPI integration'],
      ['slot_created', 'u64', 'Should match the current slot — used for freshness check'],
      ['version', 'u8', '2 = v2 with security fields, 1 = legacy'],
      [<><Tag>v2</Tag> ix_index</>, 'u8', 'Where begin_flash sits in the TX (0-indexed)'],
      [<><Tag>v2</Tag> gap</>, 'u8', 'Number of IX between begin and end flash'],
      [<><Tag>v2</Tag> num_ix</>, 'u8', 'Total instruction count in the transaction'],
    ]} />

    <h2 id="verify-policy" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>verify_with_policy()</h2>
    <Code code={`pub fn verify_with_policy(
    flash_state: &AccountInfo,
    sysvar_instructions: &AccountInfo,
    policy: &FlashPolicy,
) -> Result<FlashLoan, ProgramError>`} lang="rust" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Same as <code>verify()</code> but additionally enforces a <code>FlashPolicy</code>. Rejects the loan if <code>gap</code>, <code>num_ix</code>, or <code>ix_index</code> exceed the policy limits.
    </p>

    <h2 id="flash-policy" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>FlashPolicy</h2>
    <Code code={`pub struct FlashPolicy {
    pub max_gap: Option<u8>,       // None = no limit
    pub max_ix: Option<u8>,        // None = no limit
    pub max_ix_index: Option<u8>,  // None = no limit
}`} lang="rust" />

    <h2 id="helpers" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Security Helpers</h2>
    <DocTable headers={['Method', 'Returns', 'Description']} rows={[
      [<code>loan.has_security_fields()</code>, 'bool', 'True if version >= 2 (v2 fields available)'],
      [<code>loan.is_simple()</code>, 'bool', 'True if ix_index <= 1 && gap <= 5'],
      [<code>loan.is_suspicious()</code>, 'bool', 'True if num_ix > 15 || gap > 10'],
    ]} />

    <h2 id="errors" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Error Types</h2>
    <DocTable headers={['Error', 'Code', 'Cause', 'Fix']} rows={[
      ['InvalidOwner', '6000', 'flash_state.owner is not the VAEA program', 'Pass the correct FlashState PDA'],
      ['InvalidPDA', '6001', 'PDA seeds don\'t match the expected derivation', 'Derive PDA correctly from payer + token_mint'],
      ['NoBeginFlash', '6002', 'begin_flash instruction not found before current IX', 'Ensure VAEA.begin_flash is in the TX before your IX'],
      ['NoEndFlash', '6003', 'end_flash instruction not found after current IX', 'Ensure VAEA.end_flash is in the TX after your IX'],
      ['InvalidSysvar', '6004', 'sysvar_instructions account is wrong', 'Pass Sysvar1nstructions... as the sysvar account'],
      ['StaleSlot', '6005', 'slot_created doesn\'t match current slot', 'The PDA is from a different transaction — invalid'],
    ]} />

    <h2 id="constants" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Constants</h2>
    <Code code={`// VAEA Program ID
pub const VAEA_PROGRAM_ID: Pubkey = pubkey!("VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b");

// FlashState PDA seeds prefix
pub const FLASH_SEED: &[u8] = b"flash";

// Account sizes
pub const FLASH_STATE_SIZE_V1: usize = 99;   // Legacy
pub const FLASH_STATE_SIZE: usize = 102;     // v2 with security fields

// Source tiers
pub const SOURCE_SDK: u8 = 0;
pub const SOURCE_UI: u8 = 1;
pub const SOURCE_PROTOCOL: u8 = 2;`} lang="rust" />

    <h2 id="costs" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Cost Breakdown</h2>
    <DocTable headers={['Metric', 'Value', 'Notes']} rows={[
      ['CPI consumed', <Tag>0</Tag>, 'PDA read — not a cross-program call'],
      ['Compute Units', '~2,000 CU', 'Owner check + deserialization + sysvar scan'],
      ['Account rent', '~0.001 SOL', 'Reclaimed at end_flash'],
      ['Integration cost', <Tag>Free</Tag>, 'Reading the PDA costs nothing — no fee for protocol developers'],
      ['Flash loan fee (paid by borrower)', '2 bps (0.02%)', 'Charged to the user who borrows, not to the integrating protocol'],
    ]} />
    <Callout type="info">
      <strong>CTX is free for protocol developers.</strong> The 2 bps VAEA fee is paid by the end user who borrows via <code>begin_flash</code>. Your protocol pays nothing to call <code>verify()</code>.
    </Callout>

    <h2 id="use-cases" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Protocol Use Cases</h2>
    <DocTable headers={['Use Case', 'How Your Program Uses CTX']} rows={[
      ['Self-liquidation', 'Verify flash loan before releasing collateral — prevent unauthorized withdrawals'],
      ['Leverage vaults', 'Confirm initial deposit is flash-loaned — enforce atomic rollback on failure'],
      ['Risk gating', 'Read flash.amount to apply different risk parameters during flash loans'],
      ['Atomic rebalancing', 'Compose with Jupiter + AMMs at full CPI depth — impossible with CPI verification'],
      ['Flash mint', 'Verify collateral backing before minting synthetic tokens'],
    ]} />

    <h2 id="faq" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>FAQ</h2>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>Does this work without Anchor?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Yes. The crate depends only on <code>solana-program</code>. Pass two <code>AccountInfo</code> references and call <code>verify()</code>.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>What happens if the user doesn{"'"}t use VAEA?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      If the user borrows directly from Kamino or Marginfi without VAEA, no FlashState PDA is created. <code>verify()</code> will fail with <code>InvalidOwner</code> or <code>NoBeginFlash</code>. Your program decides how to handle that — reject the TX, or proceed without flash loan verification.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>Can I make verification optional?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Yes. You can make the flash_state account optional in your Accounts struct and only call <code>verify()</code> if it{"'"}s present. This lets your instruction work both inside and outside flash loans.
    </p>

    <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 6, marginTop: 20 }}>What if VAEA goes offline?</h3>
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 24, fontSize: '0.88rem' }}>
      The VAEA on-chain program is immutable (no upgrade authority post-mainnet). <code>verify()</code> only reads on-chain data. It has zero dependency on VAEA{"'"}s backend servers, API, or Smart Router. The verification is fully decentralized.
    </p>

    <Callout type="tip">Need help integrating? Join the <a href="https://discord.gg/Ttp3epNM" style={{color:'var(--emerald)'}}>Discord</a> and ask in #protocol-integrations.</Callout>
  </>);
}
