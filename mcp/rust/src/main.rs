//! VAEA Flash — MCP Server (Rust)
//!
//! Implements the MCP protocol over stdio (JSON-RPC 2.0).
//! Gives AI agents access to Solana flash loans via VAEA.

mod types;
mod client;
mod tools;

use client::VaeaClient;
use serde_json::Value;
use std::io::{self, BufRead, Write};

fn main() {
    let api_url = std::env::var("VAEA_API_URL")
        .unwrap_or_else(|_| "https://api.vaea.fi".to_string());

    let rt = tokio::runtime::Runtime::new().expect("Failed to create tokio runtime");
    let vaea = VaeaClient::new(&api_url);

    eprintln!("🚀 VAEA Flash MCP Server (Rust) running");
    eprintln!("   API: {}", api_url);

    let stdin = io::stdin();
    let stdout = io::stdout();

    for line in stdin.lock().lines() {
        let line = match line {
            Ok(l) => l,
            Err(_) => break,
        };
        if line.trim().is_empty() { continue; }

        let req: Value = match serde_json::from_str(&line) {
            Ok(v) => v,
            Err(_) => continue,
        };

        let method = req.get("method").and_then(|v| v.as_str()).unwrap_or("");
        let id = req.get("id").cloned();
        let params = req.get("params").cloned().unwrap_or(Value::Object(Default::default()));

        // Skip notifications (no id)
        if id.is_none() { continue; }
        let id = id.unwrap();

        let result: Value = match method {
            "initialize" => {
                serde_json::json!({
                    "protocolVersion": "2024-11-05",
                    "capabilities": { "tools": {}, "resources": {}, "prompts": {} },
                    "serverInfo": { "name": "vaea-flash", "version": "0.1.0" }
                })
            }
            "tools/list" => {
                let defs = tools::definitions();
                let tool_list: Vec<Value> = defs.iter().map(|t| {
                    serde_json::json!({
                        "name": t.name,
                        "description": t.description,
                        "inputSchema": t.input_schema,
                    })
                }).collect();
                serde_json::json!({ "tools": tool_list })
            }
            "tools/call" => {
                let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
                let args = params.get("arguments").cloned().unwrap_or(Value::Object(Default::default()));

                match rt.block_on(tools::execute(&vaea, name, &args)) {
                    Ok(data) => serde_json::json!({
                        "content": [{ "type": "text", "text": serde_json::to_string_pretty(&data).unwrap() }]
                    }),
                    Err(e) => serde_json::json!({
                        "content": [{ "type": "text", "text": serde_json::json!({"error": e}).to_string() }],
                        "isError": true
                    }),
                }
            }
            "resources/list" => {
                serde_json::json!({ "resources": [
                    { "uri": "vaea://liquidity", "name": "Flash Loan Liquidity", "mimeType": "application/json" },
                    { "uri": "vaea://fees", "name": "Fee Schedule", "mimeType": "application/json" },
                    { "uri": "vaea://protocols", "name": "Protocol Status", "mimeType": "application/json" },
                    { "uri": "vaea://matrix", "name": "Liquidity Matrix", "mimeType": "application/json" },
                    { "uri": "vaea://stats", "name": "API Statistics", "mimeType": "application/json" },
                    { "uri": "vaea://discovery", "name": "Token Discovery", "mimeType": "application/json" },
                ]})
            }
            "resources/read" => {
                let uri = params.get("uri").and_then(|v| v.as_str()).unwrap_or("");
                let data = rt.block_on(async {
                    match uri {
                        "vaea://liquidity"  => serde_json::to_string_pretty(&vaea.get_capacity().await.ok()),
                        "vaea://fees"       => serde_json::to_string_pretty(&vaea.get_sources().await.ok()),
                        "vaea://protocols"  => serde_json::to_string_pretty(&vaea.get_health().await.ok()),
                        "vaea://matrix"     => serde_json::to_string_pretty(&vaea.get_matrix().await.ok()),
                        "vaea://stats"      => serde_json::to_string_pretty(&vaea.get_stats().await.ok()),
                        "vaea://discovery"  => serde_json::to_string_pretty(&vaea.get_discovery().await.ok()),
                        _ => Ok(format!("Unknown resource: {}", uri)),
                    }
                }).unwrap_or_else(|_| "{}".into());

                serde_json::json!({
                    "contents": [{ "uri": uri, "mimeType": "application/json", "text": data }]
                })
            }
            "prompts/list" => {
                serde_json::json!({ "prompts": [
                    { "name": "flash_arbitrage", "description": "Flash loan arbitrage strategy guide",
                      "arguments": [ {"name":"token","required":true}, {"name":"amount","required":true} ] },
                    { "name": "flash_liquidation", "description": "Flash loan liquidation guide",
                      "arguments": [ {"name":"protocol","required":true}, {"name":"token","required":true} ] },
                    { "name": "flash_collateral_swap", "description": "Collateral swap via flash loan",
                      "arguments": [ {"name":"from_token","required":true}, {"name":"to_token","required":true}, {"name":"lending_protocol","required":true} ] },
                ]})
            }
            "prompts/get" => {
                let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
                let args = params.get("arguments").cloned().unwrap_or(Value::Object(Default::default()));
                let text = match name {
                    "flash_arbitrage" => {
                        let token = args.get("token").and_then(|v| v.as_str()).unwrap_or("SOL");
                        let amount = args.get("amount").and_then(|v| v.as_str()).unwrap_or("1000");
                        format!(r#"You are a Solana DeFi agent. Execute a flash loan arbitrage using VAEA Flash.

**Borrow {} {} → Buy on Orca → Sell on Raydium → Repay → Keep profit.**

Steps:
1. `vaea_get_capacity` — verify token availability + get mint address + decimals
2. `vaea_find_best_route` — find cheapest flash loan path
3. `vaea_check_profitability` — is this trade worth it after fees?
4. If recommendation="send": `vaea_build_flash_loan` — construct the atomic TX
5. Insert your swap instructions at the insertion point indicated in the response
6. Present the complete TX to the user for signing

Rules:
- Flash loans are ATOMIC: repay fails → everything reverts → zero risk
- VAEA fee: flat 2 bps (0.02%)
- Amount for build tool must be in NATIVE units (multiply by 10^decimals)
- Always check profitability BEFORE building"#, amount, token)
                    }
                    "flash_liquidation" => {
                        let protocol = args.get("protocol").and_then(|v| v.as_str()).unwrap_or("Marginfi");
                        let token = args.get("token").and_then(|v| v.as_str()).unwrap_or("SOL");
                        format!(r#"You are a Solana liquidation agent. Use VAEA Flash to liquidate a position on {}.

**Borrow {} → Liquidate position → Receive collateral + bonus → Swap back → Repay.**

Steps:
1. `vaea_get_capacity` — check availability + resolve mint
2. `vaea_find_best_route` — optimal route
3. `vaea_check_profitability` — expected_revenue = liquidation bonus - swap slippage
4. `vaea_build_flash_loan` — build atomic TX
5. Insert liquidation + swap instructions at the insertion point
6. Present TX for user signing

Liquidation bonus is typically 5-10%. The atomic nature means zero capital at risk."#, protocol, token)
                    }
                    "flash_collateral_swap" => {
                        let from = args.get("from_token").and_then(|v| v.as_str()).unwrap_or("SOL");
                        let to = args.get("to_token").and_then(|v| v.as_str()).unwrap_or("USDC");
                        let protocol = args.get("lending_protocol").and_then(|v| v.as_str()).unwrap_or("Kamino");
                        format!(r#"You are helping swap collateral on {} from {} to {}.

**Borrow {} → Deposit as new collateral → Withdraw {} → Swap to {} → Repay.**

Steps:
1. `vaea_get_capacity` — check {} availability
2. `vaea_find_best_route` — cheapest route
3. `vaea_check_profitability` — expected_revenue=0, check cost is acceptable
4. `vaea_build_sandwich` — get prefix/suffix, you control the middle
5. Insert: deposit → withdraw → swap instructions between prefix and suffix
6. Present TX for signing

This avoids the much larger cost of closing and reopening the position."#, protocol, from, to, to, from, to, to)
                    }
                    _ => format!("Unknown prompt: {}", name),
                };

                serde_json::json!({
                    "messages": [{
                        "role": "user",
                        "content": { "type": "text", "text": text }
                    }]
                })
            }
            _ => continue,
        };

        let response = serde_json::json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": result,
        });

        let mut out = stdout.lock();
        let _ = writeln!(out, "{}", response);
        let _ = out.flush();
    }
}
