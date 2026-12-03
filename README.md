# VORTEX AI

VORTEX AI is a Telegram Mini App and private Telegram AI bot.

## Existing Telegram product

The Node.js server remains the compatibility and product layer. It owns Telegram webhook handling, bot commands, Mini App static assets, Telegram init-data validation, admin analytics, Supabase conversation memory, and fallback AI provider calls.

## Polyglot AI path

The migration branch adds an optional inference path while preserving the existing app:

- **JavaScript / TypeScript** — Telegram Mini App, bot orchestration, typed client SDK.
- **Rust** — API gateway, Telegram init-data verification, CORS allowlist, request validation.
- **Python** — Gemini, OpenAI Responses API, and DeepSeek provider adapters.
- **C++** — native core linked into the Rust gateway for lightweight text metrics.
- **Java 21** — internal background-job API scaffold (durable queue integration still required).
- **Go** — internal event-ingestion API scaffold (durable event storage/broker integration still required).

The Mini App keeps using its existing `/api/chat` contract. The Node server can route AI inference through Rust/Python when `VORTEX_USE_POLYGLOT_AI=true`, `RUST_GATEWAY_URL`, and `PYTHON_AI_SERVICE_URL` are configured. The private Telegram bot can use the Python Gemini adapter through the same feature flag. If a new service is unavailable, the Node server falls back to the existing provider implementation.

## Run the full local stack

Requirements: Docker Compose v2.

```sh
cp .env.example .env
# Add at least TELEGRAM_BOT_TOKEN and one AI provider key to .env
docker compose -f docker-compose.migration.yml up --build
```

The Mini App/server is available at http://localhost:3000. The Rust gateway and Python AI service stay on the internal Docker network. Java jobs and Go events are internal-only. For local browser testing without Telegram, the existing website mode remains available; Telegram-specific authentication requires a valid Telegram launch context.

To run only the original Node app without Docker:

```sh
npm start
```

## CI and migration safety

GitHub Actions checks Node production invariants, TypeScript types, Rust tests/build (including the C++ native link), Python provider contracts, Java compilation, Go tests, and Docker Compose configuration.

The migration remains behind an explicit feature flag. Do not enable it in the live Railway service until the new Rust/Python services are deployed, configured with the same Telegram bot token and provider secrets, and verified end-to-end. Java and Go remain scaffolds until a durable queue/event store is selected. Do not remove the Node compatibility layer before the Telegram bot, Mini App, webhook, analytics, admin, and memory flows have passed regression tests.

## Secrets

Keep provider keys, Telegram bot credentials, and Supabase service-role credentials in environment variables or Railway Variables. Never commit secrets or place them in frontend assets.