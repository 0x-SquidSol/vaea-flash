<p align="center">
  <img src="../frontend/web/public/Logo_noire.png" alt="VAEA" height="60" />
</p>

<h1 align="center">VAEA Flash — MCP Server</h1>

<p align="center">
  <strong>MCP interface for Claude Desktop, Cursor, and Windsurf.<br/>
  For autonomous agents, use the <a href="../plugins/">native plugins</a> (Agent Kit / GOAT) instead.</strong>
</p>

---

## When to use MCP vs Plugins

| Use case | Recommended | Package |
|:--|:--|:--|
| **Autonomous AI agent** (ElizaOS, LangChain, Vercel AI) | **Plugin** | `@vaea/solana-agent-kit-plugin` or `@vaea/goat-plugin` |
| **Interactive AI assistant** (Claude Desktop, Cursor) | **MCP** | `@vaea/mcp-server` |
| **Custom bot / script** | **SDK** | `@vaea/flash` |

## Two implementations, same capabilities

| | TypeScript | Rust |
|---|---|---|
| **Path** | [`typescript/`](./typescript/) | [`rust/`](./rust/) |
| **Install** | `npx @vaea/mcp-server` | `cargo install --path .` |
| **Runtime** | Node.js 18+ | Native binary |
| **Use case** | Claude Desktop, Cursor, Windsurf | Bots, low-latency agents |
| **Tests** | 24/24 ✅ | ✅ |

Both expose the **exact same 8 tools, 6 resources, 3 prompts** and connect to the same VAEA API.

## Quick Start

### TypeScript (Claude Desktop / Cursor)

```json
{
  "mcpServers": {
    "vaea-flash": {
      "command": "npx",
      "args": ["-y", "@vaea/mcp-server"]
    }
  }
}
```

### Rust

```json
{
  "mcpServers": {
    "vaea-flash": {
      "command": "/path/to/vaea-mcp"
    }
  }
}
```

## Tools (8)

### 👁️ Eyes — Read data
| Tool | Description |
|:--|:--|
| `vaea_get_capacity` | Available liquidity — all tokens or filtered |
| `vaea_get_quote` | Fee breakdown for a specific flash loan |
| `vaea_find_best_route` | Optimal route via Truth Engine + reasoning |
| `vaea_check_profitability` | Is this strategy worth executing? |
| `vaea_get_protocol_status` | Marginfi/Kamino/JupLend health |
| `vaea_get_liquidity_matrix` | Full token × protocol grid |

### 🔧 Hands — Build transactions
| Tool | Description |
|:--|:--|
| `vaea_build_flash_loan` | Complete atomic TX with all instructions |
| `vaea_build_sandwich` | Prefix/suffix — you add your logic between |

## Security

- **No private keys** — builds instructions, never signs
- **Atomic transactions** — repay fails → everything reverts → zero risk
- **Fee guard** — `max_fee_bps` auto-rejects expensive routes

## License

MIT
