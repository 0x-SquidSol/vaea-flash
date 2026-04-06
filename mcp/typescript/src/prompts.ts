/**
 * MCP Prompts — pre-built strategy templates for AI agents.
 */

export const PROMPT_DEFINITIONS = [
  {
    name: 'flash_arbitrage',
    description: 'Step-by-step flash loan arbitrage strategy using VAEA.',
    arguments: [
      { name: 'token', description: 'Token to borrow (e.g. SOL, USDC)', required: true },
      { name: 'amount', description: 'Amount to borrow', required: true },
      { name: 'dex_buy', description: 'DEX to buy on (e.g. Orca)', required: false },
      { name: 'dex_sell', description: 'DEX to sell on (e.g. Raydium)', required: false },
    ],
  },
  {
    name: 'flash_liquidation',
    description: 'Flash loan liquidation of an undercollateralized position.',
    arguments: [
      { name: 'protocol', description: 'Protocol with the position (e.g. Marginfi)', required: true },
      { name: 'token', description: 'Collateral token', required: true },
      { name: 'amount', description: 'Estimated amount needed', required: false },
    ],
  },
  {
    name: 'flash_collateral_swap',
    description: 'Swap collateral in a lending position without closing it.',
    arguments: [
      { name: 'from_token', description: 'Current collateral token', required: true },
      { name: 'to_token', description: 'Target collateral token', required: true },
      { name: 'lending_protocol', description: 'Where the position is', required: true },
    ],
  },
];

export function getPromptMessages(name: string, args: Record<string, string>): Array<{ role: 'user'; content: { type: 'text'; text: string } }> {
  switch (name) {
    case 'flash_arbitrage':
      return [{ role: 'user', content: { type: 'text', text:
`You are a Solana DeFi agent. Execute a flash loan arbitrage using VAEA Flash.

**Borrow ${args.amount ?? '1000'} ${args.token ?? 'SOL'} → Buy on ${args.dex_buy ?? 'Orca'} → Sell on ${args.dex_sell ?? 'Raydium'} → Repay → Keep profit.**

Steps:
1. \`vaea_get_capacity\` — verify token availability + get mint address + decimals
2. \`vaea_find_best_route\` — find cheapest flash loan path
3. \`vaea_check_profitability\` — is this trade worth it after fees?
4. If recommendation="send": \`vaea_build_flash_loan\` — construct the atomic TX
5. Insert your swap instructions at the insertion point indicated in the response
6. Present the complete TX to the user for signing

Rules:
- Flash loans are ATOMIC: repay fails → everything reverts → zero risk
- VAEA fee: flat 2 bps (0.02%)
- Amount for build tool must be in NATIVE units (multiply by 10^decimals)
- Always check profitability BEFORE building` }}];

    case 'flash_liquidation':
      return [{ role: 'user', content: { type: 'text', text:
`You are a Solana liquidation agent. Use VAEA Flash to liquidate a position on ${args.protocol ?? 'Marginfi'}.

**Borrow ${args.amount ?? '500'} ${args.token ?? 'SOL'} → Liquidate position → Receive collateral + bonus → Swap back → Repay.**

Steps:
1. \`vaea_get_capacity\` — check availability + resolve mint
2. \`vaea_find_best_route\` — optimal route
3. \`vaea_check_profitability\` — expected_revenue = liquidation bonus - swap slippage
4. \`vaea_build_flash_loan\` — build atomic TX
5. Insert liquidation + swap instructions at the insertion point
6. Present TX for user signing

Liquidation bonus is typically 5-10%. The atomic nature means zero capital at risk.` }}];

    case 'flash_collateral_swap':
      return [{ role: 'user', content: { type: 'text', text:
`You are helping swap collateral on ${args.lending_protocol ?? 'Kamino'} from ${args.from_token ?? 'SOL'} to ${args.to_token ?? 'USDC'}.

**Borrow ${args.to_token} → Deposit as new collateral → Withdraw ${args.from_token} → Swap to ${args.to_token} → Repay.**

Steps:
1. \`vaea_get_capacity\` — check ${args.to_token} availability
2. \`vaea_find_best_route\` — cheapest route
3. \`vaea_check_profitability\` — expected_revenue=0 (utility op, not profit), check cost is acceptable
4. \`vaea_build_sandwich\` — get prefix/suffix, you control the middle
5. Insert: deposit → withdraw → swap instructions between prefix and suffix
6. Present TX for signing

This avoids the much larger cost of closing and reopening the position.` }}];

    default:
      throw new Error(`Unknown prompt: ${name}`);
  }
}
