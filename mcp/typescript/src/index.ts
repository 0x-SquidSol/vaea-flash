#!/usr/bin/env node

/**
 * VAEA Flash — MCP Server Entry Point
 *
 * The liquidity layer for AI agents on Solana.
 * Connects any AI agent to flash loans across Marginfi, Kamino & Jupiter Lend.
 *
 * Usage:
 *   npx @vaea/mcp-server                              (stdio transport)
 *   VAEA_API_URL=https://custom.api npx @vaea/mcp-server  (custom API)
 */

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

const API_URL = process.env.VAEA_API_URL ?? 'https://api.vaea.fi';

async function main(): Promise<void> {
  const server = createServer(API_URL);
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('🚀 VAEA Flash MCP Server running');
  console.error(`   API:    ${API_URL}`);
  console.error('   Tools:  8 (6 read + 2 build)');
  console.error('   Resources: 6 | Prompts: 3');
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
