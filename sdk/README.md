<p align="center">
  <img src="../frontend/web/public/Logo_noire.png" alt="VAEA" height="60" />
</p>

<h1 align="center">VAEA Flash — SDK</h1>

<p align="center">
  <strong>Flash loan any SPL token in one line of code.<br/>
  Aggregates Marginfi, Kamino & Jupiter Lend with automatic routing and zero-downtime failover.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@vaea/flash"><img alt="npm" src="https://img.shields.io/npm/v/@vaea/flash?style=flat-square&color=29C1A2" /></a>
  <a href="https://crates.io/crates/vaea-flash-sdk"><img alt="crates.io" src="https://img.shields.io/crates/v/vaea-flash-sdk?style=flat-square&color=FF718F" /></a>
  <a href="../LICENSE"><img alt="License: BSL-1.1" src="https://img.shields.io/badge/license-BSL--1.1-blue?style=flat-square" /></a>
</p>

---

## Two implementations, same capabilities

| | TypeScript | Rust |
|---|---|---|
| **Package** | `@vaea/flash` | `vaea-flash-sdk` |
| **Install** | `npm i @vaea/flash` | `cargo add vaea-flash-sdk` |
| **Runtime** | Node.js 18+ | Native |
| **Build time** | ~91µs local | ~91µs local |
| **Use case** | Scripts, bots, dApps | High-perf bots, on-chain programs |

Both are identical in capability: same routing, same protocols, same features.

---

## Quick Start

### TypeScript

```typescript
import { VaeaFlash } from '@vaea/flash';

const flash = new VaeaFlash({ connection, wallet });

await flash.executeLocal({
  token: 'SOL',
  amount: 1000,
  onFunds: async () => [myArbIx],
});
```

### Rust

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

---

## What Happens Under the Hood

1. `localBuild()` derives all accounts (FlashState PDA, config, fee vault) — deterministic, zero RPC
2. Smart Router checks which protocols have enough liquidity
3. If a protocol is paused or exploited → auto-reroutes to another source. Zero downtime
4. If no single source has enough → splits across two (e.g. 60% Kamino + 40% JupLend)
5. Transaction assembled with ALT compression (saves ~124 bytes)

---

## Use Cases

| Use Case | Flow |
|:--|:--|
| **Liquidation** | Borrow collateral → liquidate position → receive bonus → repay |
| **Arbitrage** | Borrow on VAEA → buy on Orca → sell on Raydium → repay with profit |
| **Collateral swap** | Borrow new collateral → deposit → withdraw old → swap → repay |
| **Debt refinancing** | Borrow → repay expensive debt → re-borrow at lower rate |

---

## Zero Downtime

Protocols go down. Marginfi was paused in March 2026. Drift was exploited April 1st for $285M.

| Scenario | Direct Integration | Via VAEA |
|:--|:--|:--|
| Protocol active | ✅ Works | ✅ Works |
| Protocol paused | ❌ Bot dead | ✅ Auto-reroutes |
| Protocol exploited | ❌ Bot dead | ✅ Auto-reroutes |
| Recovery time | Hours — manual | 0 seconds |

---

## Features

| Feature | Description |
|:--|:--|
| **Smart Router** | Compares 3 protocols, picks cheapest path, auto-reroutes if source down |
| **Turbo Mode** | Local build in ~91µs — zero HTTP, zero API |
| **Simulation** | Dry-run via `simulateTransaction` before sending |
| **Multi-Token** | Borrow SOL + USDC atomically (nested sandwich) |
| **Jito Bundles** | Private MEV-protected execution |
| **Fee Guard** | `maxFeeBps` — auto-rejects expensive routes |
| **Profitability Check** | `isProfitable()` — factors in all costs |
| **Smart Retry** | Adaptive retry with priority fee escalation |
| **Warm Cache** | Background polling for instant capacity reads |

---

## TX Performance

| Configuration | TX Size | CU | Accounts | Fee |
|:--|:--|:--|:--|:--|
| Kamino (solo) | 345 B | 78K | 12 | 0.1 bps |
| Marginfi (solo) | 406 B | — | 13 | 0 bps |
| Jupiter Lend (solo) | 352 B | 126K | 16 | 0 bps |
| Kamino + JupLend (dual) | 452 B | 209K | 22 | 0.1 bps |
| Triple (all 3) | 614 B | — | 30 | 0.1 bps |

> VAEA fee: flat 2 bps (0.02%) on top.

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
      case 'TX_EXPIRED':             // Blockhash stale
      case 'ROUTE_UNAVAILABLE':      // All sources down
      case 'SIMULATION_FAILED':      // TX simulation failed
    }
  }
}
```

---

## SDK vs MCP

| | SDK | MCP |
|:--|:--|:--|
| **For** | Developers writing code | AI agents (Claude, GPT, ElizaOS) |
| **Interface** | TypeScript/Rust functions | MCP tools over stdio |
| **Signing** | SDK signs with your wallet | Agent builds TX, user signs |
| **Routing** | Automatic, local | Via API |
| **Use when** | You write the bot yourself | An AI agent executes strategies |

Both connect to the same VAEA infrastructure and protocols.

---

## Structure

```
sdk/
├── typescript/
│   ├── src/
│   │   ├── index.ts          # Main entry — VaeaFlash class
│   │   ├── client.ts         # HTTP client
│   │   ├── local-builder.ts  # ~91µs local TX builder
│   │   ├── profitability.ts  # Cost analysis
│   │   ├── jito.ts           # Jito bundle support
│   │   ├── retry.ts          # Smart retry logic
│   │   ├── slippage.ts       # Slippage protection
│   │   ├── warm-cache.ts     # Background cache
│   │   └── types.ts          # TypeScript interfaces
│   └── package.json
│
└── rust/
    ├── src/
    │   ├── lib.rs             # Main entry
    │   ├── client.rs          # HTTP client
    │   ├── local_builder.rs   # Local TX builder
    │   ├── profitability.rs   # Cost analysis
    │   ├── jito.rs            # Jito bundle support
    │   ├── slippage.rs        # Slippage protection
    │   ├── warm_cache.rs      # Background cache
    │   └── types.rs           # Rust types
    └── Cargo.toml
```

---

## License

BSL-1.1
