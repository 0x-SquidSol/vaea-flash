---
name: vaea-flash
description: Flash loan aggregator for Solana — build atomic flash loan transactions across Kamino, Marginfi & Jupiter Lend. SDK, AI agent plugins (Solana Agent Kit, GOAT SDK), and MCP server for Claude/Cursor.
---

Build flash loan powered applications on Solana with VAEA Flash — the only flash loan aggregator that routes across Kamino, Marginfi, and Jupiter Lend to find the cheapest liquidity for 65+ tokens.

VAEA Flash provides:
- **Flash Loan Aggregation**: Borrow any token at the cheapest rate across 3 protocols
- **Atomic Transactions**: Prefix/suffix instruction pattern — if repay fails, everything reverts
- **AI Agent Plugins**: Native plugins for Solana Agent Kit v2 and GOAT SDK
- **Build-Only Security**: Never signs, never sends — the agent or user signs separately
- **Fee Optimization**: Automatic route selection for lowest cost

## Installation

### For AI Agents (Solana Agent Kit v2)
```bash
npm install @vaea/solana-agent-kit-plugin
```

### For AI Agents (GOAT SDK / LangChain / Vercel AI / ElizaOS)
```bash
npm install @vaea/goat-plugin
```

### For Bot Developers (SDK)
```bash
npm install @vaea/flash-sdk
```

## Core Concepts

### Flash Loan Structure
Every VAEA flash loan follows this atomic pattern:
```
[prefix_instructions]  →  borrow tokens from protocol
[YOUR INSTRUCTIONS]    →  swap, arb, liquidate, etc.
[suffix_instructions]  →  repay tokens + fees
```

If the suffix (repay) fails, the ENTIRE transaction reverts. Zero risk of losing funds.

### Protocol Routing
VAEA aggregates across 3 flash loan sources:

| Protocol | Tokens | Fee |
|----------|--------|-----|
| Kamino (K-Lend) | 30+ | ~0.1 bps |
| Marginfi | 20+ | 0 bps |
| Jupiter Lend | 15+ | 0 bps |

VAEA adds a flat 2 bps (0.02%) aggregation fee. Total cost: 0-2.1 bps per flash loan.

## Solana Agent Kit v2 Plugin

### Setup
```typescript
import { SolanaAgentKit } from "solana-agent-kit";
import { VaeaFlashPlugin } from "@vaea/solana-agent-kit-plugin";

const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
  .use(VaeaFlashPlugin());
```

The agent now has 5 actions:

### Action 1: VAEA_CHECK_CAPACITY
Discover available tokens and liquidity. Always call FIRST.
```typescript
// Agent prompt: "What tokens can I flash borrow?"
// The agent calls:
const result = await agent.methods.vaea_get_capacity();
// Returns: { total_tokens: 67, tokens: [{ symbol: "SOL", max_amount: 85000, ... }] }
```

### Action 2: VAEA_GET_QUOTE
Get fee estimate before borrowing.
```typescript
// Agent prompt: "How much would it cost to borrow 1000 SOL?"
const quote = await agent.methods.vaea_get_quote("SOL", 1000);
// Returns: { total_fee_sol: 0.03, total_fee_usd: 4.5, source: "kamino" }
```

### Action 3: VAEA_FIND_BEST_ROUTE
Compare all protocols to find cheapest source.
```typescript
// Agent prompt: "Find the cheapest flash loan for 5000 USDC"
const route = await agent.methods.vaea_find_route("USDC", 5000);
// Returns: { best_route: { protocol: "marginfi", cost_bps: 0 }, candidates: [...] }
```

### Action 4: VAEA_CHECK_PROFITABILITY
Verify trade is profitable after ALL fees (VAEA + gas + Jito tip).
```typescript
// Agent prompt: "Is this arb profitable?"
// Internally calculates: expected_revenue - (vaea_fee + network_fee + jito_tip)
// Returns: { verdict: "✅ PROFITABLE", net_profit_sol: 0.12 }
```

### Action 5: VAEA_BUILD_FLASH_LOAN
Build the atomic transaction.
```typescript
// Agent prompt: "Build a 1000 SOL flash loan for my wallet"
const tx = await agent.methods.vaea_build({
  token: "SOL",
  amount: 1000,
  user_pubkey: "7nYvRrpJLDfWZqxfhBFSGQ8n1KFjxJHf2bnvStRcSVEv"
});
// Returns: { prefix_instructions: [...], suffix_instructions: [...], lookup_tables: [...] }
```

### Assembling the Transaction
```typescript
import { VersionedTransaction, TransactionMessage } from "@solana/web3.js";

// 1. Get flash loan instructions
const fl = await agent.methods.vaea_build({ token: "SOL", amount: 1000, user_pubkey: pubkey });

// 2. Your custom instructions (swap, arb, liquidation, etc.)
const myInstructions = [
  // ... your swap instruction
  // ... your arb instruction
];

// 3. Assemble: prefix → your logic → suffix
const allInstructions = [
  ...fl.prefix_instructions,
  ...myInstructions,
  ...fl.suffix_instructions,
];

// 4. Build VersionedTransaction with lookup tables
const message = new TransactionMessage({
  payerKey: wallet.publicKey,
  recentBlockhash: blockhash,
  instructions: allInstructions,
}).compileToV0Message(fl.lookup_tables);

const tx = new VersionedTransaction(message);
tx.sign([wallet]);

// 5. Send via RPC or Jito
const sig = await connection.sendTransaction(tx);
```

## GOAT SDK Plugin

### Setup with LangChain
```typescript
import { getOnChainTools } from "@goat-sdk/adapter-langchain";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});
```

### Setup with Vercel AI SDK
```typescript
import { getOnChainTools } from "@goat-sdk/adapter-vercel-ai";
import { solana } from "@goat-sdk/wallet-solana";
import { vaeaFlash } from "@vaea/goat-plugin";

const tools = await getOnChainTools({
  wallet: solana({ connection, keypair }),
  plugins: [vaeaFlash()],
});
```

### Setup with ElizaOS
```typescript
import { vaeaFlash } from "@vaea/goat-plugin";
// Add to your agent's plugins array
plugins: [vaeaFlash()]
```

### Wallet Auto-Fill
The GOAT plugin automatically reads `user_pubkey` from the connected wallet. The agent doesn't need to ask for it:
```typescript
// The agent just calls:
// vaea_build_flash_loan({ token: "SOL", amount: 1000 })
// user_pubkey is auto-filled from walletClient.getAddress()
```

### Available Tools
| Tool | Description |
|------|-------------|
| `vaea_check_capacity` | Available liquidity across 3 protocols |
| `vaea_get_quote` | Fee breakdown before borrowing |
| `vaea_find_best_route` | Cheapest route comparison |
| `vaea_check_profitability` | Profit/loss after ALL fees |
| `vaea_build_flash_loan` | Build atomic TX with wallet auto-fill |

## TypeScript SDK (for Bots)

### Direct API Usage
```typescript
import { VaeaApiClient } from "@vaea/flash-sdk";

const client = new VaeaApiClient({ apiUrl: "https://api.vaea.fi" });

// Check capacity
const capacity = await client.getCapacity();
console.log(`${capacity.tokens.length} tokens available`);

// Get quote
const quote = await client.getQuote("SOL", 1000);
console.log(`Fee: ${quote.fee_breakdown.total_fee_sol} SOL`);

// Find best route
const route = await client.findBestRoute("SOL", 1000);
console.log(`Best: ${route.candidates[0].protocol} at ${route.candidates[0].total_cost_bps} bps`);

// Build flash loan
const fl = await client.build({
  token: "SOL",
  amount: 1000,
  user_pubkey: wallet.publicKey.toBase58(),
});
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/capacity` | GET | All available tokens and max amounts |
| `/v1/quote?token=SOL&amount=1000` | GET | Fee breakdown for a specific loan |
| `/v1/route?token=SOL&amount=1000` | GET | Compare all protocol routes |
| `/v1/build` | POST | Build flash loan instructions |
| `/v1/matrix` | GET | Full liquidity matrix across all protocols |

**Base URL**: `https://api.vaea.fi`

## Security Model

### Build-Only Architecture
- VAEA **never** has access to private keys
- Instructions are returned as serialized data — the agent or user signs separately
- No custodial risk

### Atomic Transactions
- Flash loan borrow + repay happen in the **same transaction**
- If repay fails (insufficient funds, slippage, etc.), the entire TX reverts
- Zero risk of keeping borrowed funds or losing collateral

### Input Validation
- All public keys are validated as base58 (32-44 chars) before API calls
- Amounts must be positive numbers in human units
- Optional `max_fee_bps` parameter auto-rejects expensive routes

## Common Errors

### Error: Token Not Found
**Cause**: The requested token symbol doesn't match any available token.
**Solution**: Call `vaea_check_capacity` first to see all available tokens. Symbols are case-insensitive. You can also use mint addresses directly.

### Error: Insufficient Liquidity
**Cause**: The requested amount exceeds available liquidity for that token.
**Solution**: Call `vaea_check_capacity` to see the `max_amount` for each token. Consider splitting across multiple tokens or reducing the amount.

### Error: Transaction Too Large
**Cause**: The flash loan instructions + your custom instructions exceed Solana's 1232-byte TX limit.
**Solution**: Use the `lookup_tables` returned by `vaea_build` in your VersionedTransaction to compress account addresses.

### Error: Repay Failed (TX Reverted)
**Cause**: Your custom instructions didn't produce enough tokens to cover borrow + fees.
**Solution**: This is expected behavior — the atomicity guarantee worked. Check your swap/arb logic and ensure it produces enough output to cover the borrowed amount + VAEA fee.

## Program Addresses

| Resource | Address |
|----------|---------|
| VAEA Flash Program | `VAEAf1ashXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX` |
| VAEA Fee Vault | See `/v1/capacity` response |
| Kamino K-Lend | `KLend2g3cP87ber41qQDzWpAFuqP2tCxDqC8S3k7L1U` |
| Marginfi | `MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA` |

## Use Cases

### Arbitrage
Borrow token A, swap on DEX 1, swap back on DEX 2, repay token A + fee, keep profit.

### Liquidation
Borrow repay token, liquidate unhealthy position, receive collateral at discount, swap collateral to repay token, repay + fee, keep surplus.

### Collateral Swap
Borrow new collateral token, deposit to lending protocol, withdraw old collateral, swap old to new, repay + fee.

### Leverage
Borrow additional tokens, deposit as collateral, borrow more against it, repeat within single TX.

## References

- [VAEA Flash Documentation](https://vaea.fi/flash/docs)
- [VAEA API Reference](https://api.vaea.fi)
- [Agent Kit Plugin (NPM)](https://www.npmjs.com/package/@vaea/solana-agent-kit-plugin)
- [GOAT Plugin (NPM)](https://www.npmjs.com/package/@vaea/goat-plugin)
- [GitHub Repository](https://github.com/vaea-fi/vaea-flash)
- [Kamino K-Lend Docs](https://docs.kamino.finance)
- [Marginfi Docs](https://docs.marginfi.com)
