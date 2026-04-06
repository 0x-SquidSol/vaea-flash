<p align="center">
  <img src="frontend/web/public/Logo_noire.png" alt="VAEA" height="60" />
</p>

<h1 align="center">VAEA Flash</h1>

<p align="center">
  <strong>The flash loan infrastructure layer for Solana.<br/>
  One protocol. Three audiences. Sixty tokens.</strong>
</p>

<p align="center">
  <a href="https://vaea.fi/flash"><img alt="App" src="https://img.shields.io/badge/app-vaea.fi-29C1A2?style=flat-square" /></a>
  <a href="https://www.npmjs.com/package/@vaea/mcp-server"><img alt="MCP" src="https://img.shields.io/npm/v/@vaea/mcp-server?style=flat-square&color=823FFF&label=MCP" /></a>
  <a href="https://www.npmjs.com/package/@vaea/flash"><img alt="npm" src="https://img.shields.io/npm/v/@vaea/flash?style=flat-square&color=29C1A2" /></a>
  <a href="https://crates.io/crates/vaea-flash-sdk"><img alt="crates.io" src="https://img.shields.io/crates/v/vaea-flash-sdk?style=flat-square&color=FF718F" /></a>
  <a href="LICENSE"><img alt="License: BSL-1.1" src="https://img.shields.io/badge/license-BSL--1.1-blue?style=flat-square" /></a>
</p>

<p align="center">
  <a href="#-mcp--flash-loans-for-ai-agents">MCP for AI Agents</a> ·
  <a href="#-ctx--zero-cpi-verification-for-protocols">CTX for Protocols</a> ·
  <a href="#-sdk--flash-loan-toolkit-for-developers">SDK for Developers</a> ·
  <a href="https://vaea.fi/flash/docs">Docs</a> ·
  <a href="https://discord.gg/Ttp3epNM">Discord</a>
</p>

<p align="center">
  <img alt="Network" src="https://img.shields.io/badge/network-devnet-orange?style=flat-square" />
  <img alt="Mainnet" src="https://img.shields.io/badge/mainnet-April%202026-29C1A2?style=flat-square" />
</p>

---

VAEA Flash gives three different audiences access to flash loans on Solana — each through the interface that fits them:

| Audience | Product | What it does |
|:--|:--|:--|
| **AI Agents** | **[MCP Server](#-mcp--flash-loans-for-ai-agents)** | An MCP server (TypeScript + Rust) that lets any AI agent discover liquidity, plan routes, check profitability, and build atomic flash loan transactions. The agent brings the strategy — VAEA provides the capital and the plumbing. |
| **Protocols** | **[CTX No-CPI](#-ctx--zero-cpi-verification-for-protocols)** | A 102-byte PDA your Solana program reads to verify a flash loan is active — without consuming a single CPI level. Your program keeps its full 4-level depth. |
| **Bot Developers** | **[SDK](#-sdk--flash-loan-toolkit-for-developers)** | A TypeScript + Rust SDK that aggregates Marginfi, Kamino, and Jupiter Lend. One function call, automatic routing, zero-downtime failover, ~91µs local build. |

All three products connect to the same underlying infrastructure: the **VAEA on-chain program** and the **Smart Router** that routes across 3 lending protocols, 60+ tokens, with automatic failover.

---

## 🤖 MCP — Flash Loans for AI Agents

**Audience:** AI agents (Claude, GPT, Cursor, ElizaOS, GOAT SDK, Solana Agent Kit) that need capital for on-chain strategies.

**Problem:** AI agents can reason about arbitrage, liquidations, and DeFi strategies — but they can't access capital. They don't have wallets with millions in liquidity. They need a way to borrow, execute, and repay atomically.

**Solution:** The VAEA MCP server gives AI agents eyes (read liquidity, fees, routes) and hands (build complete atomic flash loan transactions). The agent brings its own strategy — VAEA provides the capital and the plumbing.

### How It Works

```
AI Agent (the brain — decides what to do)
│
│  vaea_get_capacity       → "What tokens are available? How much?"
│  vaea_find_best_route    → "What's the cheapest path for 5000 SOL?"
│  vaea_check_profitability → "Is my arb profitable after all fees?"
│
│  The agent decides ITS strategy (arb, liquidation, collateral swap...)
│
│  vaea_build_flash_loan   → VAEA returns the complete atomic TX
│     ┌──────────────────────────────────────────┐
│     │ ComputeBudget                            │ ← VAEA
│     │ begin_flash                              │ ← VAEA
│     │ borrow (Kamino/Marginfi/JupLend)         │ ← VAEA
│     │ ────────────────────────────────────────  │
│     │ >>> AGENT INSERTS ITS INSTRUCTIONS HERE < │ ← AGENT
│     │ (swap, liquidate, deposit, whatever)     │ ← AGENT
│     │ ────────────────────────────────────────  │
│     │ repay                                    │ ← VAEA
│     │ end_flash                                │ ← VAEA
│     └──────────────────────────────────────────┘
│
│  User signs → TX executes atomically on-chain
```

### MCP Tools (8)

| Tool | Type | Description |
|:--|:--|:--|
| `vaea_get_capacity` | 👁️ Eyes | Available liquidity — all tokens or filtered by symbol |
| `vaea_get_quote` | 👁️ Eyes | Exact fee breakdown for a specific flash loan |
| `vaea_find_best_route` | 👁️ Eyes | Optimal route via Truth Engine + reasoning |
| `vaea_check_profitability` | 👁️ Eyes | Is this strategy worth executing? send/wait/abort |
| `vaea_get_protocol_status` | 👁️ Eyes | Marginfi/Kamino/JupLend health + pause status |
| `vaea_get_liquidity_matrix` | 👁️ Eyes | Full token × protocol liquidity grid |
| `vaea_build_flash_loan` | 🤲 Hands | Complete atomic TX with all instructions |
| `vaea_build_sandwich` | 🤲 Hands | Prefix/suffix — agent adds its logic between |

### Quick Start

```json
// claude_desktop_config.json / cursor mcp config
{
  "mcpServers": {
    "vaea-flash": {
      "command": "npx",
      "args": ["-y", "@vaea/mcp-server"]
    }
  }
}
```

That's it. Your AI agent now has access to flash loan liquidity across 3 protocols and 60+ tokens.

### Security

- **No private keys** in the MCP server — it builds instructions, never signs
- **Atomic transactions** — if repay fails, everything reverts, zero risk
- **Fee guard** — `max_fee_bps` auto-rejects expensive routes

### MCP Packages

| Implementation | Path | Use case |
|:--|:--|:--|
| TypeScript | `mcp/typescript/` | Claude Desktop, Cursor, Windsurf |
| Rust | `mcp/rust/` | Low-latency agents, native bots |

---

## 🔐 CTX — Zero-CPI Verification for Protocols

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

## 🛠️ SDK — Flash Loan Toolkit for Developers

**Audience:** Bot developers, liquidators, arbitrageurs — anyone who writes code and needs instant capital on Solana.

**Problem:** Marginfi, Kamino, and Jupiter Lend each expose their own flash loan interface with different accounts, different fees, different constraints. If one protocol is paused or exploited, your bot breaks.

**Solution:** One SDK, three protocols, automatic routing with zero-downtime failover.

### 3-Line Flash Loan

```typescript
const flash = new VaeaFlash({ connection, wallet });

await flash.executeLocal({
  token: 'SOL',
  amount: 1000,
  onFunds: async () => [myArbIx],
});
```

The SDK resolves the token, derives all accounts locally, picks the cheapest protocol, builds the transaction in ~91µs, signs, and sends. No HTTP call. No API dependency.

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

### SDK Packages

| Package | Install | Language |
|:--|:--|:--|
| `@vaea/flash` | `npm i @vaea/flash` | TypeScript |
| `vaea-flash-sdk` | `cargo add vaea-flash-sdk` | Rust |

### Zero Downtime

| Scenario | Direct Integration | Via VAEA |
|:--|:--|:--|
| Protocol active | ✅ Works | ✅ Works |
| Protocol paused | ❌ Bot dead | ✅ Auto-reroutes |
| Protocol exploited | ❌ Bot dead | ✅ Auto-reroutes |
| Recovery time | Hours — manual code change | 0 seconds |

### Built-In Features

| Feature | What It Does |
|:--|:--|
| **Smart Router** | Compares all 3 protocols, picks the cheapest path |
| **Turbo Mode** | Local build in ~91µs — zero HTTP |
| **Jito Bundles** | Private MEV-protected execution |
| **Fee Guard** | Auto-rejects if fee exceeds threshold |
| **Profitability Check** | Factors in all costs before sending |
| **Smart Retry** | Adaptive retry with priority fee escalation |
| **Multi-Token** | Borrow SOL + USDC atomically in one TX |
| **Warm Cache** | Background polling for instant capacity reads |

---

## How the Three Products Connect

```
┌─────────────────────────────────────────────────────────────┐
│  AI Agent / Bot / Script / dApp                               │
│  Uses: MCP Server (agents) or SDK (devs)                     │
│  → Discovers liquidity → Plans route → Builds TX              │
│  → Smart Router picks cheapest across 3 protocols             │
│  → Creates FlashState PDA on-chain                            │
└────────┬────────────────────────────────────────────────────┘
         │ calls your program between borrow and repay
         ▼
┌─────────────────────────────────────────────────────────────┐
│  Your Solana Program                                         │
│  Uses: vaea-flash-ctx (CTX)                                  │
│  → Reads FlashState PDA (102 bytes, 0 CPI)                   │
│  → Verifies: amount, token, fee, slot + security fields      │
│  → Executes own logic with full 4-level CPI depth            │
└─────────────────────────────────────────────────────────────┘
```

The MCP server and SDK borrow capital. The CTX crate verifies the loan inside called programs. Together, they create a complete flash loan pipeline where the borrower gets aggregated liquidity and the called program gets Zero-CPI verification.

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
│  Consumers                                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐ │
│  │ MCP Server  │  │ SDK (TS)    │  │ SDK (Rust)      │ │
│  │ AI Agents   │  │ Bot devs    │  │ Bot devs        │ │
│  └──────┬──────┘  └──────┬──────┘  └────────┬────────┘ │
└─────────┼────────────────┼──────────────────┼──────────┘
          └────────────────┼──────────────────┘
                           ▼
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
        │  CTX — vaea-flash-ctx v2           │
        │  Reads FlashState PDA              │
        │  0 CPI · ~2K CU · 102 bytes       │
        │  Security: ix_index, gap, num_ix   │
        │  Used BY protocols only            │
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
├── mcp/
│   ├── typescript/           # @vaea/mcp-server (npm) — MCP for AI agents
│   └── rust/                 # vaea-mcp-server (Cargo) — MCP for AI agents
├── sdk/
│   ├── typescript/           # @vaea/flash (npm) — SDK for bot devs
│   └── rust/                 # vaea-flash-sdk (crates.io) — SDK for bot devs
├── crates/
│   └── vaea-flash-ctx/       # CTX: Zero-CPI verification for protocols
├── programs/
│   └── vaea-flash/           # On-chain Anchor program
├── frontend/
│   └── web/                  # vaea.fi/flash (Next.js)
├── examples/
│   ├── typescript/
│   └── rust/
└── LICENSE                   # BSL-1.1
```

---

## License & Open-Source Philosophy

### TL;DR

This repository is public and source-available under **[BSL-1.1](LICENSE)** (Business Source License). It automatically converts to **Apache 2.0** on **March 27, 2030**. The routing engine (backend/core) is in a separate private repository.

### Why BSL-1.1 and not MIT / Apache?

I'm going to be transparent about this, because I know it matters to the community.

Putting MIT or Apache on the public repo while keeping the core private would be **open-source theater** — it looks open, but the most critical piece (the Smart Router, the VTE, the scanner) isn't included. I don't want to pretend. BSL-1.1 is honest: you can read everything, use the SDK, integrate the CTX crate, build on top of VAEA — but you can't fork it to run a competing flash loan aggregator service. That's the only restriction.

### What's public vs private

| Component | Repo | License | Why |
|:--|:--|:--|:--|
| On-chain program | `vaea-flash` (this repo) | BSL-1.1 → Apache 2.0 | Full source, auditable by anyone |
| SDK (TypeScript + Rust) | `vaea-flash` (this repo) | BSL-1.1 → Apache 2.0 | Developers need to read and trust the code |
| MCP Server | `vaea-flash` (this repo) | BSL-1.1 → Apache 2.0 | AI agent builders need to inspect tools |
| CTX Crate | `vaea-flash` (this repo) | BSL-1.1 → Apache 2.0 | Protocols need to verify what they integrate |
| Frontend | `vaea-flash` (this repo) | BSL-1.1 → Apache 2.0 | Transparency |
| **Smart Router / VTE** | `vaea-core` (private) | Proprietary | Core competitive advantage |
| **Scanner** | `vaea-core` (private) | Proprietary | Core competitive advantage |
| **API backend** | `vaea-core` (private) | Proprietary | Core competitive advantage |

### The business reasoning

This is the same model used by many successful Solana projects. Jupiter keeps its routing engine private. Jito keeps its block engine private. Helius keeps its indexer private. They all have public SDKs and open interfaces, but the core infrastructure that makes them competitive stays proprietary — and nobody considers them bad actors for it.

VAEA is an infrastructure layer. The goal is to build a sustainable business that can fund long-term development, audits, and a team — not to release everything on day one and hope for donations. The BSL-1.1 license ensures that the code is **readable, auditable, and forkable for non-competing use** while protecting the business model during the critical growth phase.

### The path to full open-source

1. **March 27, 2030** — BSL automatically converts to Apache 2.0. Everything in this repo becomes fully permissive. No action required, no governance vote, no "maybe." It's written in the license.
2. **Before 2030** — As the ecosystem matures and VAEA establishes its position, I intend to progressively open more components. The on-chain program is the first candidate for an earlier MIT/Apache release — likely after the first formal security audit.
3. **The audit** — The first investment from any funding will be a professional security audit of the on-chain program. Until then, the program is deployed on mainnet for our own SDK and MCP to function, but **we explicitly recommend against using the CTX crate in production until the audit is complete**.

### What you CAN do

- ✅ Read and audit all public source code
- ✅ Use the SDK to build bots, scripts, and applications
- ✅ Use the MCP server with any AI agent
- ✅ Integrate the CTX crate in your Solana program
- ✅ Fork and modify for internal use, research, or education
- ✅ Contribute improvements via pull requests

### What you CANNOT do

- ❌ Operate a standalone, production-grade flash loan aggregator that directly competes with VAEA Flash (during the BSL period)

That's the only restriction. Everything else is permitted.

### A note on being a solo founder

I'm building VAEA as a solo founder — not because I don't value teams, but because I wanted every technical decision aligned with the vision before bringing people on. I've been an entrepreneur for 10 years. If VAEA gets funded, the first hire will be engineers, and the first expense will be a security audit. The BSL license protects the runway needed to make that happen responsibly.

<p align="center">
  <a href="https://vaea.fi">Website</a> ·
  <a href="https://vaea.fi/flash/docs">Docs</a> ·
  <a href="https://x.com/vaea_flash">Twitter</a> ·
  <a href="https://discord.gg/Ttp3epNM">Discord</a>
</p>
