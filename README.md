# VORTEX AI

Cyber-neon Telegram Mini App and personal digital workspace.

## Modules

- Dashboard, AI assistant, study tools, planner, translator, documents and entertainment.
- Telegram Mini App support.
- Personal profile and local theme customization.
- Gemini-powered chat, translation and document analysis through a private server API.

## Run locally

Requires Node.js 20 or newer.

```bash
npm start
``

Open `http://localhost:3000`.

## Deploy on Railway

1. Create a Railway project and choose **Deploy from GitHub**.
2. Connect `kqxwx/VORTEX-AI`. Railway detects `package.json` and starts the app with `npm start`.
3. In the service's **Variables** tab, add `GEMINI_API_KEY` with your key from Google AI Studio.
4. Generate a public domain in Railway's service settings.
5. Open the Railway domain and test `/api/health`. It should return `configured: true` after the key is added.
6. Set the Telegram Mini App URL to the Railway domain in BotFather.

The Gemini key must be stored only in Railway Variables. Never add it to frontend code or commit it to GitHub.

## Supported Gemini models

- `gemini-3.8-flash`
- `gemini-3.1-pro-preview`
- `gemini-3.1-flash-lite`
