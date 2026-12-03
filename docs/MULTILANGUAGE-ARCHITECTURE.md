# VORTEX AI — multilingual architecture

This repository is a polyglot system, not a requirement to duplicate every feature in every language. The Telegram Mini App remains the product UI; services communicate through versioned HTTP/JSON contracts.

## Runtime ownership

| Language | Component | Responsibility |
|---|---|---|
| JavaScript / TypeScript | Existing Mini App + SDK | Telegram UI, browser integration, typed API client |
| Rust | API gateway | Routing, request validation, auth boundary, rate limits |
| Python | AI service | Model providers, prompt orchestration, file and image context |
| C++ | Native core | CPU-bound utilities exposed through a narrow C ABI |
| Java | Jobs service | Durable background workflows and enterprise integrations |
| Go | Events service | Lightweight event ingestion and internal event fan-out |

## Additional language support

Kotlin, C#, PHP, Ruby, Swift, Dart, and shell tooling may be added as clients or adapters when a concrete integration needs them. They should consume the same OpenAPI contract rather than implement competing business logic. Do not create placeholder services solely to claim language coverage.

## Contract and security rules

- Keep API payloads backward-compatible with the current `app.js` until the Mini App is migrated and regression-tested.
- Version public contracts under `/api/v1`; internal service routes must not be exposed publicly.
- Telegram init-data verification belongs at the Rust gateway and must validate signature and auth_date before accepting user identity.
- Restrict CORS to configured Mini App origins; never use wildcard CORS with credentials.
- Apply request size limits, per-user rate limits, timeouts, structured logs, and secret redaction.
- AI provider keys stay server-side. Never ship them to browser bundles.
- Java jobs and Go events endpoints are scaffolds: connect a durable queue/event broker and authentication before production use.
- C++ ABI calls require input bounds checks and tests; keep unsafe/native boundaries small.

## Local development

The Rust/Python stack is described in `docker-compose.migration.yml`. Java can be run with `mvn -f services/java-jobs/pom.xml spring-boot:run`; Go with `go run ./services/go-events`. TypeScript SDK checks run with `npm install --prefix packages/typescript-sdk && npm run typecheck --prefix packages/typescript-sdk`.

## Migration policy

The original Node.js application remains the compatibility reference until every existing feature has an equivalent implementation and end-to-end tests pass. Do not remove it or switch production traffic as part of scaffolding.
