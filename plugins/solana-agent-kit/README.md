# @vaea/solana-agent-kit-plugin

> The only flash loan aggregator on Solana — as a native Solana Agent Kit v2 plugin.

## Install

```bash
npm install @vaea/solana-agent-kit-plugin
```

## Quick Start

```typescript
import { SolanaAgentKit } from "solana-agent-kit";
import { VaeaFlashPlugin } from "@vaea/solana-agent-kit-plugin";

const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
  .use(VaeaFlashPlugin());
```

That's it. The agent now has 5 flash loan actions.

## Actions (5)

| Action | What it does |
|:--|:--|
| `VAEA_CHECK_CAPACITY` | Discover available tokens & liquidity (65+) |
| `VAEA_GET_QUOTE` | Fee estimate before borrowing |
| `VAEA_CHECK_PROFITABILITY` | Verify trade is profitable after ALL fees |
| `VAEA_FIND_BEST_ROUTE` | Compare Kamino vs Marginfi vs JupLend |
| `VAEA_BUILD_FLASH_LOAN` | Build the atomic transaction |

### LLM-Optimized

Each action includes:
- **Similes** — 8+ natural language aliases (e.g. "how much can I borrow", "temporary capital")
- **Examples** — Input/output pairs that teach the LLM how to call the tool correctly
- **Recovery hints** — If a token is not found, suggests alternatives and next action

### Direct Methods

For programmatic use (without LLM), the plugin also exposes `agent.methods`:

```typescript
const capacity = await agent.methods.vaea_get_capacity();
const quote = await agent.methods.vaea_get_quote("SOL", 1000);
const tx = await agent.methods.vaea_build({ token: "SOL", amount: 1000, user_pubkey: "..." });
```

## How Flash Loans Work

```
[prefix: begin_flash + borrow] → [YOUR LOGIC: swap/arb/liquidate] → [suffix: repay + end_flash]
```

The transaction is **atomic** — if repay fails, everything reverts. **Zero risk of losing funds.**

## Security

- ✅ **Build-only** — never signs, never sends
- ✅ **Fee guard** — `max_fee_bps` auto-rejects expensive routes
- ✅ **Pubkey validation** — base58 check before API call
- ✅ **Profitability check** — includes Jito tip + priority fee in calculation

## Protocols

| Protocol | Tokens | Fee |
|:--|:--|:--|
| Kamino | 30+ | 0.1 bps |
| Marginfi | 20+ | 0 bps |
| Jupiter Lend | 15+ | 0 bps |

VAEA adds a flat **2 bps** (0.02%) on top.

## License

MIT
