<p align="center">
  <img src="frontend/web/public/Logo_noire.png" alt="VAEA" height="60" />
</p>

<h1 align="center">VAEA Flash</h1>

<p align="center">
  <strong>Zero-CPI flash loan infrastructure for Solana.<br/>
  A Smart Router SDK that aggregates Marginfi, Kamino and Jupiter Lend in one line of code.<br/>
  An on-chain program that lets protocols verify a flash loan without consuming any CPI.</strong>
</p>

<p align="center">
  <a href="https://vaea.fi/flash"><img alt="App" src="https://img.shields.io/badge/app-vaea.fi-29C1A2?style=flat-square" /></a>
  <a href="https://www.npmjs.com/package/@vaea/flash"><img alt="npm" src="https://img.shields.io/npm/v/@vaea/flash?style=flat-square&color=29C1A2" /></a>
  <a href="https://crates.io/crates/vaea-flash-sdk"><img alt="crates.io" src="https://img.shields.io/crates/v/vaea-flash-sdk?style=flat-square&color=FF718F" /></a>
  <a href="https://pypi.org/project/vaea-flash/"><img alt="PyPI" src="https://img.shields.io/pypi/v/vaea-flash?style=flat-square&color=823FFF" /></a>
  <a href="LICENSE"><img alt="License: BSL-1.1" src="https://img.shields.io/badge/license-BSL--1.1-blue?style=flat-square" /></a>
</p>

<p align="center">
  <a href="#-layer-1--flash-loan-sdk">SDK for Bots</a> ·
  <a href="#-layer-2--ctx-no-cpi-verification">CTX for Protocols</a> ·
  <a href="https://vaea.fi/flash/docs">Documentation</a> ·
  <a href="examples/">Examples</a> ·
  <a href="https://discord.gg/Ttp3epNM">Discord</a>
</p>

<p align="center">
  <img alt="Network" src="https://img.shields.io/badge/network-devnet-orange?style=flat-square" />
  <img alt="Mainnet" src="https://img.shields.io/badge/mainnet-April%202026-29C1A2?style=flat-square" />
</p>

---

VAEA Flash is two layers that solve two different problems for two different audiences:

**Layer 1 — SDK:** You build bots, liquidators, or arbitrage scripts. You need capital. The SDK aggregates Marginfi, Kamino and Jupiter Lend, picks the cheapest route, and builds the transaction locally in ~91µs. One line of code, 60+ tokens, zero API call required.

**Layer 2 — CTX No-CPI:** You build a Solana program (Anchor, native). You need to verify that a flash loan is active inside your instruction without burning a CPI level. `vaea-flash-ctx` reads a 102-byte PDA. Zero CPI consumed. Your program keeps its full 4-level depth for its own logic. v2 adds 3 unfakeable security fields (`ix_index`, `gap`, `num_ix`) for anti-exploit detection.

The two layers connect: a bot uses the SDK to borrow. The program it calls between borrow and repay uses CTX to verify the loan is legitimate. The bot must use VAEA because only the VAEA program creates the FlashState PDA that CTX reads.

---

## 🤖 Layer 1 — Flash Loan SDK

**Audience:** Bot developers, liquidators, arbitrageurs, anyone who needs instant capital on Solana.

**Problem:** Marginfi, Kamino, and Jupiter Lend each expose their own flash loan interface with different accounts, different fees, different constraints. If one protocol is paused or exploited, your bot breaks. If you need more liquidity than one protocol has, you're stuck.

**Solution:** One SDK, three protocols, automatic routing with zero-downtime failover.

### Mainnet-Verified Numbers (April 4, 2026)

| Configuration | TX Size | CU Used | Accounts | IX | Fee | Status |
|:--|:--|:--|:--|:--|:--|:--|
| Kamino (solo) | 345 bytes | 78K CU | 12 | 3 | 0.1 bps | ✅ Active |
| Marginfi (solo) | 406 bytes | —* | 13 | 5 | 0 bps | ✅ Active |
| Jupiter Lend (solo) | 352 bytes | 126K CU | 16 | 3 | 0 bps | ✅ Active |
| Kamino + JupLend (dual) | 452 bytes | 209K CU | 22 | 5 | 0.1 bps | ✅ Active |
| Marginfi + Kamino (dual) | 507 bytes | —* | 20 | 7 | 0 bps | ✅ Active |
| Marginfi + JupLend (dual) | 514 bytes | —* | 24 | 7 | 0 bps | ✅ Active |
| Triple (all 3) | 614 bytes | —* | 30 | 9 | 0.1 bps | ✅ Active |

> VAEA fee: flat 2 bps (0.02%) on top. *CU marked — will be measured after mainnet deploy (VAEA program currently on devnet only).

### 3-Line Flash Loan

```typescript
const flash = new VaeaFlash({ connection, wallet });

await flash.executeLocal({
  token: 'SOL',
  amount: 1000,
  onFunds: async () => [myArbIx],
});
```

That's it. The SDK resolves the token, derives all accounts locally, picks the cheapest protocol, builds the transaction in ~91µs, signs, and sends. No HTTP call. No API dependency.

### What Happens Under the Hood

1. `localBuild()` derives the FlashState PDA, config PDA, fee vault — all deterministic, zero RPC
2. The Smart Router checks which protocols have enough liquidity for your amount
3. If a protocol is paused or exploited (Marginfi was paused March 2026, Drift was exploited April 1st for $285M), it routes to another source automatically — zero downtime, zero code change
4. If no single protocol has enough, it splits across two (e.g. 60% Kamino + 40% JupLend)
5. Transaction is assembled with ALT compression (saves ~124 bytes)

### Use Cases

| Use Case | Why VAEA |
|:--|:--|
| **Liquidation bot** | Borrow collateral, liquidate, repay — atomic, no capital needed |
| **Arbitrage** | Borrow on VAEA, swap on Jupiter/Raydium, repay with profit |
| **Collateral swap** | Borrow new collateral, deposit, withdraw old, repay |
| **Debt refinancing** | Borrow to repay expensive debt, re-borrow at lower rate |

### Zero Downtime

Protocols go down. Marginfi was paused in March 2026. Drift was exploited on April 1st for $285M. If your bot is hardcoded to a single protocol, it stops — and every minute of downtime is a missed liquidation or arbitrage opportunity.

With VAEA, the Smart Router detects when a protocol is unavailable and **automatically reroutes to another source**. Your bot keeps running. No code change. No redeployment.

| Scenario | Direct Integration | Via VAEA |
|:--|:--|:--|
| Protocol active | ✅ Works | ✅ Works |
| Protocol paused | ❌ Bot dead | ✅ Auto-reroutes |
| Protocol exploited | ❌ Bot dead | ✅ Auto-reroutes |
| Recovery time | Hours — manual code change | 0 seconds |

### Built-In Features

| Feature | What It Does |
|:--|:--|
| **Smart Router** | Compares all 3 protocols, picks the cheapest path. If a protocol is paused or exploited, auto-reroutes — zero downtime, zero code change |
| **Turbo Mode** | Local build in ~91µs — zero HTTP, zero API dependency |
| **Simulation** | Dry-run via `simulateTransaction` before sending. Zero cost on failure |
| **Multi-Token** | Borrow SOL + USDC atomically in one TX (nested sandwich) |
| **Jito Bundles** | Private MEV-protected execution via Block Engine |
| **Fee Guard** | `maxFeeBps: 15` — auto-rejects if fee exceeds threshold |
| **Profitability Check** | `isProfitable()` — factors in VAEA fee, gas, Jito tip, priority fee |
| **Smart Retry** | Adaptive retry with priority fee escalation. Never retries program errors |
| **Warm Cache** | Background polling — `getCapacity()` returns instantly |
| **readFlashState** | Read on-chain FlashState PDA from TypeScript |

### SDK Packages

| Package | Install | Language |
|:--|:--|:--|
| `@vaea/flash` | `npm i @vaea/flash` | TypeScript |
| `vaea-flash-sdk` | `cargo add vaea-flash-sdk` | Rust |
| `vaea-flash` | `pip install vaea-flash` | Python |

### Rust Example

```rust
use vaea_flash_sdk::{VaeaFlash, BorrowParams};

let flash = VaeaFlash::with_rpc(
    "https://api.vaea.fi",
    "https://api.mainnet-beta.solana.com",
    &payer,
)?;

let sig = flash.execute(BorrowParams {
    token: "SOL".into(),
    amount: 1000.0,
    instructions: vec![my_arb_ix],
    max_fee_bps: Some(10),
    ..Default::default()
}).await?;
```

### Python Example

```python
from vaea_flash import VaeaFlash, VaeaConfig

async with VaeaFlash(VaeaConfig(api_url="https://api.vaea.fi")) as flash:
    ixs = await flash.borrow(
        token="SOL", amount=1000,
        user_pubkey=str(wallet.pubkey()),
        user_instructions=[my_arb_ix],
    )
```

---

## 🔐 Layer 2 — CTX No-CPI Verification

**Audience:** Solana program developers (Anchor or native) who need to know if their instruction is executing inside a flash loan.

**Problem:** On Solana, CPI depth is limited to 4 levels. If your protocol calls a flash loan program via CPI to verify the loan is active, that's one level consumed. In a deep call chain — `ProtocolA → ProtocolB → Jupiter → AMM → Token` — you've already used 4 levels. Adding a CPI for flash loan verification makes it 5. Transaction fails.

**Solution:** Don't CPI. Read a PDA instead.

### How It Works

The VAEA on-chain program creates a **FlashState PDA** (102 bytes) when `begin_flash` executes. This PDA exists only for the duration of the transaction (same-slot enforcement via sysvar introspection). Your program reads this account — a standard Solana account read, not a cross-program invocation.

```rust
// In your Anchor program — zero CPI to VAEA
use vaea_flash_ctx::{FlashLoan, FlashPolicy};

pub fn my_handler(ctx: Context<MyAccounts>) -> Result<()> {
    let loan = FlashLoan::verify(
        &ctx.accounts.flash_state,   // 102-byte PDA
        &ctx.accounts.sysvar_ix,     // sysvar instructions
    )?;

    // loan.amount     — how much was borrowed
    // loan.token_mint — which token
    // loan.fee_lamports — VAEA fee in native units

    // v2 Security fields (unfakeable):
    // loan.ix_index   — position of begin_flash in the TX
    // loan.gap        — IX between begin_flash and end_flash
    // loan.num_ix     — total instructions in the TX

    // Optional: enforce security policy
    let policy = FlashPolicy {
        max_gap: Some(5), max_ix: Some(10), max_ix_index: Some(2),
    };
    let loan = FlashLoan::verify_with_policy(
        &ctx.accounts.flash_state, &ctx.accounts.sysvar_ix, &policy,
    )?;

    // Your program still has FULL CPI depth (4 levels):
    marginfi::cpi::repay(...)?;           // Level 1→2→3
    jupiter::cpi::route(...)?;            // Level 1→2→3→4 ← works
    Ok(())
}
```

### CPI Depth Comparison

```
With CPI flash loan verification:         With VAEA CTX (No-CPI):
  Protocol → FlashLoan.verify = 1 CPI       Protocol reads PDA = 0 CPI
  Protocol → Jupiter → AMM → Token = 4      Protocol → Jupiter → AMM → Token = 3
  Proto_A → Proto_B → Jup → AMM = 5 ❌      Proto_A → Proto_B → Jup → AMM = 4 ✅
```

### FlashState PDA Layout (102 bytes)

| Offset | Size | Field | Description |
|:--|:--|:--|:--|
| 0 | 8 | discriminator | Anchor account discriminator |
| 8 | 32 | payer | Borrower's public key |
| 40 | 32 | token_mint | Borrowed token mint |
| 72 | 8 | amount | Amount in native units (u64) |
| 80 | 8 | fee_lamports | VAEA fee in native units (u64) |
| 88 | 1 | source_tier | 0=SDK, 1=UI, 2=Protocol |
| 89 | 8 | slot_created | Slot when loan was initiated |
| 97 | 1 | bump | PDA bump seed |
| 98 | 1 | version | Schema version (currently 2) |
| 99 | 1 | **ix_index** | **v2** Position of begin_flash in the TX |
| 100 | 1 | **gap** | **v2** IX count between begin_flash and end_flash |
| 101 | 1 | **num_ix** | **v2** Total instructions in the transaction |

PDA seeds: `["flash", payer, token_mint]`. Only the VAEA program (`VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b`) can create this account.

### Why Only VAEA Creates This PDA

A flash loan borrowed directly from Kamino or Marginfi (without VAEA) does **not** create a FlashState PDA. There is no account to read. A program using `vaea-flash-ctx` only accepts flash loans that pass through VAEA.

This isn't a vendor lock-in — it's a consequence of how the verification works. The PDA is the proof. No PDA, no verification. VAEA is the only program that creates this proof without consuming CPI depth.

### Install

```toml
[dependencies]
vaea-flash-ctx = "0.1"
```

---

## How the Two Layers Connect

```
┌─────────────────────────────────────────────────────────────┐
│  Bot / Script / dApp                                         │
│  Uses: @vaea/flash SDK (Layer 1)                             │
│  → Borrows 1000 SOL via Smart Router                         │
│  → SDK picks cheapest source (Kamino, JupLend, or split)     │
│  → Creates FlashState PDA on-chain                           │
└────────┬────────────────────────────────────────────────────┘
         │ calls your program between borrow and repay
         ▼
┌─────────────────────────────────────────────────────────────┐
│  Your Solana Program                                         │
│  Uses: vaea-flash-ctx (Layer 2)                              │
│  → Reads FlashState PDA (102 bytes, 0 CPI)                  │
│  → Verifies: amount, token, fee, slot + security fields     │
│  → Executes its own logic with full 4-level CPI depth       │
└─────────────────────────────────────────────────────────────┘
```

The bot needs the SDK to borrow. The program needs CTX to verify. Neither layer depends on the other architecturally — they solve independent problems. But together, they create a flash loan pipeline where the borrower gets aggregated liquidity and the called program gets Zero-CPI verification.

---

## Supported Tokens (60+)

The Smart Router discovers tokens dynamically from all three protocols. Core tokens available on multiple protocols:

| Token | Protocols | Total Cost (VAEA fee included) |
|:--|:--|:--|
| SOL | Marginfi + Kamino + Jupiter Lend | 2.1 bps |
| USDC | Marginfi + Kamino + Jupiter Lend | 2.1 bps |
| USDT | Marginfi + Kamino + Jupiter Lend | 2.1 bps |
| mSOL | Marginfi + Kamino + Jupiter Lend | 2.1 bps |
| JitoSOL | Marginfi + Kamino + Jupiter Lend | 2.1 bps |
| JupSOL | Marginfi + Jupiter Lend | 2 bps |
| cbBTC | Kamino + Jupiter Lend | 2.1 bps |
| JUP | Marginfi + Kamino + Jupiter Lend | 2.1 bps |
| JLP | Kamino + Jupiter Lend | 2.1 bps |
| bSOL | Marginfi + Kamino | 2.1 bps |

> `GET /v1/capacity` — real-time borrowing capacity per token.  
> `GET /v1/matrix` — full token × protocol liquidity matrix.  
> If a protocol is paused, the router skips it automatically.

---

## Fee Model

| Tier | Fee | Who Pays |
|:--|:--|:--|
| SDK | 2 bps (0.02%) | Flash loan user (bots, scripts, CLI) |
| UI | 2 bps (0.02%) | Flash loan user (frontend dApps) |
| Protocol | 2 bps (0.02%) | Flash loan user (via protocol integration) |

Flat. Same rate everywhere. The fee is always paid by the **end user who initiates the flash loan**, not by the protocol that integrates `vaea-flash-ctx`. CTX integration is free for protocol developers.

Protocol fees (Kamino: ~0.1 bps, Marginfi/JupLend: 0) are added on top. Minimum fee: 1 lamport.

---

## API Reference

Base URL: `https://api.vaea.fi` · Rate limit: 30 req/s per IP

| Method | Endpoint | Description |
|:--|:--|:--|
| `GET` | `/v1/capacity` | Real-time borrowing capacity for all tokens (~2s refresh) |
| `GET` | `/v1/capacity/aggregated` | Per-source breakdown (Marginfi / Kamino / JupLend) |
| `GET` | `/v1/vte?token=SOL&amount=1000` | **Truth Engine** — best route with cost analysis + alternatives |
| `GET` | `/v1/quote?token=SOL&amount=1000&source=sdk` | Fee quote with full breakdown |
| `POST` | `/v1/build` | Build flash loan instructions (prefix + suffix) |
| `POST` | `/v1/flash/build` | Build optimized flash TX with VAEA program wrapping |
| `GET` | `/v1/matrix` | Liquidity matrix — all tokens × all protocols |
| `GET` | `/v1/sources` | Protocol list with token counts and fee tiers |
| `GET` | `/v1/discovery` | Dynamic token discovery summary |
| `GET` | `/v1/health` | System health + **protocol pause status** (Marginfi/Kamino/JupLend) |
| `GET` | `/v1/stats` | API usage statistics (endpoint hit counts, uptime) |

> **`/v1/health` response includes per-protocol pause detection:**
> - `protocols.marginfi.paused` — `true` if Marginfi `PanicStateCache` is active
> - `protocols.kamino.paused` — `true` if Kamino `emergency_mode` or `borrow_disabled`
> - `protocols.jupiter_lend.paused` — always `false` (no on-chain pause flag)
> - `active_protocols` / `total_protocols` — count of usable sources

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Layer 1 — SDK                                           │
│  TypeScript · Rust · Python                              │
│  ┌─────────────────────────────────────────────────────┐ │
│  │ localBuild() — ~91µs, 0 HTTP, 0 RPC               │ │
│  │ executeSmart() — auto-route across 3 protocols     │ │
│  │ Features: sim, retry, jito, fee guard, ...       │ │
│  └─────────────────────────────────────────────────────┘ │
└────────────────────────┬────────────────────────────────┘
                         │
        ┌────────────────▼─────────────────┐
        │  Smart Router Backend            │
        │  Discovery · Matrix · Route Eval │
        │  /v1/route · /v1/capacity · ...  │
        └────────────────┬─────────────────┘
                         │
        ┌────────────────▼─────────────────┐
        │  VAEA On-Chain Program           │
        │  begin_flash → [user logic]      │
        │    → end_flash                   │
        │  FlashState PDA: 102 B (v2)      │
        │  5 accounts per IX               │
        └──┬─────────┬──────────┬──────────┘
           │         │          │
     ┌─────▼──┐ ┌────▼───┐ ┌───▼──────────┐
     │Marginfi│ │ Kamino │ │ Jupiter Lend │
     │ ~143   │ │ ~51    │ │    ~39       │
     │ banks  │ │reserves│ │  reserves    │
     └────────┘ └────────┘ └──────────────┘

        ┌────────────────────────────────────┐
        │  Layer 2 — vaea-flash-ctx v2       │
        │  Reads FlashState PDA              │
        │  0 CPI · ~2K CU · 102 bytes       │
        │  Security: ix_index, gap, num_ix   │
        │  FlashPolicy enforcement           │
        │  Used BY protocols, not BY bots    │
        └────────────────────────────────────┘
```

VAEA owns no liquidity. The Smart Router compares all three lending protocols, picks the cheapest path, and splits when needed. If a source is unavailable, it reroutes automatically.

---

## Security

| Property | Detail |
|:--|:--|
| **Atomicity** | If repay fails → entire TX reverts. No partial execution |
| **Sysvar introspection** | `begin_flash` ↔ `end_flash` pairing enforced via instruction sysvar |
| **Non-custodial** | Tokens flow: lending protocol → you → lending protocol |
| **Permissionless** | No KYC, no registration, no approval |
| **PDA isolation** | Seeds include `token_mint` — prevents cross-token collisions |
| **Fee floor** | Minimum 1 lamport per flash loan |
| **Zero data retention** | No database. Pure on-chain state reads |
| **v2 ix_index** | Position of `begin_flash` in the TX — detects exploit setup phases (many IX before borrow = unusual) |
| **v2 gap** | IX count between begin and end — large gap increases attack surface for price manipulation |
| **v2 num_ix** | Total instructions — abnormally high count (>15) indicates complex multi-step exploit pattern |

---

## What VAEA Does and Doesn't Do

**VAEA makes Solana healthier:**
- ✅ Accelerates liquidations → less bad debt for lending protocols
- ✅ Facilitates arbitrage → tighter price parity across DEXes
- ✅ Gives protocols visibility into flash loans (CTX) without CPI cost
- ✅ Protocol-agnostic — doesn't favor any single lending protocol

**VAEA is neutral on:**
- ⚖️ Oracle manipulation risk — depends on protocol oracle design, not VAEA
- ⚖️ Liquidator concentration — liquidators still compete with each other

**VAEA does not:**
- ❌ Prevent all flash loan attacks — VAEA is plumbing, not a security layer
- ❌ Make Solana immune to exploits — protocols must still be well-designed

---

## Error Handling

```typescript
import { VaeaFlash, VaeaError } from '@vaea/flash';

try {
  await flash.executeLocal(params);
} catch (err) {
  if (err instanceof VaeaError) {
    switch (err.code) {
      case 'FEE_TOO_HIGH':           // Fee > maxFeeBps
      case 'INSUFFICIENT_LIQUIDITY': // Amount > available
      case 'TX_EXPIRED':             // Blockhash stale (auto-retried)
      case 'ROUTE_UNAVAILABLE':      // All sources down
      case 'SIMULATION_FAILED':      // TX simulation failed
      case 'NETWORK_ERROR':          // API unreachable
    }
  }
}
```

---

## Complete Example — Arbitrage Bot

```typescript
import { VaeaFlash, VaeaError } from '@vaea/flash';
import { Connection, Keypair } from '@solana/web3.js';
import fs from 'fs';

async function main() {
  const wallet = Keypair.fromSecretKey(
    new Uint8Array(JSON.parse(fs.readFileSync('~/.config/solana/id.json', 'utf-8')))
  );
  const flash = new VaeaFlash({
    connection: new Connection('https://api.mainnet-beta.solana.com'),
    wallet,
    preWarm: true,
  });

  try {
    // Check profitability before sending
    const profit = await flash.isProfitable({
      token: 'SOL', amount: 100,
      expectedRevenue: 0.1, jitoTip: 0.001,
    });

    if (profit.recommendation === 'abort') return;

    // Execute: Turbo build + Jito bundle + adaptive retry
    const sig = await flash.executeLocal({
      token: 'SOL',
      amount: 100,
      onFunds: async () => [myArbIx],
    }, {
      sendVia: 'jito',
      jito: { tip: 'competitive' },
      retry: { maxAttempts: 3, strategy: 'adaptive' },
    });

    console.log('✅', sig);
  } catch (err) {
    if (err instanceof VaeaError) console.error(`[${err.code}]: ${err.message}`);
    else throw err;
  } finally {
    flash.destroy();
  }
}

main();
```

---

## Devnet

```
Program ID:  VAEAmcjQ5RB9yonyrCRSkRT8womX6uqm5PS7PXr528b
ALT:         DjncKSi9KqtnFx6hFYa7ARmwJ7B4Y7UH3XpR2XEuXNJr
Mainnet:     April 2026
```

---

## Repository Structure

```
vaea-flash/
├── programs/
│   └── vaea-flash/          # On-chain Anchor program
├── sdk/
│   ├── typescript/           # @vaea/flash (npm)
│   ├── rust/                 # vaea-flash-sdk (crates.io)
│   └── python/               # vaea-flash (PyPI)
├── crates/
│   └── vaea-flash-ctx/       # Layer 2: Zero-CPI verification
├── backend/
│   ├── vaea-core/            # Smart Router engine (Rust)
│   ├── api/                  # REST API (Axum)
│   └── scanner/              # Liquidity scanner
├── frontend/
│   └── web/                  # vaea.fi/flash (Next.js)
├── examples/
│   ├── typescript/
│   ├── rust/
│   └── python/
└── LICENSE                   # BSL-1.1
```

---

## License

VAEA Flash is licensed under **BSL-1.1**. Free to use, integrate, and build on. Restriction: cannot operate a competing flash loan aggregator service during the BSL period. **Change Date: March 27, 2030** — converts to MIT.

---

<p align="center">
  <a href="https://vaea.fi">Website</a> ·
  <a href="https://vaea.fi/flash/docs">Docs</a> ·
  <a href="https://x.com/vaea_flash">Twitter</a> ·
  <a href="https://discord.gg/Ttp3epNM">Discord</a>
</p>
