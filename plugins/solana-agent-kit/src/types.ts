/**
 * VAEA Flash Plugin — Type definitions
 *
 * Conforms to Solana Agent Kit v2 Plugin/Action interfaces
 * as defined in packages/core/src/types/action.ts
 */

import { z } from 'zod';

// ═══════════════════════════════════════════════════════════
//  Action interface — matches sendaifun/solana-agent-kit v2
// ═══════════════════════════════════════════════════════════

export interface ActionExample {
  input: Record<string, any>;
  output: Record<string, any>;
  explanation: string;
}

export type Handler = (
  agent: any, // SolanaAgentKit — kept as any to avoid hard dep at compile
  input: Record<string, any>,
) => Promise<Record<string, any>>;

export interface Action {
  /** UPPER_SNAKE_CASE name, e.g. "VAEA_CHECK_CAPACITY" */
  name: string;
  /** Alternative phrases the LLM might use to trigger this action */
  similes: string[];
  /** Concise description shown in the system prompt */
  description: string;
  /** Few-shot examples for the LLM — groups of input/output pairs */
  examples: ActionExample[][];
  /** Zod schema for input validation */
  schema: z.ZodType<any>;
  /** The actual handler function */
  handler: Handler;
}

export interface Plugin {
  name: string;
  /** Direct methods accessible via agent.methods.xxx() */
  methods: Record<string, Function>;
  /** Actions exposed as LLM tools */
  actions: Action[];
  /** Called once when the plugin is registered via .use() */
  initialize(agent: any): void;
}

// ═══════════════════════════════════════════════════════════
//  Base58 validation
// ═══════════════════════════════════════════════════════════

const BASE58_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function validatePubkey(pubkey: string, name: string): void {
  if (!pubkey || !BASE58_REGEX.test(pubkey)) {
    throw new Error(
      `Invalid ${name}: '${pubkey}'. Must be a valid Solana base58 address (32-44 chars).`,
    );
  }
}
