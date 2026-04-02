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
) -> Result<FlashContext, ProgramError>`} lang="rust" />
    <p style={{ color: 'var(--text-2)', lineHeight: 1.8, marginBottom: 16, fontSize: '0.88rem' }}>
      Validates the flash loan context. Returns <code>FlashContext</code> on success, or a <code>ProgramError</code> if any check fails.
    </p>
    <DocTable headers={['Parameter', 'Type', 'Description']} rows={[
      ['flash_state', <code>{'&AccountInfo'}</code>, 'The VAEA FlashState PDA — must be owned by the VAEA program'],
      ['sysvar_instructions', <code>{'&AccountInfo'}</code>, 'The instructions sysvar (Sysvar1nstructions...)'],
    ]} />

    <h2 id="flash-context" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>FlashContext</h2>
    <Code code={`pub struct FlashContext {
    pub amount: u64,           // Borrowed amount (native units)
    pub token_mint: Pubkey,    // Token mint address
    pub fee: u64,              // VAEA fee (native units)
    pub payer: Pubkey,         // Borrower's public key
    pub source_tier: u8,       // 0=SDK, 1=UI, 2=Protocol
    pub slot_created: u64,     // Slot when loan began
}`} lang="rust" />
    <DocTable headers={['Field', 'Type', 'Notes']} rows={[
      ['amount', 'u64', 'In native token units (e.g. lamports for SOL, 1e6 for USDC)'],
      ['token_mint', 'Pubkey', 'Use this to confirm which token was borrowed'],
      ['fee', 'u64', 'The VAEA fee, already calculated. 2 bps of borrowed amount'],
      ['payer', 'Pubkey', 'The user who initiated the flash loan'],
      ['source_tier', 'u8', '0 = SDK bot, 1 = web UI, 2 = protocol-level CPI'],
      ['slot_created', 'u64', 'Should match the current slot — used for freshness check'],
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
pub const VAEA_PROGRAM_ID: Pubkey = pubkey!("HoYiwkNB7a3gmZXEkTqLkborNDc976vKEUAzBm8YpK5E");

// FlashState PDA seeds prefix
pub const FLASH_SEED: &[u8] = b"flash";

// Account size
pub const FLASH_STATE_SIZE: usize = 99;

// Source tiers
pub const SOURCE_SDK: u8 = 0;
pub const SOURCE_UI: u8 = 1;
pub const SOURCE_PROTOCOL: u8 = 2;`} lang="rust" />

    <h2 id="costs" style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: 10, marginTop: 40, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>Cost Breakdown</h2>
    <DocTable headers={['Metric', 'Value', 'Notes']} rows={[
      ['CPI consumed', <Tag>0</Tag>, 'PDA read — not a cross-program call'],
      ['Compute Units', '~2,000 CU', 'Owner check + deserialization + sysvar scan'],
      ['Account rent', '~0.001 SOL', 'Reclaimed at end_flash'],
      ['VAEA fee', '2 bps (0.02%)', 'Flat rate for all tiers'],
    ]} />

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
