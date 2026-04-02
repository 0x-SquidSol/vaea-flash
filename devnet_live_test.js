/**
 * VAEA Flash — Comprehensive Devnet Live Tests
 * ═══════════════════════════════════════════════════════════
 * Tests all program instructions against the real deployed program on devnet.
 * Covers: init, flash loans, fee validation, attack vectors, authority
 * protection, tier system, pause/unpause, withdraw, and sequential ops.
 *
 * Usage:  node devnet_live_test.js
 * Prereq: solana config set --url devnet
 *         Payer wallet with >= 1 SOL devnet balance
 */

const { Connection, Keypair, PublicKey, Transaction, TransactionInstruction, SystemProgram, SYSVAR_INSTRUCTIONS_PUBKEY, sendAndConfirmTransaction } = require('@solana/web3.js');
const fs = require('fs');
const crypto = require('crypto');

// ═══════════════════════════════════════════════════════════
//  Config
// ═══════════════════════════════════════════════════════════

const PROGRAM_ID = new PublicKey('VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b');
const RPC_URL = 'https://api.devnet.solana.com';
const connection = new Connection(RPC_URL, 'confirmed');

// Load local keypair
const keypairData = JSON.parse(fs.readFileSync(
  process.env.HOME + '/.config/solana/id.json', 'utf-8'
));
const payer = Keypair.fromSecretKey(Uint8Array.from(keypairData));

console.log('');
console.log('╔═══════════════════════════════════════════════════════════╗');
console.log('║         VAEA Flash — Devnet Live Test Suite              ║');
console.log('║         Post-Audit Hardening Verification                ║');
console.log('╚═══════════════════════════════════════════════════════════╝');
console.log(`  Program:  ${PROGRAM_ID.toBase58()}`);
console.log(`  Payer:    ${payer.publicKey.toBase58()}`);
console.log(`  RPC:      ${RPC_URL}`);
console.log('');

// ═══════════════════════════════════════════════════════════
//  Helpers
// ═══════════════════════════════════════════════════════════

function anchorDisc(name) {
  const hash = crypto.createHash('sha256').update(`global:${name}`).digest();
  return hash.subarray(0, 8);
}

function findPDA(seeds) {
  return PublicKey.findProgramAddressSync(seeds, PROGRAM_ID);
}

const SOL_MINT = new PublicKey('So11111111111111111111111111111111111111112');
const [configPDA] = findPDA([Buffer.from('config')]);
const [feeVaultPDA] = findPDA([Buffer.from('fee_vault')]);

function flashPDA(payerKey, tokenMint) {
  return findPDA([Buffer.from('flash'), payerKey.toBuffer(), tokenMint.toBuffer()])[0];
}

console.log(`  Config:   ${configPDA.toBase58()}`);
console.log(`  Vault:    ${feeVaultPDA.toBase58()}`);
console.log('');

// ── Instruction Data Builders ──────────────────────────────

function initConfigData(feeBps, uiFeeBps) {
  const disc = anchorDisc('init_config');
  const buf = Buffer.alloc(12);
  disc.copy(buf, 0);
  buf.writeUInt16LE(feeBps, 8);
  buf.writeUInt16LE(uiFeeBps, 10);
  return buf;
}

function beginFlashData(tokenMint, amount, feeLamports, sourceTier = 0) {
  const disc = anchorDisc('begin_flash');
  const buf = Buffer.alloc(8 + 32 + 8 + 8 + 1);
  disc.copy(buf, 0);
  tokenMint.toBuffer().copy(buf, 8);
  buf.writeBigUInt64LE(BigInt(amount), 40);
  buf.writeBigUInt64LE(BigInt(feeLamports), 48);
  buf[56] = sourceTier;
  return buf;
}

function endFlashData(amountRepaid) {
  const disc = anchorDisc('end_flash');
  const buf = Buffer.alloc(16);
  disc.copy(buf, 0);
  buf.writeBigUInt64LE(BigInt(amountRepaid), 8);
  return buf;
}

function updateConfigData({ newAuthority, newFeeBps, newUiFeeBps, newPaused } = {}) {
  const disc = anchorDisc('update_config');
  const parts = [disc];

  // new_authority: Option<Pubkey>
  if (newAuthority) {
    parts.push(Buffer.from([1]));
    parts.push(newAuthority.toBuffer());
  } else {
    parts.push(Buffer.from([0]));
  }

  // new_fee_bps: Option<u16>
  if (newFeeBps !== undefined) {
    const buf = Buffer.alloc(3);
    buf[0] = 1;
    buf.writeUInt16LE(newFeeBps, 1);
    parts.push(buf);
  } else {
    parts.push(Buffer.from([0]));
  }

  // new_ui_fee_bps: Option<u16>
  if (newUiFeeBps !== undefined) {
    const buf = Buffer.alloc(3);
    buf[0] = 1;
    buf.writeUInt16LE(newUiFeeBps, 1);
    parts.push(buf);
  } else {
    parts.push(Buffer.from([0]));
  }

  // new_paused: Option<bool>
  if (newPaused !== undefined) {
    parts.push(Buffer.from([1, newPaused ? 1 : 0]));
  } else {
    parts.push(Buffer.from([0]));
  }

  return Buffer.concat(parts);
}

function withdrawFeesData(amount) {
  const disc = anchorDisc('withdraw_fees');
  const buf = Buffer.alloc(16);
  disc.copy(buf, 0);
  buf.writeBigUInt64LE(BigInt(amount), 8);
  return buf;
}

// ── IX Builders ──────────────────────────────────────────

function beginFlashIx(payerKey, tokenMint, amount, fee, tier = 0) {
  const flash = flashPDA(payerKey, tokenMint);
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: payerKey, isSigner: true, isWritable: true },
      { pubkey: flash, isSigner: false, isWritable: true },
      { pubkey: configPDA, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: beginFlashData(tokenMint, amount, fee, tier),
  });
}

function endFlashIx(payerKey, tokenMint) {
  const flash = flashPDA(payerKey, tokenMint);
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: payerKey, isSigner: true, isWritable: true },
      { pubkey: flash, isSigner: false, isWritable: true },
      { pubkey: feeVaultPDA, isSigner: false, isWritable: true },
      { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: endFlashData(0),
  });
}

function updateConfigIx(authorityKey, opts) {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: configPDA, isSigner: false, isWritable: true },
      { pubkey: authorityKey, isSigner: true, isWritable: true },
    ],
    data: updateConfigData(opts),
  });
}

function withdrawFeesIx(authorityKey, amount) {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: configPDA, isSigner: false, isWritable: true },
      { pubkey: authorityKey, isSigner: true, isWritable: true },
      { pubkey: feeVaultPDA, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: withdrawFeesData(amount),
  });
}

// ── Flash shortcut ──────────────────────────────────────

async function execFlash(payerKp, tokenMint, amount, fee, tier = 0, middleIxs = []) {
  const bix = beginFlashIx(payerKp.publicKey, tokenMint, amount, fee, tier);
  const eix = endFlashIx(payerKp.publicKey, tokenMint);
  const ixs = [bix, ...middleIxs, eix];
  const tx = new Transaction().add(...ixs);
  return sendAndConfirmTransaction(connection, tx, [payerKp]);
}

function minFee(amount, feeBps) {
  return Math.max(Math.floor(Number(BigInt(amount) * BigInt(feeBps) / 10000n)), 1);
}

// ── Test Runner ──────────────────────────────────────────

let passed = 0;
let failed = 0;
let skipped = 0;

async function test(name, fn) {
  process.stdout.write(`  ${name}... `);
  try {
    const result = await fn();
    if (result === 'SKIP') {
      console.log('⏭️  SKIP');
      skipped++;
    } else {
      console.log('✅ PASS');
      passed++;
    }
  } catch (e) {
    console.log(`❌ FAIL: ${e.message?.substring(0, 120)}`);
    failed++;
  }
}

async function testExpectFail(name, fn) {
  process.stdout.write(`  ${name}... `);
  try {
    await fn();
    console.log('❌ FAIL (should have thrown)');
    failed++;
  } catch (e) {
    console.log('✅ PASS (correctly rejected)');
    passed++;
  }
}

// ═══════════════════════════════════════════════════════════
//  TESTS
// ═══════════════════════════════════════════════════════════

async function runTests() {
  const balance = await connection.getBalance(payer.publicKey);
  console.log(`  Balance:  ${(balance / 1e9).toFixed(4)} SOL`);
  console.log('');

  const FEE_BPS = 2;
  const AMOUNT = 10_000_000; // 0.01 SOL
  const FEE = 2_000_000;    // Large enough for rent-exempt on first vault creation

  // ─────────────────────────────────────────────────────────
  // GROUP 1: init_config
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 1: init_config ─────────────────────────────────┐');

  await test('1.1 Init config (fee=2bps, ui_fee=2bps)', async () => {
    // Check if already initialized
    const existing = await connection.getAccountInfo(configPDA);
    if (existing) return 'SKIP'; // Already initialized
    const ix = new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [
        { pubkey: payer.publicKey, isSigner: true, isWritable: true },
        { pubkey: configPDA, isSigner: false, isWritable: true },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
      data: initConfigData(FEE_BPS, FEE_BPS),
    });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await test('1.2 Config PDA exists & owned by program', async () => {
    const acc = await connection.getAccountInfo(configPDA);
    if (!acc) throw new Error('Config PDA not found');
    if (!acc.owner.equals(PROGRAM_ID)) throw new Error(`Wrong owner: ${acc.owner}`);
  });

  await testExpectFail('1.3 Double init rejected', async () => {
    const ix = new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [
        { pubkey: payer.publicKey, isSigner: true, isWritable: true },
        { pubkey: configPDA, isSigner: false, isWritable: true },
        { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      ],
      data: initConfigData(FEE_BPS, FEE_BPS),
    });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 2: Atomic Flash Loan (begin + end)
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 2: Atomic Flash Loan ───────────────────────────┐');

  await test('2.1 begin_flash + end_flash (tier=SDK)', async () => {
    const sig = await execFlash(payer, SOL_MINT, AMOUNT, FEE, 0);
    console.log(`(sig: ${sig.substring(0, 16)}…)`);
  });

  await test('2.2 Fee vault received fee', async () => {
    const acc = await connection.getAccountInfo(feeVaultPDA);
    if (!acc) throw new Error('Fee vault not found');
    if (acc.lamports < FEE) throw new Error(`Vault: ${acc.lamports} < expected ${FEE}`);
    console.log(`(vault: ${acc.lamports} lamports)`);
  });

  await test('2.3 Flash state PDA was closed (ephemeral)', async () => {
    const flash = flashPDA(payer.publicKey, SOL_MINT);
    const acc = await connection.getAccountInfo(flash);
    if (acc !== null) throw new Error('Flash state should be closed after end_flash');
  });

  await test('2.4 Sandwich: begin → user IX → end', async () => {
    // Simulate user arbitrage between begin and end
    const dummyIx = SystemProgram.transfer({
      fromPubkey: payer.publicKey,
      toPubkey: payer.publicKey,
      lamports: 0,
    });
    await execFlash(payer, SOL_MINT, 50_000_000, FEE, 0, [dummyIx]);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 3: Fee Validation & Attack Vectors
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 3: Fee Validation & Attacks ────────────────────┐');

  await testExpectFail('3.1 ATK: fee=0 on 0.01 SOL → FeeMismatch', async () => {
    await execFlash(payer, SOL_MINT, AMOUNT, 0, 0);
  });

  await testExpectFail('3.2 ATK: fee=1 on 10 SOL → below min_fee', async () => {
    await execFlash(payer, SOL_MINT, 10_000_000_000, 1, 0);
  });

  await testExpectFail('3.3 ATK: amount=0 → ZeroAmount', async () => {
    await execFlash(payer, SOL_MINT, 0, 0, 0);
  });

  await testExpectFail('3.4 ATK: begin_flash without end_flash', async () => {
    const bix = beginFlashIx(payer.publicKey, SOL_MINT, AMOUNT, FEE, 0);
    const tx = new Transaction().add(bix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await testExpectFail('3.5 ATK: invalid tier=3 → InvalidTier', async () => {
    await execFlash(payer, SOL_MINT, AMOUNT, FEE, 3);
  });

  await testExpectFail('3.6 ATK: invalid tier=255 → InvalidTier', async () => {
    await execFlash(payer, SOL_MINT, AMOUNT, FEE, 255);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 4: Unified Tier System (all tiers = same fee_bps)
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 4: Unified Tier Pricing ────────────────────────┐');

  const tierAmount = 100_000_000; // 0.1 SOL
  const tierFee = Math.max(minFee(tierAmount, FEE_BPS), FEE); // ensure >= rent-exempt

  await test('4.1 Tier 0 (SDK) — pays fee_bps', async () => {
    // Use unique mint per tier to avoid PDA collision
    const mint0 = new PublicKey('So11111111111111111111111111111111111111112');
    await execFlash(payer, mint0, tierAmount, tierFee, 0);
  });

  await test('4.2 Tier 1 (UI) — pays SAME fee_bps', async () => {
    // Different "token" to get different PDA
    const mint1 = Keypair.generate().publicKey;
    await execFlash(payer, mint1, tierAmount, tierFee, 1);
  });

  await test('4.3 Tier 2 (Protocol) — pays SAME fee (no free lunch)', async () => {
    const mint2 = Keypair.generate().publicKey;
    await execFlash(payer, mint2, tierAmount, tierFee, 2);
  });

  await testExpectFail('4.4 ATK: Tier 2 with fee=1 → rejected (no free protocol)', async () => {
    const mint3 = Keypair.generate().publicKey;
    await execFlash(payer, mint3, tierAmount, 1, 2);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 5: Config Management & Fee Bounds
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 5: Config Management & Fee Bounds ──────────────┐');

  await test('5.1 Update fee: 2 → 10 bps', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: 10 });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await test('5.2 Flash with new fee (10 bps)', async () => {
    const newFee = Math.max(minFee(AMOUNT, 10), FEE);
    await execFlash(payer, SOL_MINT, AMOUNT, newFee, 0);
  });

  await test('5.3 Restore fee to 2 bps', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: FEE_BPS });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await testExpectFail('5.4 ATK: fee > MAX (501 bps) → rejected', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: 501 });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await testExpectFail('5.5 ATK: fee = 0 bps → rejected (MIN_FEE_BPS=1)', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: 0 });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await test('5.6 Fee = 1 bps (MIN) → accepted', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: 1 });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await test('5.7 Fee = 500 bps (MAX) → accepted', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: 500 });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await test('5.8 Restore fee to 2 bps', async () => {
    const ix = updateConfigIx(payer.publicKey, { newFeeBps: FEE_BPS });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 6: Authority Protection (Audit M-1)
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 6: Authority Protection ────────────────────────┐');

  await testExpectFail('6.1 ATK: Transfer authority to zero address → blocked', async () => {
    const ix = updateConfigIx(payer.publicKey, { newAuthority: PublicKey.default });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await testExpectFail('6.2 ATK: Non-authority update_config → Unauthorized', async () => {
    const fakeWallet = Keypair.generate();
    // Fund fake wallet for TX fee
    const fundIx = SystemProgram.transfer({
      fromPubkey: payer.publicKey,
      toPubkey: fakeWallet.publicKey,
      lamports: 50_000_000,
    });
    const fundTx = new Transaction().add(fundIx);
    await sendAndConfirmTransaction(connection, fundTx, [payer]);

    const ix = updateConfigIx(fakeWallet.publicKey, { newFeeBps: 100 });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [fakeWallet]);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 7: Pause / Unpause
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 7: Pause Mechanism ─────────────────────────────┐');

  await test('7.1 Pause the program', async () => {
    const ix = updateConfigIx(payer.publicKey, { newPaused: true });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await testExpectFail('7.2 Flash loan rejected when paused', async () => {
    await execFlash(payer, SOL_MINT, AMOUNT, FEE, 0);
  });

  await test('7.3 Unpause the program', async () => {
    const ix = updateConfigIx(payer.publicKey, { newPaused: false });
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  await test('7.4 Flash loan works after unpause', async () => {
    await execFlash(payer, SOL_MINT, AMOUNT, FEE, 0);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 8: Withdraw Fees
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 8: Withdraw Fees ───────────────────────────────┐');

  await test('8.1 Check vault balance', async () => {
    const acc = await connection.getAccountInfo(feeVaultPDA);
    console.log(`(vault: ${acc ? acc.lamports : 0} lamports)`);
  });

  await test('8.2 Withdraw fees (authority)', async () => {
    const acc = await connection.getAccountInfo(feeVaultPDA);
    if (!acc) throw new Error('No vault');
    const withdrawable = acc.lamports - 890880; // keep rent-exempt
    if (withdrawable <= 0) { console.log('(nothing to withdraw)'); return; }
    const ix = withdrawFeesIx(payer.publicKey, withdrawable);
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
    console.log(`(withdrew ${withdrawable} lamports)`);
  });

  await testExpectFail('8.3 ATK: Non-authority withdraw → Unauthorized', async () => {
    const fakeWallet = Keypair.generate();
    const fundIx = SystemProgram.transfer({
      fromPubkey: payer.publicKey,
      toPubkey: fakeWallet.publicKey,
      lamports: 50_000_000,
    });
    const fundTx = new Transaction().add(fundIx);
    await sendAndConfirmTransaction(connection, fundTx, [payer]);

    const ix = withdrawFeesIx(fakeWallet.publicKey, 1000);
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [fakeWallet]);
  });

  await testExpectFail('8.4 ATK: Withdraw more than available → rejected', async () => {
    const ix = withdrawFeesIx(payer.publicKey, 999_999_999_999);
    const tx = new Transaction().add(ix);
    await sendAndConfirmTransaction(connection, tx, [payer]);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 9: Sequential Flash Loans
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 9: Sequential Flash Loans ──────────────────────┐');

  for (let i = 0; i < 3; i++) {
    await test(`9.${i + 1} Flash loan #${i + 1} (${(AMOUNT * (i + 1)) / 1e9} SOL)`, async () => {
      const amount = AMOUNT * (i + 1);
      const fee = Math.max(minFee(amount, FEE_BPS), FEE);
      await execFlash(payer, SOL_MINT, amount, fee, 0);
    });
  }

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ─────────────────────────────────────────────────────────
  // GROUP 10: Multi-Token Flash Loans
  // ─────────────────────────────────────────────────────────
  console.log('┌─ GROUP 10: Multi-Token Parallel ───────────────────────┐');

  await test('10.1 Flash loan with random token mint A', async () => {
    const mintA = Keypair.generate().publicKey;
    await execFlash(payer, mintA, AMOUNT, FEE, 0);
  });

  await test('10.2 Flash loan with random token mint B', async () => {
    const mintB = Keypair.generate().publicKey;
    await execFlash(payer, mintB, AMOUNT, FEE, 1);
  });

  await test('10.3 Flash loan with random token mint C (tier=Protocol)', async () => {
    const mintC = Keypair.generate().publicKey;
    await execFlash(payer, mintC, AMOUNT, FEE, 2);
  });

  console.log('└───────────────────────────────────────────────────────┘');
  console.log('');

  // ═══════════════════════════════════════════════════════════
  //  Final Report
  // ═══════════════════════════════════════════════════════════

  const finalBalance = await connection.getBalance(payer.publicKey);
  const vaultAcc = await connection.getAccountInfo(feeVaultPDA);
  const solSpent = ((balance - finalBalance) / 1e9).toFixed(6);

  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log(`║  RESULTS: ${String(passed).padStart(2)} passed | ${String(failed).padStart(2)} failed | ${String(skipped).padStart(2)} skipped`);
  console.log(`║  Total:   ${passed + failed + skipped} tests`);
  console.log('╠═══════════════════════════════════════════════════════════╣');
  console.log(`║  Balance: ${(finalBalance / 1e9).toFixed(4)} SOL (spent ${solSpent} SOL)`);
  console.log(`║  Vault:   ${vaultAcc ? vaultAcc.lamports : 0} lamports`);
  console.log('╚═══════════════════════════════════════════════════════════╝');

  if (failed > 0) process.exit(1);
}

runTests().catch(e => {
  console.error('Fatal:', e);
  process.exit(1);
});
