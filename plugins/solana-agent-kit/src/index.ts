/**
 * @vaea/solana-agent-kit-plugin
 *
 * The only flash loan aggregator on Solana — as a native Solana Agent Kit v2 plugin.
 * 5 actions, 65+ tokens, 3 protocols. One line to install.
 */

export { VaeaFlashPlugin, VaeaFlashPlugin as default } from './plugin';
export type { Plugin, Action, ActionExample, Handler } from './types';
export { VaeaApiClient, type VaeaPluginConfig } from './api-client';
