# VORTEX AI

VORTEX AI is a Telegram bot with an optional Telegram Mini App and a private AI backend.

## Telegram bot commands

- \`/start\` — start the assistant.
- \`/help\` — show available commands.
- \`/model\` — choose an available AI model.
- \`/lang\` — choose RU, EN or UK for replies.
- \`/reset\` — clear this conversation.
- \`/settings\` — show the active user preferences.

Language and model selection use inline buttons. The bot does not send repeated promotional Mini App links; an optional **Open VORTEX AI** button is shown only when \`TELEGRAM_MINI_APP_URL\` is set to a valid HTTPS URL.

## Requirements

- Node.js 20+
- \`TELEGRAM_BOT_TOKEN\`
- \`GEMINI_API_KEY\` for Gemini Flash-Lite
- \`RAILWAY_PUBLIC_DOMAIN\` or \`TELEGRAM_WEBHOOK_URL\` for the public webhook domain
- \`TELEGRAM_OWNER_ID\` for the owner-only administration controls
- Optional: \`SUPABASE_URL\` and \`SUPABASE_SERVICE_ROLE_KEY\` for remote preferences and chat memory
- Optional: \`DATA_DIR\` for persistent local storage
- Optional: \`TELEGRAM_MINI_APP_URL\` to show the dedicated Mini App shortcut

All provider keys and Telegram tokens must be set as server environment variables. Never use \`VITE_\` variables for secrets or commit real keys.

## Local setup

\`\`\`bash
git clone https://github.com/kqxwx/VORTEX-AI.git
cd VORTEX-AI
cp .env.example .env
# Fill in the required values in .env
npm install
npm run check:bot
npm start
\`\`\`

On Windows PowerShell, copy the example using:

\`\`\`powershell
Copy-Item .env.example .env
\`\`\`

The webhook must be exposed at a public HTTPS address. For local development, expose port \`3000\` with a secure tunnel and set \`RAILWAY_PUBLIC_DOMAIN\` to that tunnel's hostname, then restart the bot service.

## Configuration storage

User preferences are stored in \`DATA_DIR/telegram-user-preferences.json\` with restrictive file permissions. When Supabase is configured, the bot also upserts to the \`telegram_preferences\` table. Create that table with:

\`\`\`sql
create table if not exists public.telegram_preferences (
  user_id text primary key,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.telegram_preferences enable row level security;
\`\`\`

The service role key remains on the server only. If Supabase is unavailable, the local preferences file remains the fallback.

## Deploy

Deploy the repository as a Node.js service. Set the required environment variables, attach a persistent volume to \`DATA_DIR\`, configure the bot's webhook URL and test \`/api/health\`. The Mini App shortcut remains hidden unless \`TELEGRAM_MINI_APP_URL\` is explicitly configured.
