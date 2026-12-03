use axum::{
    extract::{ConnectInfo, State},
    http::{HeaderMap, HeaderValue, StatusCode},
    routing::{get, post},
    Json, Router,
};
use hmac::{Hmac, Mac};
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::Sha256;
use std::{collections::HashSet, env, net::SocketAddr, sync::Arc, time::{SystemTime, UNIX_EPOCH}};
use tower_http::{cors::{AllowOrigin, CorsLayer}, trace::TraceLayer};
use url::form_urlencoded;

type HmacSha256 = Hmac<Sha256>;

extern "C" {
    fn vortex_count_tokens(data: *const std::os::raw::c_char, length: usize) -> usize;
}

#[derive(Clone)]
struct AppState {
    client: Client,
    ai_url: String,
    telegram_token: Option<String>,
    allowed_origins: Arc<HashSet<String>>,
}

#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChatRequest {
    #[serde(default)]
    init_data: Option<String>,
    #[serde(default)]
    messages: Vec<ChatMessage>,
    #[serde(default)]
    image: Option<ImagePayload>,
    #[serde(default)]
    instructions: Option<String>,
    #[serde(default)]
    model: Option<String>,
}
#[derive(Deserialize, Serialize)]
struct ChatMessage { role: String, text: String }
#[derive(Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct ImagePayload { mime_type: String, data: String }

#[derive(Serialize)]
struct ErrorResponse { error: String }

async fn health() -> Json<Value> {
    Json(json!({"ok": true, "service": "vortex-rust-gateway"}))
}

fn verify_telegram_init_data(init_data: &str, token: &str) -> bool {
    if init_data.is_empty() || init_data.len() > 8192 { return false; }
    let pairs: Vec<(String, String)> = form_urlencoded::parse(init_data.as_bytes())
        .map(|(k, v)| (k.into_owned(), v.into_owned())).collect();
    let received = match pairs.iter().find(|(k, _)| k == "hash").map(|(_, v)| v) {
        Some(value) if value.len() == 64 => value.clone(),
        _ => return false,
    };
    let mut fields: Vec<(String, String)> = pairs.into_iter().filter(|(k, _)| k != "hash").collect();
    fields.sort_by(|a, b| a.0.cmp(&b.0));
    let check = fields.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("\n");

    let mut secret_mac = match HmacSha256::new_from_slice(b"WebAppData") { Ok(m) => m, Err(_) => return false };
    secret_mac.update(token.as_bytes());
    let secret = secret_mac.finalize().into_bytes();
    let mut data_mac = match HmacSha256::new_from_slice(&secret) { Ok(m) => m, Err(_) => return false };
    data_mac.update(check.as_bytes());
    let calculated = hex::encode(data_mac.finalize().into_bytes());
    if !constant_time_eq(calculated.as_bytes(), received.as_bytes()) { return false; }

    let auth_date = fields.iter().find(|(k, _)| k == "auth_date").and_then(|(_, v)| v.parse::<u64>().ok());
    let user_json = fields.iter().find(|(k, _)| k == "user").and_then(|(_, v)| serde_json::from_str::<Value>(v).ok());
    if !matches!(user_json, Some(ref user) if user.get("id").is_some() && user.get("is_bot") != Some(&Value::Bool(true))) {
        return false;
    }
    let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    matches!(auth_date, Some(ts) if ts <= now + 60 && now.saturating_sub(ts) <= 86400)
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() { return false; }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b) { diff |= x ^ y; }
    diff == 0
}

async fn chat(
    State(state): State<AppState>,
    ConnectInfo(_peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    Json(payload): Json<ChatRequest>,
) -> Result<Json<Value>, (StatusCode, Json<ErrorResponse>)> {
    if payload.messages.is_empty() || payload.messages.len() > 20 {
        return Err((StatusCode::BAD_REQUEST, Json(ErrorResponse { error: "messages must contain 1..20 items".into() })));
    }
    let total: usize = payload.messages.iter().map(|m| m.text.len()).sum();
    if total == 0 || total > 40_000 || payload.messages.iter().any(|m| !["user", "assistant", "model"].contains(&m.role.as_str())) {
        return Err((StatusCode::BAD_REQUEST, Json(ErrorResponse { error: "invalid chat messages".into() })));
    }
    if let Some(image) = &payload.image {
        if image.data.len() > 8_500_000 || !["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm"].contains(&image.mime_type.as_str()) {
            return Err((StatusCode::BAD_REQUEST, Json(ErrorResponse { error: "invalid or oversized media".into() })));
        }
    }
    if let Some(token) = &state.telegram_token {
        let init_data = payload.init_data.as_deref().unwrap_or("");
        if !verify_telegram_init_data(init_data, token) {
            return Err((StatusCode::UNAUTHORIZED, Json(ErrorResponse { error: "Telegram session is not verified".into() })));
        }
    }

    if let Some(origin) = headers.get(axum::http::header::ORIGIN).and_then(|v| v.to_str().ok()) {
        if !state.allowed_origins.contains(origin) {
            return Err((StatusCode::FORBIDDEN, Json(ErrorResponse { error: "origin is not allowed".into() })));
        }
    }

    let token_text = payload.messages.iter().map(|m| m.text.as_str()).collect::<Vec<_>>().join(" ");
    let estimated_tokens = unsafe {
        vortex_count_tokens(token_text.as_ptr() as *const std::os::raw::c_char, token_text.len())
    };

    let response = state.client.post(format!("{}/chat", state.ai_url))
        .json(&payload).send().await
        .map_err(|_| (StatusCode::BAD_GATEWAY, Json(ErrorResponse { error: "AI service is unavailable".into() })))?;
    let status = response.status();
    let mut body = response.json::<Value>().await.unwrap_or_else(|_| json!({"error":"invalid AI service response"}));
    if !status.is_success() {
        let message = body.get("error").or_else(|| body.get("detail")).and_then(Value::as_str).unwrap_or("AI request failed").to_string();
        return Err((StatusCode::from_u16(status.as_u16()).unwrap_or(StatusCode::BAD_GATEWAY), Json(ErrorResponse { error: message })));
    }
    if let Some(object) = body.as_object_mut() {
        object.insert("metrics".into(), json!({"estimatedTokens": estimated_tokens}));
    }
    Ok(Json(body))
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(env::var("RUST_LOG").unwrap_or_else(|_| "info".into()))
        .init();

    let origins: HashSet<String> = env::var("CORS_ALLOWED_ORIGINS")
        .unwrap_or_else(|_| "https://kqxwx.github.io,https://vortex-ai-production-202dd523.up.railway.app,http://localhost:3000".into())
        .split(',').map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect();
    let origin_values: Vec<HeaderValue> = origins.iter().filter_map(|s| s.parse().ok()).collect();
    let cors = CorsLayer::new().allow_origin(AllowOrigin::list(origin_values))
        .allow_methods([axum::http::Method::POST, axum::http::Method::GET, axum::http::Method::OPTIONS])
        .allow_headers([axum::http::header::CONTENT_TYPE, axum::http::header::AUTHORIZATION]);

    let state = AppState {
        client: Client::builder().timeout(std::time::Duration::from_secs(90)).build().expect("HTTP client"),
        ai_url: env::var("AI_SERVICE_URL").unwrap_or_else(|_| "http://127.0.0.1:8000".into()),
        telegram_token: env::var("TELEGRAM_BOT_TOKEN").ok().filter(|s| !s.is_empty()),
        allowed_origins: Arc::new(origins),
    };
    let app = Router::new()
        .route("/health", get(health))
        .route("/api/chat", post(chat))
        .route("/api/ai/chat", post(chat))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let addr: SocketAddr = format!("0.0.0.0:{}", env::var("PORT").unwrap_or_else(|_| "8080".into()))
        .parse().expect("valid listen address");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind gateway");
    tracing::info!("VORTEX Rust gateway listening on {addr}");
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>()).await.expect("serve gateway");
}


#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn constant_time_comparison_checks_length_and_content() {
        assert!(constant_time_eq(b"same", b"same"));
        assert!(!constant_time_eq(b"same", b"diff"));
        assert!(!constant_time_eq(b"short", b"long"));
    }

    #[test]
    fn telegram_verifier_rejects_missing_or_malformed_data() {
        assert!(!verify_telegram_init_data("", "test-token"));
        assert!(!verify_telegram_init_data("auth_date=1&hash=bad", "test-token"));
    }

    #[test]
    fn telegram_verifier_accepts_a_fresh_valid_signature() {
        let token = "test-token";
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs();
        let mut fields = vec![
            ("auth_date".to_string(), now.to_string()),
            ("query_id".to_string(), "AAEAA".to_string()),
            ("user".to_string(), r#"{"id":42,"is_bot":false}"#.to_string()),
        ];
        fields.sort_by(|a, b| a.0.cmp(&b.0));
        let check = fields.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("\n");
        let mut secret_mac = HmacSha256::new_from_slice(b"WebAppData").unwrap();
        secret_mac.update(token.as_bytes());
        let secret = secret_mac.finalize().into_bytes();
        let mut data_mac = HmacSha256::new_from_slice(&secret).unwrap();
        data_mac.update(check.as_bytes());
        let hash = hex::encode(data_mac.finalize().into_bytes());
        let mut query = form_urlencoded::Serializer::new(String::new());
        for (key, value) in fields { query.append_pair(&key, &value); }
        query.append_pair("hash", &hash);
        assert!(verify_telegram_init_data(&query.finish(), token));
    }
}
