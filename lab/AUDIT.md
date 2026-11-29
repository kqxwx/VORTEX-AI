# VORTEX LAB — baseline audit

Date: 2026-11-29
Scope: isolated `vortex-lab` branch only. Production `main`, production Railway service and Telegram bot are out of scope.

## Current baseline

The current LAB page is a copy of the existing VORTEX HTML/CSS/JS. The visual system is in `lab/public/index.html` and `lab/public/styles.css`; the client behavior is currently concentrated in one large `lab/public/app.js`. The LAB server is currently only a static Express server and does not provide the API used by the interface.

## Confirmed defects / integration gaps

1. **Backend missing in LAB.** The client calls `/api/chat`, `/api/health`, `/api/analytics/open` and `/api/admin/stats`. The existing LAB server only implements `/health`; AI chat, provider health, analytics and admin stats cannot work there.
2. **Asset version mismatch.** The HTML requests `styles.css?v=23` but `app.js?v=22`. This can leave stale client code in the browser.
3. **Unused connection status target.** The client optionally looks for `#connectionPill`, but the HTML has no such element. It is currently guarded, so this is not a crash, but it is dead UI wiring.
4. **Environment safety issue in the original server.** The original server automatically configures a Telegram webhook when `TELEGRAM_BOT_TOKEN` is present and falls back to the production bot domain if `RAILWAY_PUBLIC_DOMAIN` is absent. Reusing it in LAB without an explicit guard could affect the production bot. LAB must require a dedicated opt-in flag and must never default to the production domain.
5. **No automated regression gate in LAB.** The LAB package has no syntax-check or smoke-test script; add checks before larger refactoring.

## Existing user-facing feature inventory to preserve

- Home dashboard and configurable/hideable/reorderable dashboard cards.
- AI chat, provider/model picker, role modes, conversation history, new/clear/export chat.
- Text and image attachments; voice input where browser support exists.
- AI secretary mode.
- Study prompts / learning center.
- Task planner and focus timer.
- Translation and model selection.
- Idea generator / reset / focus tools.
- Project spaces.
- Profile and personal profile data.
- AI preferences, appearance themes/accent, ambient effects, snowfall controls, responsive/device/font/reduced-motion options.
- Chat history preference, settings export/import, local data reset.
- Telegram Mini App integration, Telegram BackButton/CloudStorage where available.
- Verified Telegram analytics and admin statistics (only when Telegram credentials and admin identity are configured).

## Rewrite rules

- Preserve the current HTML structure, typography, palette, spacing, component language and motion identity. Do not redesign the product.
- Preserve the above features and existing local user data keys where practical; introduce versioned migrations instead of silently discarding data.
- Separate UI, state, storage, API, feature modules and server concerns.
- Keep all secrets server-side. Never copy production credentials or enable the production Telegram bot from LAB.
- Validate each module and feature before moving to the next one.
- Do not merge to `main`, modify production Railway, or change the production bot.

## Verification checklist

- [ ] Node syntax checks pass.
- [ ] Static audit: unique IDs, all `data-view` targets resolve, all required API paths exist.
- [ ] Health endpoint returns provider configuration without leaking secrets.
- [ ] Chat endpoint validates input, authorization and rate limits.
- [ ] Every listed feature has a smoke test or a documented manual check.
- [ ] Mobile and desktop layout remain visually consistent with the original VORTEX design.
- [ ] Telegram bot startup is impossible without an explicit LAB-only opt-in and dedicated test token.
