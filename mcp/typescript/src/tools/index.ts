/**
 * Tool registry — all MCP tools in one place.
 * Each tool is in its own file for maintainability.
 */

import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

import { getCapacityTool } from './get-capacity.js';
import { getQuoteTool } from './get-quote.js';
import { findBestRouteTool } from './find-best-route.js';
import { buildFlashLoanTool } from './build-flash-loan.js';
import { buildSandwichTool } from './build-sandwich.js';
import { checkProfitabilityTool } from './check-profitability.js';
import { getProtocolStatusTool } from './get-protocol-status.js';
import { getLiquidityMatrixTool } from './get-liquidity-matrix.js';

export function createTools(client: VaeaClient): ToolDefinition[] {
  return [
    // ── Eyes: read data ──────────────────────────────
    getCapacityTool(client),
    getQuoteTool(client),
    findBestRouteTool(client),
    checkProfitabilityTool(client),
    getProtocolStatusTool(client),
    getLiquidityMatrixTool(client),

    // ── Hands: build transactions ────────────────────
    buildFlashLoanTool(client),
    buildSandwichTool(client),
  ];
}
