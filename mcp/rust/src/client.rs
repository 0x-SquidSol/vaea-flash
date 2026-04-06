use anyhow::{Context, Result};
use reqwest::Client;
use serde_json::Value;

use crate::types::*;

const TIMEOUT_SECS: u64 = 8;

pub struct VaeaClient {
    http: Client,
    base_url: String,
}

impl VaeaClient {
    pub fn new(base_url: &str) -> Self {
        let http = Client::builder()
            .timeout(std::time::Duration::from_secs(TIMEOUT_SECS))
            .user_agent("vaea-mcp-rust/0.1.0")
            .build()
            .expect("Failed to create HTTP client");

        Self {
            http,
            base_url: base_url.trim_end_matches('/').to_string(),
        }
    }

    pub async fn get_capacity(&self) -> Result<CapacityResponse> {
        self.get("/v1/capacity").await
    }

    pub async fn get_quote(&self, token: &str, amount: f64) -> Result<QuoteResponse> {
        self.get(&format!("/v1/quote?token={}&amount={}&source=sdk", token, amount)).await
    }

    pub async fn find_best_route(&self, token: &str, amount: f64) -> Result<VteResponse> {
        self.get(&format!("/v1/vte?token={}&amount={}&source=sdk&alternatives=true", token, amount)).await
    }

    pub async fn build_flash_loan(&self, user_pubkey: &str, token_mint: &str, amount: u64, sources: Option<Vec<Value>>) -> Result<FlashBuildResponse> {
        let body = serde_json::json!({
            "user_pubkey": user_pubkey,
            "token_mint": token_mint,
            "amount": amount,
            "sources": sources.unwrap_or_default(),
            "source": "sdk",
            "priority_fee": "auto",
        });
        self.post("/v1/flash/build", &body).await
    }

    pub async fn build_simple(&self, token: &str, amount: f64, user_pubkey: &str) -> Result<BuildResponse> {
        let body = serde_json::json!({
            "token": token,
            "amount": amount,
            "user_pubkey": user_pubkey,
            "source": "sdk",
        });
        self.post("/v1/build", &body).await
    }

    pub async fn get_health(&self) -> Result<HealthResponse> {
        self.get("/v1/health").await
    }

    pub async fn get_matrix(&self) -> Result<MatrixResponse> {
        self.get("/v1/matrix").await
    }

    pub async fn get_sources(&self) -> Result<Value> {
        self.get("/v1/sources").await
    }

    pub async fn get_stats(&self) -> Result<Value> {
        self.get("/v1/stats").await
    }

    pub async fn get_discovery(&self) -> Result<Value> {
        self.get("/v1/discovery").await
    }

    // ── HTTP primitives ──────────────────────────────────

    async fn get<T: serde::de::DeserializeOwned>(&self, path: &str) -> Result<T> {
        let url = format!("{}{}", self.base_url, path);
        let resp = self.http.get(&url).send().await
            .with_context(|| format!("GET {}", path))?;
        let status = resp.status();
        if !status.is_success() {
            let body = resp.text().await.unwrap_or_default();
            anyhow::bail!("API {} on {}: {}", status, path, &body[..body.len().min(200)]);
        }
        resp.json().await.with_context(|| format!("Parse {}", path))
    }

    async fn post<T: serde::de::DeserializeOwned>(&self, path: &str, body: &Value) -> Result<T> {
        let url = format!("{}{}", self.base_url, path);
        let resp = self.http.post(&url).json(body).send().await
            .with_context(|| format!("POST {}", path))?;
        let status = resp.status();
        if !status.is_success() {
            let text = resp.text().await.unwrap_or_default();
            anyhow::bail!("API {} on {}: {}", status, path, &text[..text.len().min(200)]);
        }
        resp.json().await.with_context(|| format!("Parse {}", path))
    }
}
