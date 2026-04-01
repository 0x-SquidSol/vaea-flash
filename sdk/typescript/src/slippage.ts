/**
 * VAEA Flash — Auto Slippage Calculator
 *
 * Calculates optimal slippage for direct flash loan routes.
 * Uses data from our own QuoteResponse — zero external API calls.
 */

export type SlippageMode = 'auto' | 'aggressive' | 'safe' | number;

/**
 * Calculate optimal slippage in bps for a flash loan.
 *
 * @param mode - 'auto' (balanced), 'aggressive' (minimal), 'safe' (wide), or a number (exact bps)
 * @returns Slippage in basis points
 */
export function calculateSlippageBps(
  mode: SlippageMode,
): number {
  // Exact bps specified — respect it
  if (typeof mode === 'number') return mode;

  // Direct routes: no swap involved, minimal slippage
  const directBps: Record<string, number> = {
    auto: 10,        // 0.1%
    aggressive: 5,   // 0.05%
    safe: 50,        // 0.5%
  };
  return directBps[mode] ?? 10;
}
