/**
 * Action: VAEA_BUILD_FLASH_LOAN
 *
 * The main action tool — builds a complete atomic flash loan transaction.
 * Returns prefix/suffix instructions. The agent inserts its logic between them.
 *
 * SECURITY: Build-only. Never signs. Never sends. The agent signs separately.
 */

import { z } from 'zod';
import type { Action } from '../types';
import { validatePubkey } from '../types';
import type { VaeaApiClient } from '../api-client';

export function createBuildFlashLoanAction(client: VaeaApiClient): Action {
  return {
    name: 'VAEA_BUILD_FLASH_LOAN',

    similes: [
      'build flash loan transaction',
      'create flash loan',
      'flash borrow',
      'get temporary capital',
      'atomic liquidity',
      'zero collateral borrow',
      'borrow and repay same tx',
      'construct flash loan tx',
      'assemble flash loan',
    ],

    description:
      'BUILD a complete flash loan transaction with prefix and suffix instructions. ' +
      'Insert YOUR custom instructions between prefix and suffix to create the atomic TX. ' +
      'Structure: [prefix] → [YOUR LOGIC: swap, liquidate, arb] → [suffix]. ' +
      'SECURITY: builds only, never signs or sends. The agent or user signs separately. ' +
      'The TX is ATOMIC — if repay fails, everything reverts, zero risk of losing funds. ' +
      'Amount in HUMAN units. Uses the cheapest route automatically.',

    examples: [
      [
        {
          input: { token: 'SOL', amount: 1000, user_pubkey: '7nYvRrpJLDfWZqxfhBFSGQ8n1KFjxJHf2bnvStRcSVEv' },
          output: {
            prefix_instructions: ['[begin_flash_ix]', '[borrow_ix_kamino]'],
            suffix_instructions: ['[repay_ix_kamino]', '[end_flash_ix]'],
            lookup_tables: ['[ALT address]'],
            estimated_fee_lamports: 30000,
            instruction_count: 4,
            _agent_hint: {
              usage: 'Assemble TX as: [...prefix_instructions, ...YOUR_INSTRUCTIONS, ...suffix_instructions]',
              next_step: 'Create VersionedTransaction, add lookup tables, sign with user_pubkey, send via RPC or Jito.',
              security: 'ATOMIC: if suffix (repay) fails, entire TX reverts. Zero risk.',
            },
          },
          explanation:
            'Built a 1000 SOL flash loan TX via Kamino. The agent must insert its arb/swap/liquidation instructions between prefix and suffix, then sign and send.',
        },
      ],
    ],

    schema: z.object({
      token: z.string().describe('Token symbol (e.g. "SOL", "USDC") or mint address.'),
      amount: z.number().positive().describe('Borrow amount in human-readable units.'),
      user_pubkey: z.string().describe('Borrower wallet public key (base58 Solana address).'),
      max_fee_bps: z
        .number()
        .optional()
        .describe('Safety: abort if total fee exceeds this many basis points. Recommended: 10.'),
    }),

    async handler(_agent, input) {
      validatePubkey(input.user_pubkey, 'user_pubkey');

      const result = await client.build({
        token: input.token,
        amount: input.amount,
        user_pubkey: input.user_pubkey,
        max_fee_bps: input.max_fee_bps,
      });

      return {
        prefix_instructions: result.prefix_instructions,
        suffix_instructions: result.suffix_instructions,
        lookup_tables: result.lookup_tables,
        estimated_fee_lamports: result.estimated_fee_lamports,
        instruction_count: result.instruction_count,
        _agent_hint: {
          usage:
            'Assemble TX as: [...prefix_instructions, ...YOUR_INSTRUCTIONS, ...suffix_instructions]',
          lookup_tables_note:
            'Include Address Lookup Tables in your VersionedTransaction to save ~124 bytes.',
          next_step:
            'Create a VersionedTransaction, add lookup tables, sign with user_pubkey, send via RPC or Jito.',
          security: 'ATOMIC: if suffix (repay) fails, entire TX reverts. Zero risk.',
        },
      };
    },
  };
}
