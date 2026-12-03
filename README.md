# VORTEX AI

VORTEX AI is a Telegram Mini App with a private AI backend.

## Existing application

The current production application remains on Node.js while the migration is developed and verified. It includes Telegram Mini App integration, AI chat, assistant tools, planning, translation, focus timer, projects, profiles and settings.

## Rust / Python / C++ migration

An additive migration scaffold is available on the `rewrite/rust-python-cpp` branch:

- **Rust** gateway: public API entry point and service routing.
- **Python** AI service: provider adapter and AI orchestration.
- **C++** core: native library for measured CPU-intensive routines.
- Docker Compose for local service development.
- GitHub Actions checks for all three languages.

See [the migration architecture and phases](docs/RUST-PYTHON-CPP-MIGRATION.md).

The migration is intentionally additive: the existing Mini App and Node.js server are not removed until Telegram authentication, all AI providers, file/image/video handling, analytics, bot webhook/polling, and API compatibility have been ported and tested. This keeps the current deployment recoverable.

## Run the existing application

Requirements: Node.js 20+.

```sh
npm start
```

Open http://localhost:3000. Telegram-specific features require opening the app through Telegram.

## Run the migration services

Set `OPENAI_API_KEY` in your environment, then run:

```sh
docker compose -f docker-compose.migration.yml up --build
```

The Rust gateway listens on port 8080. See the migration guide for the C++ build and API examples.

## Secrets

Keep AI provider keys and Telegram bot credentials in deployment environment variables. Never commit secrets or place them in frontend assets.
