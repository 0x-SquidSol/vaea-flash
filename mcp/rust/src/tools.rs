use serde_json::Value;
use crate::client::VaeaClient;

/// Tool definition for MCP
pub struct Tool {
    pub name: &'static str,
    pub description: &'static str,
    pub input_schema: Value,
}

/// All 8 tools
pub fn definitions() -> Vec<Tool> {
    vec![
        Tool {
            name: "vaea_get_capacity",
            description: "Get real-time flash loan liquidity for all tokens or a specific token. Returns: symbol, mint, max_amount, fees, decimals, protocol. Use FIRST to discover tokens and resolve symbol→mint.",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "token": { "type": "string", "description": "Token symbol or mint. Omit for all." },
                    "aggregated": { "type": "boolean", "description": "Per-protocol breakdown. Default: false." }
                }
            }),
        },
        Tool {
            name: "vaea_get_quote",
            description: "Get exact fee breakdown for a flash loan: VAEA fee, protocol fee, total USD, route, validity window.",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "token": { "type": "string", "description": "Token symbol or mint" },
                    "amount": { "type": "number", "description": "Amount in human units" }
                },
                "required": ["token", "amount"]
            }),
        },
        Tool {
            name: "vaea_find_best_route",
            description: "Find optimal route via VAEA Truth Engine. Evaluates all protocols, returns best path with reasoning + alternatives.",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "token": { "type": "string", "description": "Token symbol or mint" },
                    "amount": { "type": "number", "description": "Amount in human units" },
                    "max_fee_bps": { "type": "number", "description": "Max acceptable fee in bps" }
                },
                "required": ["token", "amount"]
            }),
        },
        Tool {
            name: "vaea_build_flash_loan",
            description: "BUILD a complete atomic flash loan TX. Returns serialized instructions (base64), estimated CU, sources used, lookup tables. Amount in NATIVE units. Does NOT sign.",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "user_pubkey": { "type": "string", "description": "Borrower pubkey (base58)" },
                    "token_mint": { "type": "string", "description": "Token mint (base58). Use vaea_get_capacity to resolve." },
                    "amount": { "type": "number", "description": "Amount in native units (lamports for SOL)" },
                    "sources": { "type": "array", "description": "Optional: [{protocol, amount}]" },
                    "priority_fee": { "type": "string", "description": "\"none\", \"auto\", or micro-lamports" }
                },
                "required": ["user_pubkey", "token_mint", "amount"]
            }),
        },
        Tool {
            name: "vaea_build_sandwich",
            description: "Build prefix (begin_flash) + suffix (end_flash) instructions. Insert YOUR instructions between them. Amount in human units.",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "token": { "type": "string", "description": "Token symbol" },
                    "amount": { "type": "number", "description": "Amount in human units" },
                    "user_pubkey": { "type": "string", "description": "Borrower pubkey" }
                },
                "required": ["token", "amount", "user_pubkey"]
            }),
        },
        Tool {
            name: "vaea_check_profitability",
            description: "Check if a flash loan strategy is profitable after ALL costs. Returns: profitable, net_profit, recommendation (send/wait/abort).",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "token": { "type": "string" },
                    "amount": { "type": "number" },
                    "expected_revenue": { "type": "number", "description": "Expected gross profit in token units" },
                    "jito_tip": { "type": "number" },
                    "priority_fee": { "type": "number" }
                },
                "required": ["token", "amount", "expected_revenue"]
            }),
        },
        Tool {
            name: "vaea_get_protocol_status",
            description: "Health of all 3 protocols (Marginfi, Kamino, Jupiter Lend) — active/paused/degraded.",
            input_schema: serde_json::json!({ "type": "object", "properties": {} }),
        },
        Tool {
            name: "vaea_get_liquidity_matrix",
            description: "Full token × protocol liquidity matrix. Every token's availability on each protocol.",
            input_schema: serde_json::json!({
                "type": "object",
                "properties": {
                    "token": { "type": "string", "description": "Filter by token. Omit for all." }
                }
            }),
        },
    ]
}

/// Execute a tool by name
pub async fn execute(client: &VaeaClient, name: &str, args: &Value) -> Result<Value, String> {
    match name {
        "vaea_get_capacity" => {
            let token = args.get("token").and_then(|v| v.as_str());
            let data = client.get_capacity().await.map_err(|e| e.to_string())?;
            if let Some(sym) = token {
                let found = data.tokens.iter().find(|t| {
                    t.symbol.eq_ignore_ascii_case(sym) || t.mint == sym
                });
                match found {
                    Some(t) => Ok(serde_json::to_value(t).unwrap()),
                    None => Err(format!("Token '{}' not found", sym)),
                }
            } else {
                Ok(serde_json::to_value(&data).unwrap())
            }
        }
        "vaea_get_quote" => {
            let token = args["token"].as_str().ok_or("Missing token")?;
            let amount = args["amount"].as_f64().ok_or("Missing amount")?;
            if amount <= 0.0 { return Err("Amount must be > 0".into()); }
            let data = client.get_quote(token, amount).await.map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(&data).unwrap())
        }
        "vaea_find_best_route" => {
            let token = args["token"].as_str().ok_or("Missing token")?;
            let amount = args["amount"].as_f64().ok_or("Missing amount")?;
            let data = client.find_best_route(token, amount).await.map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(&data).unwrap())
        }
        "vaea_build_flash_loan" => {
            let pubkey = args["user_pubkey"].as_str().ok_or("Missing user_pubkey")?;
            let mint = args["token_mint"].as_str().ok_or("Missing token_mint")?;
            let amount = args["amount"].as_u64().ok_or("Missing amount")?;
            let sources = args.get("sources").cloned().and_then(|v| {
                if v.is_array() && !v.as_array().unwrap().is_empty() {
                    Some(v.as_array().unwrap().clone())
                } else { None }
            });
            let result = client.build_flash_loan(pubkey, mint, amount, sources)
                .await.map_err(|e| e.to_string())?;
            let mut val = serde_json::to_value(&result).unwrap();
            val.as_object_mut().unwrap().insert("_agent_hint".into(), serde_json::json!({
                "instruction_layout": "ComputeBudget → begin_flash → borrow(s) → [YOUR INSTRUCTIONS] → repay(s) → end_flash",
                "insertion_point": format!("After index {}, before index {}", result.instruction_count / 2 - 1, result.instruction_count / 2),
                "security": "ATOMIC: if repay fails, everything reverts. Zero risk.",
            }));
            Ok(val)
        }
        "vaea_build_sandwich" => {
            let token = args["token"].as_str().ok_or("Missing token")?;
            let amount = args["amount"].as_f64().ok_or("Missing amount")?;
            let pubkey = args["user_pubkey"].as_str().ok_or("Missing user_pubkey")?;
            let mut val = serde_json::to_value(
                client.build_simple(token, amount, pubkey).await.map_err(|e| e.to_string())?
            ).unwrap();
            val.as_object_mut().unwrap().insert("_agent_hint".into(), serde_json::json!({
                "usage": "TX = [...prefix_instructions, ...YOUR_INSTRUCTIONS, ...suffix_instructions]",
                "security": "ATOMIC: if repay fails, everything reverts.",
            }));
            Ok(val)
        }
        "vaea_check_profitability" => {
            let token = args["token"].as_str().ok_or("Missing token")?;
            let amount = args["amount"].as_f64().ok_or("Missing amount")?;
            let revenue = args["expected_revenue"].as_f64().ok_or("Missing expected_revenue")?;
            let jito = args.get("jito_tip").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let prio = args.get("priority_fee").and_then(|v| v.as_f64()).unwrap_or(0.0);

            let quote = client.get_quote(token, amount).await.map_err(|e| e.to_string())?;
            let vaea_fee = quote.fee_breakdown.vaea_fee;
            let net_fee = 0.000005;
            let total_cost = vaea_fee + net_fee + prio + jito;
            let net_profit = revenue - total_cost;
            let rec = if net_profit > total_cost * 2.0 { "send" }
                      else if net_profit > 0.0 { "wait" }
                      else { "abort" };

            Ok(serde_json::json!({
                "profitable": net_profit > 0.0,
                "net_profit": net_profit,
                "recommendation": rec,
                "breakdown": { "revenue": revenue, "vaea_fee": vaea_fee, "network_fee": net_fee, "priority_fee": prio, "jito_tip": jito, "total_cost": total_cost },
                "quote": serde_json::to_value(&quote).unwrap(),
            }))
        }
        "vaea_get_protocol_status" => {
            let data = client.get_health().await.map_err(|e| e.to_string())?;
            Ok(serde_json::to_value(&data).unwrap())
        }
        "vaea_get_liquidity_matrix" => {
            let mut data = client.get_matrix().await.map_err(|e| e.to_string())?;
            if let Some(sym) = args.get("token").and_then(|v| v.as_str()) {
                data.tokens.retain(|t| t.symbol.eq_ignore_ascii_case(sym) || t.mint == sym);
            }
            Ok(serde_json::to_value(&data).unwrap())
        }
        _ => Err(format!("Unknown tool: {}", name)),
    }
}
