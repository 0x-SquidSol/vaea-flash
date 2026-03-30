import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { VaeaFlash } from "../target/types/vaea_flash";
import { expect } from "chai";
import {
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";

describe("vaea_flash v2 — Zero-CPI Standard", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.VaeaFlash as Program<VaeaFlash>;
  // Use the provider wallet as admin (matches deployer key in non-testing builds)
  const admin = (provider.wallet as anchor.Wallet).payer;
  const user = Keypair.generate();

  // Fee config: SDK=2bps, UI=3bps, Protocol=5bps
  const FEE_BPS_SDK = 2;
  const FEE_BPS_UI = 3;
  const FEE_BPS_CPI = 5;

  // PDAs
  let configPda: PublicKey;
  let feeVaultPda: PublicKey;

  before(async () => {
    [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("config")],
      program.programId,
    );
    [feeVaultPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("fee_vault")],
      program.programId,
    );

    // Airdrop SOL to user
    const sig = await provider.connection.requestAirdrop(
      user.publicKey,
      10 * anchor.web3.LAMPORTS_PER_SOL,
    );
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({
      blockhash: bh.blockhash,
      lastValidBlockHeight: bh.lastValidBlockHeight,
      signature: sig,
    });

    // Pre-fund fee_vault PDA for rent exemption
    // fee_vault is a plain PDA (no data), needs ~890k lamports for rent
    const rentExempt = await provider.connection.getMinimumBalanceForRentExemption(0);
    const fundTx = new anchor.web3.Transaction().add(
      SystemProgram.transfer({
        fromPubkey: admin.publicKey,
        toPubkey: feeVaultPda,
        lamports: rentExempt,
      }),
    );
    await provider.sendAndConfirm(fundTx, [admin]);
  });

  // ═══════════════════════════════════════════════════════════
  //  Config Tests
  // ═══════════════════════════════════════════════════════════

  it("Initializes config with 3-tier fees (SDK=2, UI=3, CPI=5)", async () => {
    await program.methods
      .initConfig(FEE_BPS_SDK, FEE_BPS_UI, FEE_BPS_CPI)
      .accounts({
        authority: admin.publicKey,
      } as any)
      .signers([admin])
      .rpc();

    const config = await program.account.config.fetch(configPda);
    expect(config.feeBps).to.equal(FEE_BPS_SDK);
    expect(config.uiFeeBps).to.equal(FEE_BPS_UI);
    expect(config.cpiFeeBps).to.equal(FEE_BPS_CPI);
    expect(config.paused).to.equal(false);
    expect(config.authority.toBase58()).to.equal(admin.publicKey.toBase58());
  });

  it("Updates cpi_fee_bps independently", async () => {
    await program.methods
      .updateConfig(
        null, // new_authority
        null, // new_fee_bps
        null, // new_ui_fee_bps
        7,    // new_cpi_fee_bps → 7 bps
        null, // new_paused
      )
      .accounts({
        authority: admin.publicKey,
      } as any)
      .signers([admin])
      .rpc();

    const config = await program.account.config.fetch(configPda);
    expect(config.cpiFeeBps).to.equal(7);
    expect(config.feeBps).to.equal(FEE_BPS_SDK);
    expect(config.uiFeeBps).to.equal(FEE_BPS_UI);

    // Reset back
    await program.methods
      .updateConfig(null, null, null, FEE_BPS_CPI, null)
      .accounts({ authority: admin.publicKey } as any)
      .signers([admin])
      .rpc();
  });

  it("Rejects cpi_fee_bps > 500 (MAX_FEE_BPS)", async () => {
    try {
      await program.methods
        .updateConfig(null, null, null, 501, null)
        .accounts({ authority: admin.publicKey } as any)
        .signers([admin])
        .rpc();
      expect.fail("Should have thrown");
    } catch (err: any) {
      expect(err.toString()).to.include("FeeMismatch");
    }
  });

  // ═══════════════════════════════════════════════════════════
  //  Flash Loan Tests — source_tier + slot_created
  // ═══════════════════════════════════════════════════════════

  async function buildFlashLoanTx(
    payer: Keypair,
    tokenMint: PublicKey,
    amount: anchor.BN,
    feeLamports: anchor.BN,
    sourceTier: number,
  ): Promise<VersionedTransaction> {
    const [flashStatePda] = PublicKey.findProgramAddressSync(
      [Buffer.from("flash"), payer.publicKey.toBuffer(), tokenMint.toBuffer()],
      program.programId,
    );

    const beginIx = await program.methods
      .beginFlash(tokenMint, amount, feeLamports, sourceTier)
      .accounts({
        payer: payer.publicKey,
        sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY,
      } as any)
      .instruction();

    const endIx = await program.methods
      .endFlash(amount)
      .accounts({
        payer: payer.publicKey,
        flashState: flashStatePda,
        feeVault: feeVaultPda,
        sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY,
      } as any)
      .instruction();

    const { blockhash } = await provider.connection.getLatestBlockhash();

    const message = new TransactionMessage({
      payerKey: payer.publicKey,
      recentBlockhash: blockhash,
      instructions: [beginIx, endIx],
    }).compileToV0Message();

    const tx = new VersionedTransaction(message);
    tx.sign([payer]);
    return tx;
  }

  const testMint = Keypair.generate().publicKey;

  it("Flash loan with source_tier=0 (SDK, 2bps)", async () => {
    const amount = new anchor.BN(1_000_000_000);
    const fee = new anchor.BN(200_000);

    const tx = await buildFlashLoanTx(user, testMint, amount, fee, 0);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({
      blockhash: bh.blockhash,
      lastValidBlockHeight: bh.lastValidBlockHeight,
      signature: sig,
    });

    const vaultBalance = await provider.connection.getBalance(feeVaultPda);
    expect(vaultBalance).to.be.greaterThanOrEqual(200_000);
  });

  const testMint2 = Keypair.generate().publicKey;

  it("Flash loan with source_tier=1 (UI, 3bps)", async () => {
    const amount = new anchor.BN(1_000_000_000);
    const fee = new anchor.BN(300_000);

    const tx = await buildFlashLoanTx(user, testMint2, amount, fee, 1);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({
      blockhash: bh.blockhash,
      lastValidBlockHeight: bh.lastValidBlockHeight,
      signature: sig,
    });
  });

  const testMint3 = Keypair.generate().publicKey;

  it("Flash loan with source_tier=2 (Protocol, 5bps)", async () => {
    const amount = new anchor.BN(1_000_000_000);
    const fee = new anchor.BN(500_000);

    const tx = await buildFlashLoanTx(user, testMint3, amount, fee, 2);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({
      blockhash: bh.blockhash,
      lastValidBlockHeight: bh.lastValidBlockHeight,
      signature: sig,
    });
  });

  it("Rejects invalid source_tier=3", async () => {
    const amount = new anchor.BN(1_000_000_000);
    const fee = new anchor.BN(500_000);
    const badMint = Keypair.generate().publicKey;

    try {
      const tx = await buildFlashLoanTx(user, badMint, amount, fee, 3);
      await provider.connection.sendTransaction(tx);
      expect.fail("Should have thrown");
    } catch (err: any) {
      // Simulation will fail with InvalidTier or a program error
      expect(err.toString()).to.satisfy((s: string) =>
        s.includes("InvalidTier") || s.includes("custom program error")
      );
    }
  });

  it("Rejects fee too low for selected tier", async () => {
    const amount = new anchor.BN(1_000_000_000);
    const lowFee = new anchor.BN(100_000); // 1 bps < 2 bps SDK
    const badMint = Keypair.generate().publicKey;

    try {
      const tx = await buildFlashLoanTx(user, badMint, amount, lowFee, 0);
      await provider.connection.sendTransaction(tx);
      expect.fail("Should have thrown");
    } catch (err: any) {
      expect(err.toString()).to.satisfy((s: string) =>
        s.includes("FeeMismatch") || s.includes("custom program error")
      );
    }
  });

  // ═══════════════════════════════════════════════════════════
  //  begin_flash without end_flash (Sysvar Introspection)
  // ═══════════════════════════════════════════════════════════

  it("Rejects begin_flash WITHOUT end_flash (MissingEndFlash)", async () => {
    const mint = Keypair.generate().publicKey;
    const amount = new anchor.BN(1_000_000_000);
    const fee = new anchor.BN(200_000);

    const beginIx = await program.methods
      .beginFlash(mint, amount, fee, 0)
      .accounts({
        payer: user.publicKey,
        sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY,
      } as any)
      .instruction();

    const { blockhash } = await provider.connection.getLatestBlockhash();
    const message = new TransactionMessage({
      payerKey: user.publicKey,
      recentBlockhash: blockhash,
      instructions: [beginIx], // No end_flash!
    }).compileToV0Message();
    const tx = new VersionedTransaction(message);
    tx.sign([user]);

    try {
      await provider.connection.sendTransaction(tx);
      expect.fail("Should reject missing end_flash");
    } catch (err: any) {
      expect(err.toString()).to.satisfy((s: string) =>
        s.includes("MissingEndFlash") || s.includes("custom program error")
      );
    }
  });

  // ═══════════════════════════════════════════════════════════
  //  Fee Accounting — exact amounts
  // ═══════════════════════════════════════════════════════════

  it("Exact fee lands in fee_vault", async () => {
    const before = await provider.connection.getBalance(feeVaultPda);
    const feeAmount = 777_777;
    const m = Keypair.generate().publicKey;

    const tx = await buildFlashLoanTx(user, m, new anchor.BN(1_000_000_000), new anchor.BN(feeAmount), 0);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig });

    const after = await provider.connection.getBalance(feeVaultPda);
    expect(after - before).to.equal(feeAmount);
  });

  it("Multiple flash loans accumulate fees", async () => {
    const before = await provider.connection.getBalance(feeVaultPda);

    const m1 = Keypair.generate().publicKey;
    const m2 = Keypair.generate().publicKey;
    const tx1 = await buildFlashLoanTx(user, m1, new anchor.BN(1e9), new anchor.BN(200_000), 0);
    const sig1 = await provider.connection.sendTransaction(tx1);
    let bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig1 });

    const tx2 = await buildFlashLoanTx(user, m2, new anchor.BN(1e9), new anchor.BN(300_000), 1);
    const sig2 = await provider.connection.sendTransaction(tx2);
    bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig2 });

    const after = await provider.connection.getBalance(feeVaultPda);
    expect(after - before).to.equal(500_000);
  });

  // ═══════════════════════════════════════════════════════════
  //  Multi-Token Atomic (nested sandwich)
  // ═══════════════════════════════════════════════════════════

  it("2-token atomic flash loan", async () => {
    const mintA = Keypair.generate().publicKey;
    const mintB = Keypair.generate().publicKey;

    const [pdaA] = PublicKey.findProgramAddressSync(
      [Buffer.from("flash"), user.publicKey.toBuffer(), mintA.toBuffer()], program.programId);
    const [pdaB] = PublicKey.findProgramAddressSync(
      [Buffer.from("flash"), user.publicKey.toBuffer(), mintB.toBuffer()], program.programId);

    const beginA = await program.methods.beginFlash(mintA, new anchor.BN(1e9), new anchor.BN(200_000), 0)
      .accounts({ payer: user.publicKey, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
    const beginB = await program.methods.beginFlash(mintB, new anchor.BN(2e9), new anchor.BN(400_000), 0)
      .accounts({ payer: user.publicKey, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
    const endB = await program.methods.endFlash(new anchor.BN(2e9))
      .accounts({ payer: user.publicKey, flashState: pdaB, feeVault: feeVaultPda, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
    const endA = await program.methods.endFlash(new anchor.BN(1e9))
      .accounts({ payer: user.publicKey, flashState: pdaA, feeVault: feeVaultPda, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();

    const { blockhash } = await provider.connection.getLatestBlockhash();
    const message = new TransactionMessage({
      payerKey: user.publicKey, recentBlockhash: blockhash,
      instructions: [beginA, beginB, endB, endA], // nested: A wraps B
    }).compileToV0Message();
    const tx = new VersionedTransaction(message);
    tx.sign([user]);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig });
  });

  it("Rejects duplicate mint in multi-token (PDA collision)", async () => {
    const sameMint = Keypair.generate().publicKey;
    try {
      const [pda] = PublicKey.findProgramAddressSync(
        [Buffer.from("flash"), user.publicKey.toBuffer(), sameMint.toBuffer()], program.programId);
      const b1 = await program.methods.beginFlash(sameMint, new anchor.BN(1e9), new anchor.BN(200_000), 0)
        .accounts({ payer: user.publicKey, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
      const b2 = await program.methods.beginFlash(sameMint, new anchor.BN(5e8), new anchor.BN(100_000), 0)
        .accounts({ payer: user.publicKey, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
      const e1 = await program.methods.endFlash(new anchor.BN(5e8))
        .accounts({ payer: user.publicKey, flashState: pda, feeVault: feeVaultPda, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
      const e2 = await program.methods.endFlash(new anchor.BN(1e9))
        .accounts({ payer: user.publicKey, flashState: pda, feeVault: feeVaultPda, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();

      const { blockhash } = await provider.connection.getLatestBlockhash();
      const msg = new TransactionMessage({
        payerKey: user.publicKey, recentBlockhash: blockhash,
        instructions: [b1, b2, e2, e1],
      }).compileToV0Message();
      const tx = new VersionedTransaction(msg);
      tx.sign([user]);
      await provider.connection.sendTransaction(tx);
      expect.fail("Should reject duplicate PDA");
    } catch (err: any) {
      expect(err.toString()).to.include("custom program error");
    }
  });

  // ═══════════════════════════════════════════════════════════
  //  Composability — user IXs between begin/end
  // ═══════════════════════════════════════════════════════════

  it("Flash loan with user IX between begin/end", async () => {
    const m = Keypair.generate().publicKey;
    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("flash"), user.publicKey.toBuffer(), m.toBuffer()], program.programId);

    const beginIx = await program.methods.beginFlash(m, new anchor.BN(1e9), new anchor.BN(200_000), 0)
      .accounts({ payer: user.publicKey, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();
    const userIx = SystemProgram.transfer({ fromPubkey: user.publicKey, toPubkey: user.publicKey, lamports: 1 });
    const endIx = await program.methods.endFlash(new anchor.BN(1e9))
      .accounts({ payer: user.publicKey, flashState: pda, feeVault: feeVaultPda, sysvarInstructions: SYSVAR_INSTRUCTIONS_PUBKEY } as any).instruction();

    const { blockhash } = await provider.connection.getLatestBlockhash();
    const msg = new TransactionMessage({
      payerKey: user.publicKey, recentBlockhash: blockhash,
      instructions: [beginIx, userIx, endIx],
    }).compileToV0Message();
    const tx = new VersionedTransaction(msg);
    tx.sign([user]);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig });
  });

  // ═══════════════════════════════════════════════════════════
  //  Isolation — PDA reuse + different users
  // ═══════════════════════════════════════════════════════════

  const user3 = Keypair.generate();

  it("Same user reuses PDA after close (sequential)", async () => {
    // Airdrop to user3
    const sig = await provider.connection.requestAirdrop(user3.publicKey, 5 * anchor.web3.LAMPORTS_PER_SOL);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig });

    const m = Keypair.generate().publicKey;
    // Run 3 times with same mint — PDA closes and re-opens each time
    for (let i = 0; i < 3; i++) {
      const tx = await buildFlashLoanTx(user3, m, new anchor.BN(1e9), new anchor.BN(200_000), 0);
      const s = await provider.connection.sendTransaction(tx);
      const b = await provider.connection.getLatestBlockhash();
      await provider.connection.confirmTransaction({ ...b, signature: s });
    }
  });

  it("Different users flash loan same mint concurrently (different PDAs)", async () => {
    const sharedMint = Keypair.generate().publicKey;

    const tx1 = await buildFlashLoanTx(user, sharedMint, new anchor.BN(1e9), new anchor.BN(200_000), 0);
    const sig1 = await provider.connection.sendTransaction(tx1);
    let bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig1 });

    const tx2 = await buildFlashLoanTx(user3, sharedMint, new anchor.BN(1e9), new anchor.BN(200_000), 0);
    const sig2 = await provider.connection.sendTransaction(tx2);
    bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig2 });
  });

  // ═══════════════════════════════════════════════════════════
  //  Events (A3) — verify emission in logs
  // ═══════════════════════════════════════════════════════════

  it("FlashLoanStarted + FlashLoanCompleted events emitted", async () => {
    const m = Keypair.generate().publicKey;
    const tx = await buildFlashLoanTx(user, m, new anchor.BN(1e9), new anchor.BN(200_000), 0);
    const sig = await provider.connection.sendTransaction(tx);
    const bh = await provider.connection.getLatestBlockhash();
    await provider.connection.confirmTransaction({ ...bh, signature: sig });

    await new Promise((r) => setTimeout(r, 1500));
    const txInfo = await provider.connection.getTransaction(sig, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    const logs = txInfo?.meta?.logMessages || [];
    const dataLogs = logs.filter((l) => l.includes("Program data:"));
    expect(dataLogs.length).to.be.gte(2, "Should have 2 event logs (Started + Completed)");
  });
});
