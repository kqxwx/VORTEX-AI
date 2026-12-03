use axum::{extract::State, http::StatusCode, routing::{get, post}, Json, Router};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::{env, net::SocketAddr};
use tower_http::{cors::CorsLayer, trace::TraceLayer};

#[derive(Clone)]
struct AppState { client: Client, ai_url: String }

#[derive(Deserialize)]
struct ChatRequest {
    message: String,
    #[serde(default)]
    conversation_id: Option<String>,
    #[serde(default)]
    provider: Option<String>,
    #[serde(default)]
    model: Option<String>,
}

#[derive(Serialize)]
struct ErrorResponse { error: String }

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({"ok": true, "service": "vortex-rust-gateway"}))
}

async fn chat(
    State(state): State<AppState>,
    Json(payload): Json<ChatRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorResponse>)> {
    if payload.message.trim().is_empty() || payload.message.len() > 40_000 {
        return Err((StatusCode::BAD_REQUEST, Json(ErrorResponse {
            error: "message must contain 1..40000 bytes".into(),
        })));
    }

    let response = state.client
        .post(format!("{}/chat", state.ai_url))
        .json(&payload)
        .send().await
        .map_err(|_| (StatusCode::BAD_GATEWAY, Json(ErrorResponse {
            error: "AI service is unavailable".into(),
        })))?;

    let status = response.status();
    let body = response.json::<serde_json::Value>().await
        .unwrap_or_else(|_| serde_json::json!({"error": "invalid AI service response"}));
    if !status.is_success() {
        return Err((StatusCode::BAD_GATEWAY, Json(ErrorResponse {
            error: body.get("error").and_then(|v| v.as_str())
                .unwrap_or("AI request failed").to_string(),
        })));
    }
    Ok(Json(body))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(env::var("RUST_LOG").unwrap_or_else(|_| "info".into()))
        .init();

    let state = AppState {
        client: Client::new(),
        ai_url: env::var("AI_SERVICE_URL").unwrap_or_else(|_| "http://127.0.0.1:8000".into()),
    };
    let app = Router::new()
        .route("/health", get(health))
        .route("/api/ai/chat", post(chat))
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let addr: SocketAddr = format!("0.0.0.0:{}", env::var("PORT").unwrap_or_else(|_| "8080".into()))
        .parse().expect("valid listen address");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind gateway");
    tracing::info!("VORTEX Rust gateway listening on {addr}");
    axum::serve(listener, app).await.expect("serve gateway");
}
