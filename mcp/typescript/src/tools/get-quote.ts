import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function getQuoteTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_get_quote',
    description:
      'Get exact cost breakdown for a flash loan. Returns: VAEA fee (in token + USD), protocol fee, ' +
      'total cost percentage, which protocol will be used, multi-source allocation if amount requires splitting, ' +
      'and a 30-second validity window. Use this to know EXACTLY how much a flash loan costs before building it.',
    inputSchema: {
      type: 'object',
      properties: {
        token: { type: 'string', description: 'Token symbol (SOL, USDC...) or mint address' },
        amount: { type: 'number', description: 'Amount in human-readable units (e.g. 5000 for 5000 SOL)' },
      },
      required: ['token', 'amount'],
    },
    async handler(args) {
      const token = args.token as string;
      const amount = args.amount as number;
      if (amount <= 0) throw new Error('Amount must be > 0');
      return client.getQuote(token, amount);
    },
  };
}
