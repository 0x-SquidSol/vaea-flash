/**
 * VAEA Flash — Zod Parameter schemas for GOAT SDK tools.
 *
 * Defined separately per GOAT convention (like allora/parameters.ts).
 * Each schema corresponds to one @Tool method.
 */

import { z } from 'zod';

// ═══════════════════════════════════════════════════════════
//  Check Capacity
// ═══════════════════════════════════════════════════════════

export const CheckCapacityParameters = z.object({
  token: z
    .string()
    .optional()
    .describe('Filter by token symbol (e.g. "SOL", "USDC"). Omit to get ALL 65+ tokens.'),
});
export type CheckCapacityParams = z.infer<typeof CheckCapacityParameters>;

// ═══════════════════════════════════════════════════════════
//  Get Quote
// ═══════════════════════════════════════════════════════════

export const GetQuoteParameters = z.object({
  token: z.string().describe('Token symbol (e.g. "SOL", "USDC") or mint address.'),
  amount: z.number().positive().describe('Borrow amount in human units (1000 = 1000 SOL).'),
});
export type GetQuoteParams = z.infer<typeof GetQuoteParameters>;

// ═══════════════════════════════════════════════════════════
//  Find Best Route
// ═══════════════════════════════════════════════════════════

export const FindBestRouteParameters = z.object({
  token: z.string().describe('Token symbol or mint address.'),
  amount: z.number().positive().describe('Borrow amount in human units.'),
});
export type FindBestRouteParams = z.infer<typeof FindBestRouteParameters>;

// ═══════════════════════════════════════════════════════════
//  Check Profitability
// ═══════════════════════════════════════════════════════════

export const CheckProfitabilityParameters = z.object({
  token: z.string().describe('Token symbol or mint address.'),
  amount: z.number().positive().describe('Flash loan amount in human units.'),
  expected_revenue_sol: z.number().describe('Expected profit from the trade, in SOL.'),
  priority_fee_sol: z.number().optional().default(0).describe('Priority fee in SOL. Default: 0.'),
  jito_tip_sol: z.number().optional().default(0).describe('Jito bundle tip in SOL. Default: 0.'),
});
export type CheckProfitabilityParams = z.infer<typeof CheckProfitabilityParameters>;

// ═══════════════════════════════════════════════════════════
//  Build Flash Loan
// ═══════════════════════════════════════════════════════════

export const BuildFlashLoanParameters = z.object({
  token: z.string().describe('Token symbol (e.g. "SOL", "USDC") or mint address.'),
  amount: z.number().positive().describe('Borrow amount in human units.'),
  user_pubkey: z
    .string()
    .optional()
    .describe('Borrower wallet pubkey (base58). Auto-filled from wallet if omitted.'),
  max_fee_bps: z
    .number()
    .optional()
    .describe('Safety: abort if total fee exceeds this (basis points). Recommended: 10.'),
});
export type BuildFlashLoanParams = z.infer<typeof BuildFlashLoanParameters>;
