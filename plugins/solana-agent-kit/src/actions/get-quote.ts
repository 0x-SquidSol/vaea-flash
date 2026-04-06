/**
 * Action: VAEA_GET_QUOTE
 *
 * Fee estimation — call BEFORE building a transaction.
 */

import { z } from 'zod';
import type { Action } from '../types';
import type { VaeaApiClient } from '../api-client';

export function createGetQuoteAction(client: VaeaApiClient): Action {
  return {
    name: 'VAEA_GET_QUOTE',

    similes: [
      'get flash loan quote',
      'flash loan fee estimate',
      'how much does a flash loan cost',
      'flash loan fees',
      'cost of borrowing',
      'quote for flash loan',
      'estimate flash loan cost',
    ],

    description:
      'Get a detailed fee quote for a flash loan BEFORE executing it. ' +
      'Returns fee breakdown (protocol fee + VAEA fee), total cost in SOL and USD, and price impact. ' +
      'Amount is in HUMAN units (1000 = 1000 SOL, not lamports).',

    examples: [
      [
        {
          input: { token: 'SOL', amount: 1000 },
          output: {
            token: 'SOL',
            amount: 1000,
            source_protocol: 'kamino',
            fees: {
              protocol_fee_sol: 0,
              vaea_fee_sol: 0.03,
              total_fee_sol: 0.03,
              total_fee_usd: 4.5,
              total_fee_pct: '0.003%',
            },
            price_impact: '0.001%',
          },
          explanation: 'Fee quote for borrowing 1000 SOL via Kamino: total cost ~0.03 SOL (~$4.50).',
        },
      ],
    ],

    schema: z.object({
      token: z.string().describe('Token symbol (e.g. "SOL", "USDC", "JitoSOL") or mint address.'),
      amount: z.number().positive().describe('Borrow amount in human-readable units (e.g. 1000 for 1000 SOL).'),
    }),

    async handler(_agent, input) {
      const quote = await client.getQuote(input.token, input.amount);
      return {
        token: quote.token,
        amount: quote.amount_requested,
        source_protocol: quote.source,
        fees: {
          protocol_fee_sol: quote.fee_breakdown.source_fee,
          vaea_fee_sol: quote.fee_breakdown.vaea_fee,
          total_fee_sol: quote.fee_breakdown.total_fee_sol,
          total_fee_usd: quote.fee_breakdown.total_fee_usd,
          total_fee_pct: `${quote.fee_breakdown.total_fee_pct}%`,
        },
        price_impact: `${quote.price_impact}%`,
        valid_until: new Date(quote.valid_until * 1000).toISOString(),
      };
    },
  };
}
