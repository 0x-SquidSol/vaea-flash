/**
 * VAEA Flash MCP — Server Setup
 *
 * Wires tools, resources, and prompts to a proper MCP server.
 * Each capability is registered from its own module.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { VaeaClient } from './client.js';
import { createTools } from './tools/index.js';
import { RESOURCE_DEFINITIONS, readResource } from './resources.js';
import { PROMPT_DEFINITIONS, getPromptMessages } from './prompts.js';

export function createServer(apiUrl: string): Server {
  const client = new VaeaClient(apiUrl);
  const tools = createTools(client);
  const toolMap = new Map(tools.map(t => [t.name, t]));

  const server = new Server(
    { name: 'vaea-flash', version: '0.1.0' },
    { capabilities: { tools: {}, resources: {}, prompts: {} } },
  );

  // ── Tools ────────────────────────────────────────────

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map(t => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  // ── Rate limiter — prevent agent DDoS ───────────────
  const lastToolCall = new Map<string, number>();
  const MIN_TOOL_INTERVAL_MS = 200; // 5 calls/sec max per tool

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const tool = toolMap.get(name);

    if (!tool) {
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ error: `Unknown tool: ${name}` }) }],
        isError: true,
      };
    }

    // Rate limit check
    const now = Date.now();
    const last = lastToolCall.get(name) ?? 0;
    if (now - last < MIN_TOOL_INTERVAL_MS) {
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({
          error: 'RATE_LIMITED',
          message: `Too fast — wait ${MIN_TOOL_INTERVAL_MS - (now - last)}ms before calling ${name} again.`,
        }) }],
        isError: true,
      };
    }
    lastToolCall.set(name, now);

    try {
      const result = await tool.handler(args ?? {});
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ error: message }) }],
        isError: true,
      };
    }
  });

  // ── Resources ────────────────────────────────────────

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: RESOURCE_DEFINITIONS.map(r => ({
      uri: r.uri,
      name: r.name,
      description: r.description,
      mimeType: r.mimeType,
    })),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    try {
      const text = await readResource(client, uri);
      return { contents: [{ uri, mimeType: 'application/json', text }] };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { contents: [{ uri, mimeType: 'text/plain', text: `Error: ${message}` }] };
    }
  });

  // ── Prompts ──────────────────────────────────────────

  server.setRequestHandler(ListPromptsRequestSchema, async () => ({
    prompts: PROMPT_DEFINITIONS,
  }));

  server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    return { messages: getPromptMessages(name, args ?? {}) };
  });

  return server;
}
