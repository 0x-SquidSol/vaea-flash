import type { VaeaClient } from '../client.js';
import type { ToolDefinition } from '../types.js';

export function getProtocolStatusTool(client: VaeaClient): ToolDefinition {
  return {
    name: 'vaea_get_protocol_status',
    description:
      'Get health status of all 3 lending protocols and VAEA infrastructure. ' +
      'Returns per-protocol status (active/paused/degraded), pause flag, token count, ' +
      'scanner health, Redis status, and active_protocols count. ' +
      'Critical: if a protocol is paused (e.g. Marginfi was paused March 2026), ' +
      'VAEA auto-reroutes — but you should check status to understand available routes.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
    async handler() {
      return client.getHealth();
    },
  };
}
