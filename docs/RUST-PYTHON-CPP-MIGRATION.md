# VORTEX AI — Rust / Python / C++ migration

## Why this is additive first
The existing Telegram Mini App and Node.js server remain untouched while the new services are brought up and verified. This avoids breaking the deployed application during migration. The old server remains the production entry point until API parity, Telegram authentication, provider parity, and regression tests are complete.

## Target responsibilities
- **Rust gateway:** public HTTP API, request validation, rate limiting, Telegram init-data verification, routing, observability.
- **Python AI service:** provider adapters, prompt orchestration, file/image context processing, AI tools.
- **C++ core:** isolated CPU-heavy algorithms exposed through a stable C ABI and called by Rust.
- **Existing web client:** retained initially; its API is switched only after compatibility tests pass.

## Current scaffold
- Rust: `services/rust-gateway` exposes health and chat proxy endpoints.
- Python: `services/python-ai` exposes health and an OpenAI-compatible chat adapter.
- C++: `services/cpp-core` builds a small shared library with a C ABI.
- Compose: `docker-compose.migration.yml` runs the Rust and Python services locally.

## Local development
1. Set `OPENAI_API_KEY` in your shell (never commit it).
2. Run `docker compose -f docker-compose.migration.yml up --build`.
3. Check `http://localhost:8080/health`.
4. Send a JSON POST to `http://localhost:8080/api/ai/chat` with `{"message":"Hello" }`.

Build the C++ module separately:
```sh
cmake -S services/cpp-core -B build/cpp
cmake --build build/cpp --config Release
```

## Migration phases
1. Bring up services alongside the current app.
2. Port Telegram auth, webhook/polling, admin and analytics behavior to Rust.
3. Port Gemini, OpenAI and DeepSeek adapters plus image/video/file support to Python.
4. Connect the C++ core to Rust via its C ABI for measured CPU-bound workloads.
5. Add contract and end-to-end tests; compare old and new API responses.
6. Switch the frontend API to Rust only after parity is demonstrated.
7. Remove Node.js only after production traffic and rollback checks pass.

## Security requirements
- Keep all API and Telegram secrets in runtime environment variables.
- Replace permissive CORS before production exposure.
- Add bounded request sizes, per-user rate limits, Telegram signature validation, timeouts and structured error redaction before cutover.
- Do not expose the Python service publicly; only the Rust gateway should be reachable.
