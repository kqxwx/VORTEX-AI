# VORTEX AI

Cyber-neon Telegram Mini App / personal digital workspace.

## Features
- Mobile-first dashboard, planner, profile and local theme customization.
- Personal dashboard: hide and reorder tool cards.
- AI Image Studio using the Pollinations image API.

## Run locally
Open `index.html` through a static web server. Telegram WebApp integration activates when opened inside Telegram; browser preview remains available.

## Enable AI image generation
1. Create a Pollinations API key at https://enter.pollinations.ai/keys.
2. Open **AI Изображения** in the app and paste the key into the API key field.
3. Choose a model, image ratio and style, enter a prompt, then generate.
4. The key is kept only in the current tab's JavaScript memory and is not written to localStorage or the repository. Reloading the tab clears it.

Image generation requires a valid Pollinations key and may consume the balance or budget configured for that key. Model availability and pricing are controlled by Pollinations. Never commit a secret key to GitHub or embed it in source code.

API reference: https://gen.pollinations.ai/docs
