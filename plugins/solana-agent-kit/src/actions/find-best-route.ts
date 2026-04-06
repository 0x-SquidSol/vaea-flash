/**
 * Action: VAEA_FIND_BEST_ROUTE
 *
 * Route optimization — compares all protocols to find cheapest source.
 */

import { z } from 'zod';
import type { Action } from '../types';
import type { VaeaApiClient } from '../api-client';

export function createFindBestRouteAction(client: VaeaApiClient): Action {
  return {
    name: 'VAEA_FIND_BEST_ROUTE',

    similes: [
      'find cheapest flash loan',
      'compare flash loan protocols',
      'best route for flash loan',
      'optimize flash loan cost',
      'which protocol is cheapest',
      'compare kamino marginfi jupiter',
      'lowest cost liquidity',
      'route optimization',
    ],

    description:
      'Find the cheapest flash loan route across Kamino, Marginfi & Jupiter Lend. ' +
      'Compares all protocols and returns the optimal source with cost breakdown and reasoning. ' +
      'This is what makes VAEA unique — no other tool aggregates flash loan sources on Solana.',

    examples: [
      [
        {
          input: { token: 'SOL', amount: 5000 },
          output: {
            token: 'SOL',
            amount: 5000,
            amount_usd: 750000,
            best_route: { protocol: 'kamino', total_cost_bps: 2, total_cost_usd: 1.5 },
            all_candidates: [
              { protocol: 'kamino', available: 85000, cost_bps: 2, feasible: true },
              { protocol: 'marginfi', available: 50000, cost_bps: 2, feasible: true },
              { protocol: 'jupiter_lend', available: 30000, cost_bps: 2, feasible: true },
            ],
            reasoning: 'Kamino selected: lowest cost at 2 bps with sufficient liquidity (85K > 5K).',
          },
          explanation: 'All 3 protocols have SOL liquidity. Kamino wins with lowest cost and highest capacity.',
        },
      ],
    ],

    schema: z.object({
      token: z.string().describe('Token symbol or mint address.'),
      amount: z.number().positive().describe('Borrow amount in human units.'),
    }),

    async handler(_agent, input) {
      const route = await client.findBestRoute(input.token, input.amount);
      return {
        token: route.token_symbol,
        amount: route.amount,
        amount_usd: route.amount_usd,
        best_route: route.candidates[0]
          ? {
              protocol: route.candidates[0].protocol,
              total_cost_bps: route.candidates[0].total_cost_bps,
              total_cost_usd: route.candidates[0].total_cost_usd,
            }
          : null,
        all_candidates: route.candidates.map((c) => ({
          protocol: c.protocol,
          available: c.available_liquidity,
          cost_bps: c.total_cost_bps,
          cost_usd: c.total_cost_usd,
          feasible: c.feasible,
        })),
        reasoning: route.reasoning,
      };
    },
  };
}
