/**
 * Action: VAEA_CHECK_CAPACITY
 *
 * Discovery tool — always call FIRST to see what's available.
 */

import { z } from 'zod';
import type { Action } from '../types';
import type { VaeaApiClient } from '../api-client';

export function createCheckCapacityAction(client: VaeaApiClient): Action {
  return {
    name: 'VAEA_CHECK_CAPACITY',

    similes: [
      'check flash loan liquidity',
      'how much can i borrow',
      'available flash loan capital',
      'flash loan capacity',
      'get available tokens for flash loan',
      'borrowing power on solana',
      'what tokens have liquidity',
      'show me flash loan pools',
    ],

    description:
      'Check available flash loan liquidity across Kamino, Marginfi & Jupiter Lend. ' +
      'Returns max borrowable amount, USD value, source protocol, and route type for 65+ tokens. ' +
      'Use this FIRST to discover which tokens can be borrowed before calling any other VAEA tool.',

    examples: [
      [
        {
          input: {},
          output: {
            total_tokens: 67,
            tokens: [
              { symbol: 'SOL', max_amount: 85000, max_amount_usd: 12750000, source: 'kamino', status: 'available' },
              { symbol: 'USDC', max_amount: 42000000, max_amount_usd: 42000000, source: 'kamino', status: 'available' },
              { symbol: 'JitoSOL', max_amount: 15000, max_amount_usd: 2475000, source: 'marginfi', status: 'available' },
            ],
          },
          explanation: 'Called without arguments to list all available tokens and their capacities.',
        },
      ],
      [
        {
          input: { token: 'SOL' },
          output: {
            token: { symbol: 'SOL', mint: 'So11111111111111111111111111111111111111112', max_amount: 85000, max_amount_usd: 12750000, source: 'kamino', status: 'available' },
            total_available_tokens: 67,
          },
          explanation: 'Filtered for SOL only. Shows 85K SOL available via Kamino.',
        },
      ],
    ],

    schema: z.object({
      token: z
        .string()
        .optional()
        .describe('Filter by token symbol (e.g. "SOL", "USDC", "JitoSOL"). Omit to get ALL tokens.'),
    }),

    async handler(_agent, input) {
      const data = await client.getCapacity();

      if (input.token) {
        const symbol = input.token.toUpperCase();
        const filtered = data.tokens.filter(
          (t) => t.symbol.toUpperCase() === symbol || t.mint === input.token,
        );
        if (filtered.length === 0) {
          return {
            error: `Token '${input.token}' not found among ${data.tokens.length} available tokens.`,
            suggestion: `Try one of: ${data.tokens.slice(0, 10).map(t => t.symbol).join(', ')}`,
            action: 'Call VAEA_CHECK_CAPACITY without arguments to see all tokens.',
          };
        }
        return { token: filtered[0], total_available_tokens: data.tokens.length };
      }

      return {
        total_tokens: data.tokens.length,
        updated_at: new Date(data.updated_at * 1000).toISOString(),
        tokens: data.tokens.map((t) => ({
          symbol: t.symbol,
          mint: t.mint,
          max_amount: t.max_amount,
          max_amount_usd: t.max_amount_usd,
          source: t.source_protocol,
          status: t.status,
        })),
      };
    },
  };
}
