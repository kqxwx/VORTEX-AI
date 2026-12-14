# VORTEX AI

VORTEX AI is a Telegram Mini App with a Dark Premium interface and a private AI backend.

## Features

- Telegram Mini App integration and verified Telegram analytics.
- AI chat with Google Gemini and DeepSeek provider selection. OpenAI is disabled. Providers without server API keys are shown as unavailable.
- AI secretary mode, study prompts, and text/file/image context in chat.
- Translation, personal task planner, focus timer, idea generator, and project spaces.
- Personal profile, AI preferences, chat history, settings export/import.
- Customizable home screen: hide and reorder dashboard cards.
- Responsive layout for Telegram on phones and desktop.

## Requirements

- Node.js 20+
- GEMINI_API_KEY and/or DEEPSEEK_API_KEY
- TELEGRAM_BOT_TOKEN for verified Telegram Mini App sessions and Telegram bot polling
- `TELEGRAM_OWNER_ID` for owner-only controls; use the numeric Telegram user ID. Owner access is disabled when this value is missing.

## Run locally

    npm start

Open http://localhost:3000 for a local preview. Telegram-specific features and verified analytics require opening the app through Telegram.

## Deploy

1. Deploy this repository as a Node.js service on Railway.
2. Add the required API keys in the service Variables.
3. Generate a public HTTPS domain.
4. Set the Telegram Mini App URL to that domain in BotFather.
5. Open the Mini App from Telegram and test /api/health.

The AI keys and Telegram bot token must remain in server environment variables. Never put secrets in index.html, styles.css, app.js, or Git commits.

## Notes

- Projects, tasks, profile preferences, and dashboard layout are stored locally in the Telegram WebView/browser on the current device. Chat history can also sync through Telegram CloudStorage when available.
- Chat attachments support common images, MP4/WEBM video, PDF through Gemini, and text files (TXT, MD, CSV, JSON). DOCX parsing is not included.
- The interface includes a Galaxy Ice theme, selectable Winter/Midnight/Light themes, and a quick command palette (⌘K / Ctrl+K).\n- Analytics counters are in-memory and reset when the server restarts.
