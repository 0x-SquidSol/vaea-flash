/**
 * Action: VAEA_CHECK_PROFITABILITY
 *
 * Safety check — ALWAYS call before executing a flash loan trade.
 */

import { z } from 'zod';
import type { Action } from '../types';
import type { VaeaApiClient } from '../api-client';

export function createCheckProfitabilityAction(client: VaeaApiClient): Action {
  return {
    name: 'VAEA_CHECK_PROFITABILITY',

    similes: [
      'is this trade profitable',
      'check if flash loan is worth it',
      'will i make money',
      'profit check',
      'calculate net profit',
      'flash loan profitability',
      'should i execute this trade',
      'cost benefit analysis',
    ],

    description:
      'Calculate whether a flash loan trade is PROFITABLE after ALL fees (VAEA fee, gas, Jito tip, priority fee). ' +
      'ALWAYS use this before executing a trade. Returns a clear verdict with net profit/loss. ' +
      'This is a safety guard — skipping it risks unprofitable transactions.',

    examples: [
      [
        {
          input: { token: 'SOL', amount: 1000, expected_revenue_sol: 0.15 },
          output: {
            verdict: '✅ PROFITABLE',
            expected_revenue_sol: 0.15,
            costs: { vaea_fee: 0.03, network_fee: 0.000005, priority_fee: 0, jito_tip: 0, total_cost: 0.030005 },
            net_profit_sol: 0.119995,
            recommendation: 'Execute: +0.119995 SOL profit after all fees.',
          },
          explanation: 'A 1000 SOL flash loan arb with 0.15 SOL expected revenue is profitable after fees.',
        },
      ],
      [
        {
          input: { token: 'SOL', amount: 100, expected_revenue_sol: 0.001, jito_tip_sol: 0.005 },
          output: {
            verdict: '❌ NOT PROFITABLE',
            expected_revenue_sol: 0.001,
            costs: { vaea_fee: 0.003, network_fee: 0.000005, priority_fee: 0, jito_tip: 0.005, total_cost: 0.008005 },
            net_profit_sol: -0.007005,
            recommendation: 'Skip: -0.007005 SOL loss. The trade costs more than it earns.',
          },
          explanation: 'Revenue too low to cover fees + Jito tip. Agent should skip this trade.',
        },
      ],
    ],

    schema: z.object({
      token: z.string().describe('Token symbol or mint address.'),
      amount: z.number().positive().describe('Flash loan amount in human units.'),
      expected_revenue_sol: z.number().describe('Your expected profit from the trade, in SOL.'),
      priority_fee_sol: z.number().optional().default(0).describe('Priority fee you plan to pay, in SOL.'),
      jito_tip_sol: z.number().optional().default(0).describe('Jito bundle tip, in SOL.'),
    }),

    async handler(_agent, input) {
      const quote = await client.getQuote(input.token, input.amount);

      const vaea_fee = quote.fee_breakdown.total_fee_sol;
      const network_fee = 0.000005;
      const priority_fee = input.priority_fee_sol ?? 0;
      const jito_tip = input.jito_tip_sol ?? 0;
      const total_cost = vaea_fee + network_fee + priority_fee + jito_tip;
      const net_profit = input.expected_revenue_sol - total_cost;
      const is_profitable = net_profit > 0;

      return {
        verdict: is_profitable ? '✅ PROFITABLE' : '❌ NOT PROFITABLE',
        expected_revenue_sol: input.expected_revenue_sol,
        costs: { vaea_fee, network_fee, priority_fee, jito_tip, total_cost },
        net_profit_sol: net_profit,
        recommendation: is_profitable
          ? `Execute: +${net_profit.toFixed(6)} SOL profit after all fees.`
          : `Skip: -${Math.abs(net_profit).toFixed(6)} SOL loss. The trade costs more than it earns.`,
      };
    },
  };
}
