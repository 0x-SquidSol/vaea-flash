import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function findBestRouteTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_find_best_route',
    description:
      'Find the optimal flash loan route using the VAEA Truth Engine (VTE). ' +
      'Evaluates ALL protocols (Marginfi, Kamino, Jupiter Lend), checks real-time liquidity, ' +
      'compares fees, and returns the best path with human-readable reasoning text. ' +
      'Also returns all alternative routes ranked by cost. ' +
      'Use this to make an informed routing decision before building a transaction.',
    inputSchema: {
      type: 'object',
      properties: {
        token: { type: 'string', description: 'Token symbol or mint address' },
        amount: { type: 'number', description: 'Amount in human-readable units' },
        max_fee_bps: {
          type: 'number',
          description: 'Max acceptable fee in basis points. Routes exceeding this are marked infeasible.',
        },
      },
      required: ['token', 'amount'],
    },
    async handler(args) {
      const token = args.token as string;
      const amount = args.amount as number;
      if (amount <= 0) throw new Error('Amount must be > 0');
      return client.findBestRoute(token, amount, {
        max_fee_bps: args.max_fee_bps as number | undefined,
      });
    },
  };
}
