import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function getCapacityTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_get_capacity',
    description:
      'Get real-time flash loan liquidity for all supported tokens or a specific token. ' +
      'Returns: symbol, mint address, max borrow amount (human + USD), fees, decimals, protocol source, status. ' +
      'Set aggregated=true to see per-protocol breakdown (how much on Marginfi vs Kamino vs Jupiter Lend). ' +
      'Use this FIRST to discover what tokens exist and resolve symbol→mint before calling build tools.',
    inputSchema: {
      type: 'object',
      properties: {
        token: {
          type: 'string',
          description: 'Token symbol (SOL, USDC, JitoSOL...) or mint address. Omit to list all available tokens.',
        },
        aggregated: {
          type: 'boolean',
          description: 'If true, returns per-protocol breakdown (Marginfi, Kamino, Jupiter Lend amounts). Default: false.',
        },
      },
    },
    async handler(args) {
      const token = args.token as string | undefined;
      const aggregated = args.aggregated as boolean | undefined;

      if (aggregated) {
        const data = await client.getAggregatedCapacity();
        if (token) {
          const match = data.tokens.find(
            t => t.symbol.toLowerCase() === token.toLowerCase() || t.mint === token
          );
          if (!match) {
            throw new Error(`Token '${token}' not found. Available: ${data.tokens.map(t => t.symbol).join(', ')}`);
          }
          return match;
        }
        return data;
      }

      const data = await client.getCapacity();
      if (token) {
        const match = data.tokens.find(
          t => t.symbol.toLowerCase() === token.toLowerCase() || t.mint === token
        );
        if (!match) {
          throw new Error(`Token '${token}' not found. Available: ${data.tokens.map(t => t.symbol).join(', ')}`);
        }
        return match;
      }
      return data;
    },
  };
}
