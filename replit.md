# Audio Odessy on Replit

The repository lives on GitHub; Replit imports it. Keep changes focused and run the tests.

## Two Replit projects from one repo
- **Audio Odessy** (the game): press Run. `start.sh` builds the web app and starts
  `dist-server/server.mjs` on port 5000 (web app + `/api`). Story text streams directly.
- **Audio Odessy Mobile**: add the Secret `AUDIO_ODESSY_MODE = mobile`, then press Run.
  Expo starts on 8081; the phone-preview page with the Expo Go QR code opens at the Repl web address (port 5000).

## Secrets (game project)
- `AI_PROVIDER` = `mock` (no key, free) | `anthropic` | `openai`
- `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`: server-side only, never `VITE_`-prefixed
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: **required before you Deploy**. Without them,
  stories are saved to files in `.data/`, which a Replit deployment does not keep between publishes.

## Commands
- `npm test`: engine tests (vitest)
- `npm run dev`: Vite dev server with hot reload (port 5173)
- `npm run serve`: production build + Node server (what Run and Deploy use)
- Do not set `VITE_GENERATION_MODE=background` here; that mode is for Netlify only.
