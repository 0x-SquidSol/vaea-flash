import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function getLiquidityMatrixTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_get_liquidity_matrix',
    description:
      'Get the full liquidity matrix: every token × every protocol with real-time amounts. ' +
      'For each token shows: liquidity per-protocol (Marginfi, Kamino, Jupiter Lend), ' +
      'total liquidity (human + USD), cheapest source fee, and best protocol. ' +
      'Use this to compare liquidity depth across protocols and find where the most capital sits.',
    inputSchema: {
      type: 'object',
      properties: {
        token: {
          type: 'string',
          description: 'Filter by token symbol. Omit for full matrix of all tokens.',
        },
      },
    },
    async handler(args) {
      const data = await client.getMatrix();
      const token = args.token as string | undefined;
      if (token) {
        const filtered = data.tokens.filter(
          t => t.symbol.toLowerCase() === token.toLowerCase() || t.mint === token
        );
        if (filtered.length === 0) {
          throw new Error(`Token '${token}' not found in matrix.`);
        }
        return { ...data, tokens: filtered };
      }
      return data;
    },
  };
}
