# @vaea/goat-plugin

> The only flash loan aggregator on Solana — as a native GOAT SDK plugin.

## Install

```bash
npm install @vaea/goat-plugin
```

## Quick Start

### With LangChain

```typescript
import { getOnChainTools } from "@goat-sdk/adapter-langchain";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});
```

### With Vercel AI SDK

```typescript
import { getOnChainTools } from "@goat-sdk/adapter-vercel-ai";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});
```

### With ElizaOS

```typescript
import { vaeaFlash } from "@vaea/goat-plugin";

// Add to your ElizaOS agent config
plugins: [vaeaFlash()]
```

### Standalone (no framework)

```typescript
import { vaeaFlashTools } from "@vaea/goat-plugin";

const tools = vaeaFlashTools();
// tools[0].execute(walletClient, { token: "SOL" })
```

## Tools (5)

| Tool | Description |
|:--|:--|
| `vaea_check_capacity` | Available liquidity across 3 protocols (65+ tokens) |
| `vaea_get_quote` | Fee breakdown before borrowing |
| `vaea_find_best_route` | Cheapest route across Kamino/Marginfi/JupLend |
| `vaea_check_profitability` | Profit/loss after ALL fees (Jito tip included) |
| `vaea_build_flash_loan` | Build atomic TX — **auto-fills `user_pubkey` from wallet** |

### Wallet Auto-Fill

Unlike other plugins, `vaea_build_flash_loan` **automatically reads your wallet address** from the GOAT `walletClient`. The agent doesn't need to specify `user_pubkey` — it's filled in from the connected wallet.

### Error Recovery

When a token isn't found, the tool doesn't just error — it suggests alternatives:

```json
{
  "error": "Token 'XYZ' not found among 67 available tokens.",
  "suggestion": "Try one of: SOL, USDC, USDT, JitoSOL, JupSOL",
  "action": "Call vaea_check_capacity without token to see all."
}
```

## Architecture

```
@vaea/goat-plugin
├── vaeaFlash()                  → GoatPlugin (name, toolProviders, supportsChain)
│   └── VaeaFlashService         → 5 GoatTools
│       ├── checkCapacity()
│       ├── getQuote()
│       ├── findBestRoute()
│       ├── checkProfitability()
│       └── buildFlashLoan()     → auto-fill pubkey from walletClient
├── parameters.ts                → Zod schemas (separated per GOAT convention)
└── api-client.ts                → Self-contained HTTP client
```

## Chain Support

The plugin declares `supportsChain(chain) => chain.type === "solana"` — it will only be loaded when the wallet is a Solana wallet.

## Security

- ✅ **Build-only** — never signs, never sends
- ✅ **Atomic** — repay fails → everything reverts
- ✅ **Pubkey validation** — base58 checked before API call
- ✅ **Fee guard** — `max_fee_bps` parameter

## License

MIT
