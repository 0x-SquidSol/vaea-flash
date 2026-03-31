<p align="center">
  <img src="frontend/web/public/Logo_noire.png" alt="VAEA" height="60" />
</p>

<h1 align="center">VAEA Flash</h1>

<p align="center">
  <strong>The lightest flash loan aggregator on Solana — Zero CPI, 120+ tokens, from 0.02% fee.</strong>
</p>

<p align="center">
  <a href="https://vaea.fi/flash"><img alt="App" src="https://img.shields.io/badge/app-vaea.fi-29C1A2?style=flat-square" /></a>
  <a href="https://www.npmjs.com/package/@vaea/flash"><img alt="npm" src="https://img.shields.io/npm/v/@vaea/flash?style=flat-square&color=29C1A2" /></a>
  <a href="https://crates.io/crates/vaea-flash-sdk"><img alt="crates.io" src="https://img.shields.io/crates/v/vaea-flash-sdk?style=flat-square&color=FF718F" /></a>
  <a href="https://pypi.org/project/vaea-flash/"><img alt="PyPI" src="https://img.shields.io/pypi/v/vaea-flash?style=flat-square&color=823FFF" /></a>
  <a href="LICENSE"><img alt="License: BSL-1.1" src="https://img.shields.io/badge/license-BSL--1.1-blue?style=flat-square" /></a>
</p>

<p align="center">
  <a href="https://vaea.fi/flash/docs">Documentation</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="examples/">Examples</a> ·
  <a href="https://discord.gg/Ttp3epNM">Discord</a> ·
  <a href="https://x.com/vaea_flash">Twitter</a>
</p>

<p align="center">
  <img alt="Network" src="https://img.shields.io/badge/network-devnet-orange?style=flat-square" />
  <img alt="Mainnet" src="https://img.shields.io/badge/mainnet-April%202026-29C1A2?style=flat-square" />
</p>

> **⚠️ Status:** VAEA Flash v2 (Zero-CPI) is deployed on **Solana Devnet**. Mainnet launch coming **April 2026**.

---

## Why VAEA Flash

Existing Solana flash loans (Marginfi, Kamino, Jupiter Lend) each give you access to **one** protocol's liquidity, consume CPI depth, and require 9-11 accounts. They can't be composed deeply because of the CPI limit.

**VAEA Flash solves this with one primitive:**

- **Zero CPI consumed** — your protocol keeps its full 4-level CPI budget
- **99-byte FlashState PDA** — 40× lighter than Marginfi's 4,000 B
- **5 accounts per IX** — vs 9-11 for every competitor
- **120+ direct tokens** — dynamically discovered from Marginfi + Kamino + Jupiter Lend
- **Any SPL token** — synthetic flash loans via Jupiter swap routing
- **Smart Router** — auto-selects the cheapest path across all 3 protocols
- **Flat 0.02% fee** — same for SDK, UI, and protocol integrations
- **11 production SDK features** — not a wrapper, a full toolkit

```
Borrow 1,000 SOL → your logic → repay 1,000.2 SOL  
Fee: 0.02% | CPI: 0 | State: 99 B | Accounts: 5 | CU: ~25K
```

### Protocol Comparison

| Metric | **VAEA Flash** | Marginfi | Kamino | Jupiter Lend |
|:--|:--|:--|:--|:--|
| **State size** | **99 B** | ~4,000 B | ~2,000 B | ~1,200 B |
| **Accounts / IX** | **5** | 11 | 11 | 9 |
| **CU per IX** | **~25K** | ~80K | ~60K | ~45K |
| **CPI consumed** | **0 ✨** | 1-2 | 1 | 1 |
| **Tokens** | **120+ / Any SPL** | ~38 | ~26 | ~10 |
| **Multi-source** | **✅** | ❌ | ❌ | ❌ |
| **Smart Router** | **✅** | ❌ | ❌ | ❌ |
| **SDK features** | **11** | 1 | 1 | 1 |
| **Flash Fee** | **2 bps** (flat) | 0 | ~5 bps | 0 |

> Competitors charge 0-5 bps but consume 1-2 CPI levels and require 9-11 accounts. VAEA charges 2 bps but gives you **zero CPI overhead**, **5 accounts**, **Smart Router** across 3 protocols, and **multi-source aggregation** for 120+ direct + any SPL synthetic tokens.

---

## Zero-CPI — The Core Innovation

The key differentiator. Any Solana protocol can **verify it's inside a VAEA flash loan without consuming any CPI depth**. Just read the FlashState PDA + sysvar introspection:

```rust
// In your program — zero CPI to VAEA, ~2K CU
pub fn my_handler(ctx: Context<MyAccounts>) -> Result<()> {
    let flash = vaea_flash_ctx::verify(
        &ctx.accounts.flash_state,   // 99-byte PDA
        &ctx.accounts.sysvar_ix,     // instruction introspection
    )?;
    
    // flash.amount, flash.token_mint, flash.fee — all verified
    // Your protocol keeps FULL CPI budget (4 levels)
    
    marginfi::cpi::repay(...)?;      // Level 1→2→3
    jupiter::cpi::route(...)?;       // Level 1→2→3→4 ← WORKS!
    
    Ok(())
}
```

**Why this matters:**

```
Classic CPI flash loan:                    Zero-CPI (VAEA):
  Protocol → VAEA.begin → system = 3        Protocol reads PDA = 0 CPI
  Protocol → Jupiter → AMM → token = 4 ⚠   Protocol → Jupiter → AMM → token = 3 ✅
  ProtocolA → ProtocolB → Jup → AMM = 5 ❌  ProtocolA → ProtocolB → Jup → AMM = 4 ✅
```

```toml
# Add to your Cargo.toml
[dependencies]
vaea-flash-ctx = "0.1"
```

> The `vaea-flash-ctx` crate is production-ready. All packages (`@vaea/flash` on npm, `vaea-flash-sdk` on crates.io, `vaea-flash` on PyPI) will be published after mainnet validation. [View source on GitHub](https://github.com/vaea-protocol/vaea-flash).

---

## Packages

VAEA ships **3 client SDKs** + **1 on-chain crate**:

### Client SDKs — build & send flash loan transactions

| Package | Registry | Install | Language |
|---|---|---|---|
| **@vaea/flash** | npm | `npm i @vaea/flash` | TypeScript |
| **vaea-flash-sdk** | crates.io | `cargo add vaea-flash-sdk` | Rust |
| **vaea-flash** | PyPI | `pip install vaea-flash` | Python |

### On-Chain Crate — verify flash loans from your Solana program

| Crate | Registry | Install | Purpose |
|---|---|---|---|
| **vaea-flash-ctx** | crates.io | `vaea-flash-ctx = "0.1"` | Zero-CPI verification — read FlashState PDA, 0 CPI consumed |

> The SDKs are **client-side** — they build, sign, and send transactions. The `vaea-flash-ctx` crate is **on-chain** — it lets your Solana program verify a flash loan is active without consuming any CPI depth. All packages will be published after mainnet validation.

---

## Quick Start

### TypeScript

```bash
npm install @vaea/flash @solana/web3.js
```

```typescript
import { VaeaFlash } from '@vaea/flash';
import { Connection, Keypair } from '@solana/web3.js';

const connection = new Connection('https://api.mainnet-beta.solana.com');
const wallet = Keypair.fromSecretKey(/* your key */);

const flash = new VaeaFlash({
  connection,
  wallet,
  source: 'sdk',   // 0.02% fee (vs 'ui' = 0.03%, 'protocol' = 0.05%)
});

// Turbo mode (~100ms) — builds locally, zero API calls
const sig = await flash.executeLocal({
  token: 'SOL',
  amount: 1000,
  onFunds: async (ixs) => {
    ixs.push(myArbitrageInstruction);
    return ixs;
  },
});

console.log('Flash loan executed:', sig);
flash.destroy();
```

### Rust

```bash
cargo add vaea-flash-sdk
```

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

println!("Flash loan executed: {}", sig);
```

### Python

```bash
pip install vaea-flash
```

```python
from vaea_flash import VaeaFlash, VaeaConfig

async with VaeaFlash(VaeaConfig(
    api_url="https://api.vaea.fi",
    source="sdk",
)) as flash:
    ixs = await flash.borrow(
        token="SOL",
        amount=1000,
        user_pubkey=str(wallet.pubkey()),
        user_instructions=[my_arb_ix],
    )
```

> See the [examples/](examples/) directory for complete, runnable scripts.

---

## Supported Tokens (120+ Direct / Any SPL Synthetic)

### Direct Route — 0.02% SDK fee

The Smart Router dynamically discovers tokens across **3 lending protocols** and picks the cheapest source:

| Token | Available On | SDK Fee |
|---|---|---|
| SOL | Marginfi + Kamino + Jupiter Lend | 0.02% |
| USDC | Marginfi + Kamino + Jupiter Lend | 0.02% |
| USDT | Marginfi + Kamino + Jupiter Lend | 0.02% |
| mSOL | Marginfi + Kamino + Jupiter Lend | 0.02% |
| JitoSOL | Marginfi + Kamino + Jupiter Lend | 0.02% |
| JupSOL | Marginfi + Jupiter Lend | 0.02% |
| cbBTC | Kamino + Jupiter Lend | 0.02% |
| JUP | Marginfi + Kamino + Jupiter Lend | 0.02% |
| JLP | Kamino + Jupiter Lend | 0.02% |
| BONK | Marginfi | 0.02% |
| bSOL | Marginfi + Kamino | 0.02% |

> **120+ tokens** are available via direct route across the 3 protocols. Use `/v1/matrix` to see the full list with real-time liquidity per protocol.

### Synthetic Route — any SPL token via Jupiter

Any token with Jupiter liquidity is supported via synthetic routing. The Smart Router borrows the cheapest bridge token (SOL, USDC, or USDT) from the cheapest protocol:

**LSTs via Sanctum** (~0.05% total): INF · laineSOL

**Majors via Jupiter** (~0.10% total): TRUMP · PENGU · VIRTUAL

**Mid-caps via Jupiter** (~0.10-0.14% total): WIF · RAY · HNT · RNDR · JITO · KMNO

**Stablecoins via Jupiter** (~0.04% total): PYUSD · USDS · USD1 · USDG · EURC

> **How synthetic routing works:** Smart Router selects cheapest bridge (SOL/USDC/USDT) from cheapest protocol → swap to target via Jupiter → your logic → swap back → repay. All in one atomic TX. Fee = VAEA (2 bps) + swap cost (real-time).

---

## 11 SDK Features

### ⚡ 1. Turbo Mode — Local Instruction Builder

Build flash loan instructions **100% locally** in ~91µs. No API call, no HTTP, no network.

```typescript
import { localBuild, VAEA_LOOKUP_TABLE } from '@vaea/flash';

// ~0.09ms — deterministic PDA derivation, zero network
const { beginFlash, endFlash, expectedFeeNative } = localBuild({
  payer: wallet.publicKey,
  token: 'SOL',
  amount: 1000,
});

// Build your own VersionedTransaction for full control
const tx = new VersionedTransaction(
  new TransactionMessage({
    payerKey: wallet.publicKey,
    recentBlockhash: blockhash,
    instructions: [beginFlash, myArbIx, endFlash],
  }).compileToV0Message([VAEA_LOOKUP_TABLE])
);
```

**SDK build+send latency** (time until TX hits the network — on-chain confirmation is the same for all):

| Mode | RPC Calls | Build Time | Send-to-Network |
|---|---|---|---|
| **VAEA Turbo** | 2 (blockhash + send) | **~91µs** | **~100ms** |
| VAEA Standard | 3 (API + blockhash + send) | ~5ms | ~180ms |
| Direct Marginfi SDK | 5+ (banks, vaults, oracles…) | ~20ms | ~300-500ms |

> VAEA is faster because accounts are **pre-resolved into a local registry** instead of fetched via RPC each time. The on-chain execution uses the same protocols — the gain is in TX construction.

---

### 🔬 2. Simulation — Dry-Run Without Risk

```typescript
const result = await flash.simulate({
  token: 'SOL',
  amount: 1000,
  instructions: [myArbIx],
});

console.log(result.success);       // true/false
console.log(result.computeUnits);  // exact CU consumed
console.log(result.logs);          // full program logs
```

Uses Solana's `simulateTransaction` with `sigVerify: false`. Zero cost on failure.

---

### 🔗 3. Multi-Token Flash Loans

Borrow **multiple tokens atomically** in a single transaction with nested sandwich:

```typescript
await flash.borrowMulti({
  loans: [
    { token: 'SOL', amount: 1000 },
    { token: 'USDC', amount: 50000 },
  ],
  onFunds: async () => [myTriangularArbIx],
});
// Pattern: begin(SOL) → begin(USDC) → your logic → end(USDC) → end(SOL)
```

---

### 📊 4. Profitability Check

Know if your strategy is profitable **before sending**:

```typescript
const result = await flash.isProfitable({
  token: 'SOL',
  amount: 1000,
  expectedRevenue: 0.5,    // expected profit in SOL
  jitoTip: 0.01,
  priorityFee: 0.001,
});

console.log(result.recommendation);  // 'send' | 'wait' | 'abort'
console.log(result.netProfit);       // 0.289 SOL
```

Factors in: VAEA fee (0.02%), swap fees, network fee, priority fee, Jito tip.

---

### 🔄 5. Smart Retry

Automatic retry with error classification:

```typescript
await flash.executeLocal(params, {
  retry: { maxAttempts: 3, strategy: 'adaptive' },
  priorityMicroLamports: 1000,  // → 1500 → 2250 on retry
});
```

| Error Type | Action | Retried? |
|---|---|---|
| Blockhash expired | Rebuild with fresh blockhash | ✅ |
| Congestion | Escalate priority fee ×1.5 | ✅ |
| Program error | Never — fix your code | ❌ |

---

### 🛡️ 6. Jito Bundles

Private MEV-protected execution via Block Engine:

```typescript
await flash.executeLocal(params, {
  sendVia: 'jito',
  jito: { tip: 'competitive', region: 'amsterdam' },
});
```

| Strategy | Tip | Use Case |
|---|---|---|
| `'min'` | ~1–5K lamports | Testing |
| `'competitive'` | ~10–50K lamports | Most bots |
| `'aggressive'` | 100K+ lamports | High-value liquidations |

---

### 🔥 7. Warm Cache

Pre-warm capacity data for instant first call:

```typescript
const flash = new VaeaFlash({ connection, wallet, preWarm: true });
// polls /v1/capacity every 2s — getCapacity() returns instantly
```

---

### 🚧 8. Fee Guard

Auto-reject transactions exceeding your fee threshold:

```typescript
await flash.execute({ token: 'SOL', amount: 500, maxFeeBps: 15 });
// Throws VaeaError('FEE_TOO_HIGH') if fee > 0.15%
```

---

### 🎯 9. Auto Slippage

Dynamic slippage calculation per route:

```typescript
import { calculateSlippageBps } from '@vaea/flash';

calculateSlippageBps('auto', 'synthetic', 0.05);      // → 45 bps
calculateSlippageBps('aggressive', 'direct', 0.01);    // → 5 bps
calculateSlippageBps('safe', 'synthetic', 0.5);         // → 150 bps
```

---

### 🧠 10. executeSmart() — Smart Router

The Smart Router evaluates **all routes** — direct across 3 protocols + synthetic via Jupiter — and picks the cheapest path. Auto-splits across protocols when capacity is insufficient:

```typescript
// Smart Router finds cheapest path automatically
await flash.executeSmart({
  token: 'SOL',
  amount: 100_000,         // splits across Marginfi + Kamino + Jupiter Lend
  maxSources: 3,
  onRouteResolved: (route) => console.log(route), // debug callback
  onFunds: async () => [myLargeArbIx],
});
```

---

### 👁️ 11. readFlashState() — On-Chain Composability

Read the FlashState PDA for protocol integration and monitoring:

```typescript
import { readFlashState, deriveFlashStatePDA } from '@vaea/flash';

const pda = deriveFlashStatePDA(walletPubkey, tokenMint);
const state = await readFlashState(connection, pda);
// state.amount, state.fee, state.sourceTier, state.slot
```

---

## Fee Model

| Tier | `source_tier` | Fee | Use Case |
|---|---|---|---|
| **SDK** | `0` | **2 bps (0.02%)** | Bots, scripts, CLI tools |
| **UI** | `1` | **3 bps (0.03%)** | Frontend dApps, dashboards |
| **Protocol** | `2` | **5 bps (0.05%)** | On-chain CPI via `vaea-flash-ctx` crate |

```rust
// On-chain fee routing
let fee_bps = match source_tier {
    0 => config.fee_bps,       // SDK: 2 bps
    1 => config.ui_fee_bps,    // UI:  3 bps
    2 => config.cpi_fee_bps,   // CPI: 5 bps
    _ => return Err(FlashError::InvalidTier),
};
let fee = max(amount * fee_bps / 10_000, 1);  // min 1 lamport
```

| Route | Total Cost (SDK) | Breakdown |
|---|---|---|
| **Direct** (SOL, USDC, mSOL, BONK…) | **0.02%** | VAEA (2 bps) + source (0%) |
| **Synthetic LST** (INF, laineSOL) | **~0.05%** | VAEA (2 bps) + Sanctum swap (~0.03%) |
| **Synthetic mid-cap** (TRUMP, PENGU…) | **~0.10%** | VAEA (2 bps) + Jupiter swap (~0.08%) |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│             Your App / Bot                          │
│  SDK: TypeScript · Rust · Python                    │
│  ┌───────────────────────────────────────────────┐  │
│  │ Turbo: localBuild() — 0 API, ~91µs build      │  │
│  │ Smart: executeSmart() — Smart Router routing   │  │
│  └───────────────────────────────────────────────┘  │
└──────────────┬──────────────────────────────────────┘
               │ (if standard mode)
               ▼
┌─────────────────────────────────────────────────────┐
│       VAEA Flash Backend — Smart Router             │
│  Dynamic Discovery · Liquidity Matrix · Route Eval  │
│  /v1/route · /v1/matrix · /v1/discovery · /v1/build │
│  /v1/capacity · /v1/quote · /v1/health · /v1/sources│
│  /v1/capacity/aggregated                            │
└──────────────┬──────────────────────────────────────┘
               ▼
┌─────────────────────────────────────────────────────┐
│    VAEA Flash On-Chain Program (Zero-CPI)           │
│  begin_flash → your logic → end_flash               │
│  FlashState PDA: 99 B · Sysvar introspection        │
│  Config PDA: 3-tier fees (2/3/5 bps)                │
└────────┬────────────┬───────────┬────────────────────┘
         │            │           │
         ▼            ▼           ▼
   ┌──────────┐ ┌─────────┐ ┌──────────────┐
   │ Marginfi │ │ Kamino  │ │ Jupiter Lend │
   │ ~143 bks │ │ ~51 rsv │ │   ~39 rsv    │
   └──────────┘ └─────────┘ └──────────────┘
         │            │           │
         └────────────┴── Smart Router ──┘
              Picks cheapest path per token
                      │
              ┌───────┴───────┐
              │   Sanctum     │  (LSTs — synthetic)
              │   Jupiter     │  (any SPL — synthetic)
              └───────────────┘
```

VAEA Flash **owns no liquidity**. The Smart Router dynamically discovers tokens across 3 lending protocols, evaluates all routes (direct + synthetic), and picks the cheapest path. Multi-source splitting is automatic.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/v1/capacity` | Real-time borrowing capacity for all tokens (refreshes ~2s) |
| `GET` | `/v1/capacity/aggregated` | Per-source capacity breakdown (Marginfi / Kamino / Jupiter Lend) |
| `GET` | `/v1/quote?token=SOL&amount=1000&source=sdk` | Fee quote with full breakdown |
| `POST` | `/v1/build` | Build flash loan instructions (prefix + suffix) |
| `GET` | `/v1/route?token=SOL&amount=1000` | Smart Router — best route with cost analysis |
| `GET` | `/v1/matrix` | Liquidity matrix — all tokens × all protocols |
| `GET` | `/v1/sources` | Lending protocol list with token counts and fee tiers |
| `GET` | `/v1/discovery` | Dynamic token discovery summary across 3 protocols |
| `GET` | `/v1/health` | System health and protocol status |

Base URL: `https://api.vaea.fi`  
Rate limits: **30 req/sec** per IP, **500 req/sec** global

Full docs: [vaea.fi/flash/docs](https://vaea.fi/flash/docs)

---

## Error Handling

All SDK errors use the `VaeaError` class with typed error codes:

```typescript
import { VaeaFlash, VaeaError } from '@vaea/flash';

try {
  await flash.executeLocal(params);
} catch (err) {
  if (err instanceof VaeaError) {
    switch (err.code) {
      case 'FEE_TOO_HIGH':        // Fee > maxFeeBps
      case 'INSUFFICIENT_LIQUIDITY': // Amount > pool capacity
      case 'SLIPPAGE_EXCEEDED':   // Swap slippage > tolerance
      case 'TX_EXPIRED':          // Blockhash stale (auto-retried)
      case 'REPAY_FAILED':        // Repayment amount mismatch
      case 'ROUTE_UNAVAILABLE':   // All sources temporarily down
      case 'SIMULATION_FAILED':   // TX simulation failed
      case 'NETWORK_ERROR':       // Can't reach VAEA API
      default:
        console.log(`[${err.code}]: ${err.message}`);
    }
  }
}
```

---

## Complete Example — Arbitrage Bot

```typescript
import { VaeaFlash, VaeaError } from '@vaea/flash';
import { Connection, Keypair, SystemProgram } from '@solana/web3.js';
import fs from 'fs';

async function main() {
  const wallet = Keypair.fromSecretKey(
    new Uint8Array(JSON.parse(fs.readFileSync('~/.config/solana/id.json', 'utf-8')))
  );
  const flash = new VaeaFlash({
    connection: new Connection('https://api.devnet.solana.com'),
    wallet,
    preWarm: true,
  });

  try {
    // 1. Check profitability
    const profit = await flash.isProfitable({
      token: 'SOL', amount: 100,
      expectedRevenue: 0.1, jitoTip: 0.001,
    });

    if (profit.recommendation === 'abort') {
      console.log(`Skip: net=${profit.netProfit} SOL`);
      return;
    }

    // 2. Execute flash loan (Turbo + Jito)
    const sig = await flash.executeLocal({
      token: 'SOL',
      amount: 100,
      onFunds: async (ixs) => {
        ixs.push(myArbitrageInstruction);
        return ixs;
      },
    }, {
      sendVia: 'jito',
      jito: { tip: 'competitive' },
      retry: { maxAttempts: 3, strategy: 'adaptive' },
    });

    console.log('✅ Executed:', sig);
  } catch (err) {
    if (err instanceof VaeaError) {
      console.error(`[${err.code}]: ${err.message}`);
    } else throw err;
  } finally {
    flash.destroy();
  }
}

main();
```

---

## Devnet Testing

```
Program ID (devnet):  HoYiwkNB7a3gmZXEkTqLkborNDc976vKEUAzBm8YpK5E
Program ID (mainnet): Coming April 2026

ALT (devnet/mainnet): DjncKSi9KqtnFx6hFYa7ARmwJ7B4Y7UH3XpR2XEuXNJr
```

```bash
# Get devnet SOL
solana airdrop 2 --url devnet
```

---

## Performance

| Metric | Value |
|---|---|
| **Turbo build time** | **~91µs** (0.09ms, zero network) |
| **Turbo send-to-network** | **~100ms** (local build + 2 RPC) |
| **Standard send-to-network** | **~180ms** (1 HTTP + 2 RPC) |
| **TX overhead** | **36 bytes** (4 accounts via ALT compression) |
| **Compute Units** | ~25K CU (1.8% of TX budget) |
| **FlashState PDA** | 99 bytes |
| **Program size** | 235 KB |

---

## Security

| Property | Detail |
|---|---|
| **Instruction introspection** | `begin_flash` ↔ `end_flash` pairing verified via sysvar |
| **Atomicity** | If repay fails → entire TX reverts, no partial execution |
| **Non-custodial** | Tokens flow: lending protocol → you → lending protocol |
| **Permissionless** | No KYC, no registration, no approval needed |
| **Fee floor** | Minimum 1 lamport — prevents micro-loan evasion |
| **PDA isolation** | Seeds include `token_mint` — prevents cross-token collisions |
| **Zero data retention** | No database. On-chain state reads only |
| **Authority checks** | `require!` enforced on all admin operations |

---

## Roadmap

| Phase | Status | Description |
|---|---|---|
| **V2 Smart Router** | ✅ Live (Devnet) | Smart Router across 3 protocols, 120+ direct, any SPL synthetic, 11 SDK features |
| **Mainnet Launch** | 🔜 April 2026 | Production deployment, audit, npm + crates.io + PyPI publication |
| **vSOL** | 📋 R&D | Unlimited flash loans via synthetic mint/burn — zero congestion |

### ✨ vSOL — Unlimited Flash Loans (R&D)

Mint synthetic vSOL during a flash loan, burn at TX end — net supply change = 0. No pool to drain, zero congestion, unlimited capacity. **Backwards compatible** — SDK API stays the same.

---

## Repository Structure

```
vaea-flash/
├── programs/
│   └── vaea-flash/          # On-chain Anchor program
├── sdk/
│   ├── typescript/           # @vaea/flash — npm
│   ├── rust/                 # vaea-flash-sdk — crates.io
│   └── python/               # vaea-flash — PyPI
├── crates/
│   └── vaea-flash-ctx/       # Zero-CPI verification crate
├── backend/
│   ├── vaea-core/            # Smart Router engine (Rust)
│   ├── api/                  # REST API server (Axum)
│   └── scanner/              # Liquidity scanner (dynamic discovery)
├── frontend/
│   └── web/                  # Next.js dashboard — vaea.fi/flash
├── examples/
│   ├── typescript/           # TS example scripts
│   ├── rust/                 # Rust example scripts
│   └── python/               # Python example scripts
└── LICENSE                   # BSL-1.1
```

> The on-chain program source is included in this repository. The backend scanner is in a [separate private repository](https://github.com/vaea-protocol/vaea-core) for security.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## Community

- 🌐 **Website:** [vaea.fi](https://vaea.fi)
- 📖 **Docs:** [vaea.fi/flash/docs](https://vaea.fi/flash/docs)
- 🐦 **Twitter:** [@vaea_flash](https://x.com/vaea_flash)
- 💬 **Discord:** [discord.gg/Ttp3epNM](https://discord.gg/Ttp3epNM)

---

## License

VAEA Flash is currently licensed under the **Business Source License 1.1 (BSL-1.1)**.

- This license allows free use, modification, and integration (SDK and `vaea-flash-ctx` crate) for most purposes.
- It includes an **Additional Use Grant** that explicitly permits building on top of VAEA Flash (bots, protocols, dApps), but restricts operating a direct competing flash loan aggregator service during the BSL period.
- **Change Date**: March 27, 2030 — On this date, the license will automatically convert to the **MIT License** (or Apache 2.0).

We chose BSL to protect our investment during the early years while we build, secure, and stabilize the protocol. After the Change Date, the on-chain program, verification crate, and SDKs will become fully open source under a permissive license.

The Smart Router and liquidity discovery engine remain proprietary (closed-source) to maintain our competitive edge, similar to how many leading DeFi protocols protect their core algorithms.
