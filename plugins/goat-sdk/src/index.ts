/**
 * @vaea/goat-plugin
 *
 * VAEA Flash Plugin for GOAT SDK — the only flash loan aggregator on Solana.
 * Compatible with LangChain, Vercel AI SDK, ElizaOS, and any GOAT framework.
 *
 * Follows the official GOAT PluginBase pattern:
 *   - Plugin extends PluginBase with supportsChain()
 *   - Service provides tools via getTools()
 *   - Parameters defined as Zod schemas
 *
 * @example
 * ```typescript
 * import { getOnChainTools } from "@goat-sdk/adapter-langchain";
 * import { solana } from "@goat-sdk/wallet-solana";
 * import { vaeaFlash } from "@vaea/goat-plugin";
 *
 * const tools = await getOnChainTools({
 *   wallet: solana({ connection, keypair }),
 *   plugins: [vaeaFlash()],
 * });
 * ```
 */

import { VaeaFlashService } from './vaea-flash.service';
import type { VaeaGoatConfig } from './api-client';

// ═══════════════════════════════════════════════════════════
//  Plugin (conforms to PluginBase pattern)
// ═══════════════════════════════════════════════════════════

export interface GoatPlugin {
  name: string;
  /** Tool provider services */
  toolProviders: any[];
  /** Chain filter — only Solana */
  supportsChain: (chain: any) => boolean;
}

/**
 * Create the VAEA Flash plugin for GOAT SDK.
 *
 * @param config - Optional API URL override
 * @returns Plugin compatible with any GOAT adapter (LangChain, Vercel AI, ElizaOS)
 *
 * @example
 * ```typescript
 * // With LangChain
 * const tools = await getOnChainTools({
 *   wallet: solana({ connection, keypair }),
 *   plugins: [vaeaFlash()],
 * });
 *
 * // With Vercel AI SDK
 * const tools = await getOnChainTools({
 *   wallet: solana({ connection, keypair }),
 *   plugins: [vaeaFlash({ apiUrl: 'https://api.vaea.fi' })],
 * });
 * ```
 */
export function vaeaFlash(config?: VaeaGoatConfig): GoatPlugin {
  const service = new VaeaFlashService(config);

  return {
    name: 'vaea-flash',
    toolProviders: [service],
    supportsChain: (chain: any) => {
      // Accept any Solana chain variant
      if (typeof chain === 'string') return chain === 'solana';
      return chain?.type === 'solana' || chain?.name === 'solana';
    },
  };
}

// Also export as standalone tools for frameworks that don't use plugins
export function vaeaFlashTools(config?: VaeaGoatConfig) {
  const service = new VaeaFlashService(config);
  return service.getTools();
}

export { vaeaFlash as default };
export { VaeaFlashService } from './vaea-flash.service';
export type { VaeaGoatConfig } from './api-client';
