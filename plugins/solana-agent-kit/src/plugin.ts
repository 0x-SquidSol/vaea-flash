/**
 * VAEA Flash Plugin for Solana Agent Kit v2
 *
 * The only flash loan aggregator on Solana — gives AI agents access
 * to liquidity across Kamino, Marginfi & Jupiter Lend via 5 actions.
 *
 * Conforms to the official Plugin interface:
 *   packages/core/src/types/index.ts → { name, methods, actions, initialize }
 *
 * @example
 * ```typescript
 * import { SolanaAgentKit } from "solana-agent-kit";
 * import { VaeaFlashPlugin } from "@vaea/solana-agent-kit-plugin";
 *
 * const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
 *   .use(VaeaFlashPlugin());
 *
 * // The agent can now:
 * // - VAEA_CHECK_CAPACITY     → discover available tokens & liquidity
 * // - VAEA_GET_QUOTE           → get fee estimate before borrowing
 * // - VAEA_CHECK_PROFITABILITY → verify trade is profitable after ALL fees
 * // - VAEA_FIND_BEST_ROUTE     → compare Kamino vs Marginfi vs JupLend
 * // - VAEA_BUILD_FLASH_LOAN    → build the atomic transaction
 * ```
 */

import type { Plugin, Action } from './types';
import { VaeaApiClient, type VaeaPluginConfig } from './api-client';
import { createCheckCapacityAction } from './actions/check-capacity';
import { createGetQuoteAction } from './actions/get-quote';
import { createCheckProfitabilityAction } from './actions/check-profitability';
import { createFindBestRouteAction } from './actions/find-best-route';
import { createBuildFlashLoanAction } from './actions/build-flash-loan';

// ═══════════════════════════════════════════════════════════
//  Plugin Factory
// ═══════════════════════════════════════════════════════════

/**
 * Create the VAEA Flash Plugin for Solana Agent Kit v2.
 *
 * @param config - Optional configuration (API URL, fee source)
 * @returns Plugin conforming to sendaifun/solana-agent-kit v2 interface
 *
 * @example
 * ```typescript
 * // Basic usage
 * const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
 *   .use(VaeaFlashPlugin());
 *
 * // Custom API URL (e.g. self-hosted)
 * const agent = new SolanaAgentKit(wallet, RPC_URL, { OPENAI_API_KEY })
 *   .use(VaeaFlashPlugin({ apiUrl: 'https://my-api.example.com' }));
 * ```
 */
export function VaeaFlashPlugin(config?: VaeaPluginConfig): Plugin {
  const client = new VaeaApiClient(config);

  const actions: Action[] = [
    createCheckCapacityAction(client),
    createGetQuoteAction(client),
    createCheckProfitabilityAction(client),
    createFindBestRouteAction(client),
    createBuildFlashLoanAction(client),
  ];

  return {
    name: 'vaea-flash',

    // ── Direct methods (agent.methods.vaea_*) ──────────────
    methods: {
      /** Get raw capacity data — for programmatic use */
      vaea_get_capacity: () => client.getCapacity(),
      /** Get raw quote — for programmatic use */
      vaea_get_quote: (token: string, amount: number) => client.getQuote(token, amount),
      /** Get raw route — for programmatic use */
      vaea_find_route: (token: string, amount: number) => client.findBestRoute(token, amount),
      /** Build raw TX — for programmatic use */
      vaea_build: (params: { token: string; amount: number; user_pubkey: string; max_fee_bps?: number }) =>
        client.build(params),
      /** Get full liquidity matrix — for programmatic use */
      vaea_get_matrix: () => client.getMatrix(),
    },

    actions,

    // ── Initialize ─────────────────────────────────────────
    initialize(_agent) {
      // Pre-warm the capacity cache on plugin load
      // This ensures the first capacity check is fast
      client.getCapacity().catch(() => {
        // Silently fail — capacity will be fetched on first use
      });
    },
  };
}

export default VaeaFlashPlugin;
