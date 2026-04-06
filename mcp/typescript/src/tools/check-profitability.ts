import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function checkProfitabilityTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_check_profitability',
    description:
      'Check if a flash loan strategy is net-profitable after ALL costs: VAEA fee, Solana base fee, ' +
      'priority fee, and Jito tip. Returns: profitable (bool), net_profit (number), ' +
      'detailed cost breakdown, and a recommendation: "send" (clear profit), "wait" (marginal), or "abort" (loss). ' +
      'ALWAYS call this before building a transaction. Never execute an unprofitable strategy.',
    inputSchema: {
      type: 'object',
      properties: {
        token: { type: 'string', description: 'Token to borrow' },
        amount: { type: 'number', description: 'Borrow amount in human-readable units' },
        expected_revenue: {
          type: 'number',
          description: 'Expected gross revenue from your strategy, in the same token units as the amount (e.g. 0.5 for 0.5 SOL profit)',
        },
        jito_tip: { type: 'number', description: 'Jito bundle tip in SOL. Default: 0' },
        priority_fee: { type: 'number', description: 'Priority fee in SOL. Default: 0' },
      },
      required: ['token', 'amount', 'expected_revenue'],
    },
    async handler(args) {
      return client.checkProfitability({
        token: args.token as string,
        amount: args.amount as number,
        expected_revenue: args.expected_revenue as number,
        jito_tip: args.jito_tip as number | undefined,
        priority_fee: args.priority_fee as number | undefined,
      });
    },
  };
}
