import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function buildSandwichTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_build_sandwich',
    description:
      'Build the "bread" of a flash loan sandwich: prefix instructions (begin_flash) and suffix instructions (end_flash + repay). ' +
      'Your agent places its own instructions (the "filling") between them to create the complete atomic TX. ' +
      '\n\nTransaction structure: [prefix_instructions] → [YOUR INSTRUCTIONS] → [suffix_instructions] ' +
      '\n\nThis is the simpler alternative to vaea_build_flash_loan — use this when you want full control ' +
      'over what goes between borrow and repay. ' +
      '\n\nReturns: prefix instructions (base64), suffix instructions (base64), lookup tables, and estimated fee. ' +
      'Amount is in HUMAN units (e.g. 1000 for 1000 SOL), unlike vaea_build_flash_loan which uses native units.',
    inputSchema: {
      type: 'object',
      properties: {
        token: {
          type: 'string',
          description: 'Token symbol (SOL, USDC, JitoSOL...). Will be resolved to mint automatically.',
        },
        amount: {
          type: 'number',
          description: 'Amount in HUMAN-readable units (e.g. 1000 for 1000 SOL, 50000 for 50000 USDC).',
        },
        user_pubkey: {
          type: 'string',
          description: 'Borrower wallet public key (base58).',
        },
      },
      required: ['token', 'amount', 'user_pubkey'],
    },
    async handler(args) {
      // Validate pubkey format before hitting the API
      const pubkey = args.user_pubkey as string;
      if (!pubkey || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pubkey)) {
        throw new Error(`Invalid user_pubkey: '${pubkey}'. Must be a valid base58 Solana address.`);
      }

      const result = await client.buildSimple({
        token: args.token as string,
        amount: args.amount as number,
        user_pubkey: pubkey,
      });

      return {
        ...result,
        _agent_hint: {
          usage: 'Assemble TX as: [...prefix_instructions, ...YOUR_INSTRUCTIONS, ...suffix_instructions]',
          lookup_tables_note: 'Include these Address Lookup Tables in your VersionedTransaction to save ~124 bytes.',
          next_step: 'Create a VersionedTransaction with these instructions, add lookup tables, sign with user_pubkey, and send.',
          security: 'ATOMIC: if suffix (repay) fails, entire TX reverts. Zero risk.',
        },
      };
    },
  };
}
