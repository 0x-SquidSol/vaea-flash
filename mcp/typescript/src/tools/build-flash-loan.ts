import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function buildFlashLoanTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_build_flash_loan',
    description:
      'BUILD a complete atomic flash loan transaction. This is the main "action" tool. ' +
      'Uses the VAEA FlashAssembler to generate ALL instructions in the correct order: ' +
      'ComputeBudget → begin_flash → protocol borrow(s) → [YOUR LOGIC HERE] → protocol repay(s) → end_flash. ' +
      'Supports single-source (1 protocol) and multi-source (2-3 protocols) flash loans. ' +
      'Returns: serialized instructions (base64 data + accounts), estimated CU, sources used, lookup tables. ' +
      '\n\nIMPORTANT: Amount is in NATIVE units (lamports for SOL, 1e6 for USDC). ' +
      'Use vaea_get_capacity first to get the mint address and decimals. ' +
      'The returned instructions do NOT include your custom logic — you must insert your own instructions ' +
      'between the borrow and repay instructions (the tool tells you the insertion point). ' +
      '\n\nSECURITY: This builds but does NOT sign. The user must sign separately.',
    inputSchema: {
      type: 'object',
      properties: {
        user_pubkey: {
          type: 'string',
          description: 'Borrower wallet public key (base58 encoded)',
        },
        token_mint: {
          type: 'string',
          description: 'Token mint address (base58). Use vaea_get_capacity to resolve symbol→mint.',
        },
        amount: {
          type: 'number',
          description: 'Amount in NATIVE units. For SOL: multiply by 1e9. For USDC: multiply by 1e6. Use the decimals field from vaea_get_capacity.',
        },
        sources: {
          type: 'array',
          description: 'Optional: specify exact protocol routing. Each entry has protocol ("kamino", "marginfi", "jupiter_lend") and amount (native). Omit for automatic best-route selection.',
          items: {
            type: 'object',
            properties: {
              protocol: { type: 'string', description: '"kamino", "marginfi", or "jupiter_lend"' },
              amount: { type: 'number', description: 'Amount from this protocol in native units' },
            },
            required: ['protocol', 'amount'],
          },
        },
        priority_fee: {
          type: 'string',
          description: '"none" (save cost), "auto" (recommended), or a number in micro-lamports per CU. Default: "auto".',
        },
        max_fee_bps: {
          type: 'number',
          description: 'Fee guard: the build will FAIL if total fee exceeds this many basis points. Safety net.',
        },
        marginfi_account: {
          type: 'string',
          description: 'Existing MarginFi account pubkey. Required when borrowing from Marginfi. Omit for Kamino/JupLend.',
        },
      },
      required: ['user_pubkey', 'token_mint', 'amount'],
    },
    async handler(args) {
      // Validate pubkey format before hitting the API
      const pubkey = args.user_pubkey as string;
      if (!pubkey || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pubkey)) {
        throw new Error(`Invalid user_pubkey: '${pubkey}'. Must be a valid base58 Solana address.`);
      }

      const result = await client.buildFlashLoan({
        user_pubkey: pubkey,
        token_mint: args.token_mint as string,
        amount: args.amount as number,
        sources: args.sources as Array<{ protocol: string; amount: number }> | undefined,
        priority_fee: args.priority_fee as string | undefined,
        max_fee_bps: args.max_fee_bps as number | undefined,
        marginfi_account: args.marginfi_account as string | undefined,
      });

      // Annotate the response to help the agent understand the structure
      return {
        ...result,
        _agent_hint: {
          instruction_layout: 'ComputeBudget → begin_flash → borrow(s) → [INSERT YOUR INSTRUCTIONS HERE] → repay(s) → end_flash',
          insertion_point: `After instruction index ${Math.ceil(result.instruction_count / 2) - 1}, before index ${Math.ceil(result.instruction_count / 2)}`,
          next_step: 'Add your custom instructions (swap, liquidation, etc.) at the insertion point, then serialize as a VersionedTransaction with the provided lookup_tables, and sign with user_pubkey.',
          security: 'This transaction is ATOMIC: if repay fails, everything reverts. Zero risk of losing funds.',
        },
      };
    },
  };
}
