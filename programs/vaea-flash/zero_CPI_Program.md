# Flash Loan Protocol Integration — R&D Report

## Critical Findings

### 1. CPI Depth is a Hard Wall

| Level | Current Limit | SIMD-268 (future) |
|:--|:--|:--|
| Max CPI depth | **4** | 8 (accepted, not live) |
| Best practice | **≤ 2 in your own code** | TBD |

**CPI depth is a STACK, not a counter.** Each CPI call adds 1 level when entering, removes 1 when returning. The max depth at any point during execution must stay ≤ 4.

### 2. Kamino & Marginfi Block CPI Flash Loans

> [!CAUTION]
> Both Kamino and Marginfi explicitly **BLOCK** CPI calls to their flash loan instructions. Kamino checks `flash_ixs.rs:92` to reject CPI callers. The industry standard on Solana is **instruction-level sandwich**, not CPI.

This means: even the biggest protocols chose to NOT allow CPI. They use the same pattern we do ([begin](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#33-41) + user instructions + [end](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#42-45)).

### 3. Any Program Can Read Another Program's PDA — Zero CPI Cost

A program can include any account in its instruction and read its data. No CPI needed. This is the key insight.

---

## Architecture Comparison — 3 Approaches

### Approach A: Classic CPI (❌ REJECTED)

```
Protocol.execute()           → Level 1
  ├ CPI: VAEA.begin_flash()  → Level 2  (system_program.create_account → Level 3)
  ├ CPI: Marginfi.repay()    → Level 2  (token_program → Level 3)
  ├ CPI: Jupiter.route()     → Level 2  (Raydium.swap → Level 3, token_program → Level 4 ⚠)
  └ CPI: VAEA.end_flash()    → Level 2  (system_program.transfer → Level 3)
```

**Problem:** Jupiter swaps through AMMs go 3 levels deep FROM the protocol. If the protocol is itself called via CPI, it fails. Max usable CPI budget for the protocol's own logic: **2 levels**, which is NOT ENOUGH for any real DeFi operation involving DEX swaps.

**Verdict: IMPOSSIBLE for synthetic routes. Limited even for direct routes.**

---

### Approach B: Pure Instruction Sandwich (Current Pattern)

```
TX: [VAEA.begin_flash, Protocol.execute(), VAEA.end_flash]
```

Each instruction runs at Level 0 (top-level). Protocol gets **full 4-level CPI budget**.

**Problem:** Protocol cannot verify it's inside a flash loan from within its own instruction. It trusts the TX builder to include begin/end correctly.

**Verdict: Works, but no protocol-side verification.**

---

### Approach C: Zero-CPI Context Verification (✅ SELECTED — THE INNOVATION)

```
TX: [VAEA.begin_flash_protocol, Protocol.execute(flash_state), VAEA.end_flash_protocol]
```

The protocol **reads** the [FlashState](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/state.rs#16-23) PDA as a read-only account AND performs instruction introspection from its own instruction. **Zero CPI to VAEA. Full 4-level CPI budget.**

```rust
// Inside the protocol's program — zero CPI to VAEA
pub fn my_self_liquidate(ctx: Context<SelfLiq>) -> Result<()> {
    // Verify flash context — reads PDA + sysvar, ZERO CPI
    let flash = vaea_flash_ctx::verify(&ctx.accounts.flash_state, &ctx.accounts.sysvar_ix)?;
    // flash.amount = borrowed amount
    // flash.token_mint = what was borrowed
    // flash.fee = what will be paid

    // Protocol has FULL CPI budget for its own logic
    marginfi::cpi::repay(...)?;      // Level 1→2→3
    jupiter::cpi::route(...)?;        // Level 1→2→3→4 ← WORKS!
    
    Ok(())
}
```

**Why this is THE innovation:**
- Protocol **verifies** it's inside a valid VAEA flash loan (reads PDA + introspection)
- Protocol keeps **all 4 CPI levels** for its own logic
- Works with **synthetic routes** (Jupiter → AMM → token_program = 3 levels)
- Works even if the protocol is **called via CPI** from another program (2 levels used = still within budget for simple ops)
- **No other protocol on Solana offers this pattern**

---

## What We Build

### On-Chain (Program Changes — Minimal)

| Change | File | Description |
|:--|:--|:--|
| Add `cpi_fee_bps` to Config | [state.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/state.rs) | New fee tier for protocol integrations |
| New `FlashStateProtocol` account | [state.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/state.rs) | Same as FlashState but includes `caller_program` field |
| `begin_flash_protocol` instruction | NEW `begin_flash_protocol.rs` | Like [begin_flash](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#33-41) but uses `cpi_fee_bps` and stores caller program |
| `end_flash_protocol` instruction | NEW `end_flash_protocol.rs` | Like [end_flash](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#42-45) but verifies caller program matches |
| Update [init_config](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#19-22) | [init_config.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/instructions/init_config.rs) | Accept `cpi_fee_bps` |
| Update [update_config](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#23-32) | [update_config.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/instructions/update_config.rs) | Accept `new_cpi_fee_bps` |
| New errors | [errors.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/backend/vaea-core/src/errors.rs) | 3 new error variants |

**Total: ~250 lines of Rust in the program.**

### Off-Chain (New Crate — The Real Product)

#### `vaea-flash-ctx` — Protocol Integration Crate

Published on **crates.io**. Protocol developers add to their [Cargo.toml](file:///Users/alexisjavaux/Documents/Flash_vaea/Cargo.toml):

```toml
[dependencies]
vaea-flash-ctx = "0.1"
```

**The crate provides:**

```rust
/// 1. Account struct to include in your program's Accounts
pub struct FlashLoanContext<'info> {
    /// The VAEA FlashStateProtocol PDA — read-only
    /// Verified: owner == VAEA program, seeds match
    pub flash_state: AccountInfo<'info>,
    
    /// Instructions sysvar — for introspection
    pub sysvar_instructions: AccountInfo<'info>,
}

/// 2. Verification function — called in your handler
pub fn verify_flash_context(
    flash_state: &AccountInfo,
    sysvar_ix: &AccountInfo,
    expected_mint: Option<&Pubkey>,  // optional: verify specific token
) -> Result<FlashContext> {
    // a. Verify flash_state owner == VAEA program ID
    // b. Deserialize FlashStateProtocol
    // c. Verify begin_flash_protocol exists BEFORE current IX (sysvar scan)
    // d. Verify end_flash_protocol exists AFTER current IX (sysvar scan)
    // e. If expected_mint provided, verify token matches
    // Returns: FlashContext { amount, token_mint, fee, caller_program }
}

/// 3. Return type with loan details
pub struct FlashContext {
    pub amount: u64,
    pub token_mint: Pubkey,
    pub fee_lamports: u64,
    pub caller_program: Pubkey,
}
```

**Total: ~300 lines of Rust in the crate.**

### Separate GitHub Repo

```
vaea-protocol/vaea-flash-ctx/
├── src/
│   ├── lib.rs          # verify_flash_context + FlashContext
│   ├── state.rs        # FlashStateProtocol deserialization
│   └── introspect.rs   # Sysvar instruction scanning helpers
├── examples/
│   ├── self_liquidation/   # Anchor program example
│   └── bridge_relay/       # Wormhole relay example
├── Cargo.toml
├── README.md
└── LICENSE
```

---

## Security Model

### Protocol-Side Verification (in `vaea-flash-ctx`)

| Check | What | Why |
|:--|:--|:--|
| **Owner check** | `flash_state.owner == VAEA_PROGRAM_ID` | Prevents fake accounts |
| **PDA derivation** | Verify `flash_state` address matches `seeds=[b"flash_p", payer, caller_program]` | Prevents spoofed PDAs |
| **Introspection forward** | `end_flash_protocol` exists AFTER current IX | Guarantees repayment |
| **Introspection backward** | `begin_flash_protocol` exists BEFORE current IX | Guarantees borrowing happened |
| **Program ID match** | Both begin/end IXs target VAEA program | Prevents impersonation |
| **Optional mint check** | Token mint matches expected | Protocol-specific validation |

### Program-Side Security (unchanged pattern)

| Check | What |
|:--|:--|
| `begin_flash_protocol` | Introspects forward for `end_flash_protocol` |
| `end_flash_protocol` | Introspects backward for `begin_flash_protocol` |
| Fee enforcement | `cpi_fee_bps` from Config, min 1 lamport |
| PDA mutex | Init fails if PDA exists (anti-reentrancy) |
| Pause check | `config.paused` flag |

---

## CPI Depth Budget Comparison

| Scenario | Classic CPI | Zero-CPI (ours) |
|:--|:--|:--|
| Protocol → Marginfi repay → token_program | 3 levels ✓ | 3 levels ✓ |
| Protocol → Jupiter route → AMM → token_program | **4 levels ⚠** | 3 levels ✓ |
| ProtocolA → ProtocolB → Jupiter → AMM | **5 levels ❌** | 4 levels ✓ |
| Protocol → Sanctum swap → AMM → token_program | **4 levels ⚠** | 3 levels ✓ |

**Our pattern saves 1 full CPI level vs Classic CPI, making synthetic routes and nested protocols viable.**

---

## Fee Model

| Tier | BPS | Rate | Who |
|:--|:--|:--|:--|
| `fee_bps` (SDK) | 3 | 0.03% | Bots, devs |
| `ui_fee_bps` (UI) | 5 | 0.05% | Frontend |
| `cpi_fee_bps` (Protocol) | **7** | **0.07%** | On-chain programs |

---

## Iteration Plan

- [ ] **Iteration 1:** State changes ([Config](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/state.rs#4-11) + `FlashStateProtocol`) + update [init_config](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#19-22)/[update_config](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/lib.rs#23-32)
- [ ] **Iteration 2:** `begin_flash_protocol` + `end_flash_protocol` instructions
- [ ] **Iteration 3:** Wire in [lib.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/backend/api/src/lib.rs)/[mod.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/programs/vaea-flash/src/instructions/mod.rs)/[errors.rs](file:///Users/alexisjavaux/Documents/Flash_vaea/backend/vaea-core/src/errors.rs) + build validation
- [ ] **Iteration 4:** Update all existing tests + add 6 new protocol tests
- [ ] **🔍 Audit 1** — user review
- [ ] **Iteration 5:** Fix findings + final tests
- [ ] **🔍 Audit 2** — final review
- [ ] **Iteration 6:** Create `vaea-flash-ctx` crate repo
