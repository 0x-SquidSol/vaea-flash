/**
 * MCP Resources — passive data the AI can read at any time.
 */

import type { VaeaClient } from './client.js';

export const RESOURCE_DEFINITIONS = [
  {
    uri: 'vaea://liquidity',
    name: 'Flash Loan Liquidity',
    description: 'Real-time borrowing capacity for all 60+ tokens across 3 protocols. Refreshes every ~2s.',
    mimeType: 'application/json',
  },
  {
    uri: 'vaea://fees',
    name: 'Fee Schedule & Protocols',
    description: 'Fee tiers (SDK/UI/Protocol), per-protocol fees, program IDs, and token lists per protocol.',
    mimeType: 'application/json',
  },
  {
    uri: 'vaea://protocols',
    name: 'Protocol Health',
    description: 'Live status of Marginfi, Kamino, Jupiter Lend — active, paused, or degraded.',
    mimeType: 'application/json',
  },
  {
    uri: 'vaea://matrix',
    name: 'Liquidity Matrix',
    description: 'Complete token × protocol liquidity grid with best_protocol and cheapest_fee per token.',
    mimeType: 'application/json',
  },
  {
    uri: 'vaea://stats',
    name: 'API Statistics',
    description: 'VAEA API uptime, request counts, version, and rate limit config.',
    mimeType: 'application/json',
  },
  {
    uri: 'vaea://discovery',
    name: 'Token Discovery',
    description: 'How many tokens were discovered on each protocol during the last scanning cycle.',
    mimeType: 'application/json',
  },
] as const;

export type ResourceUri = (typeof RESOURCE_DEFINITIONS)[number]['uri'];

export async function readResource(client: VaeaClient, uri: string): Promise<string> {
  switch (uri) {
    case 'vaea://liquidity':   return JSON.stringify(await client.getCapacity(), null, 2);
    case 'vaea://fees':        return JSON.stringify(await client.getSources(), null, 2);
    case 'vaea://protocols':   return JSON.stringify(await client.getHealth(), null, 2);
    case 'vaea://matrix':      return JSON.stringify(await client.getMatrix(), null, 2);
    case 'vaea://stats':       return JSON.stringify(await client.getStats(), null, 2);
    case 'vaea://discovery':   return JSON.stringify(await client.getDiscovery(), null, 2);
    default: throw new Error(`Unknown resource: ${uri}`);
  }
}
