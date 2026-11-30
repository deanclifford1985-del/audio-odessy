# Deploying Audio Odessy

GitHub is the source of truth. Every push to `main` runs the tests (GitHub Actions) and can redeploy
the web game automatically. The iPhone app loads that live game, so players on TestFlight, the App Store
and the browser always play the same version and share the same stories.

```
GitHub (main) ──► Netlify  (auto-deploys on every push)  ─┐
              └─► Replit   (pull + Republish)             ├─► the live game  ◄── iPhone app (Expo WebView shell)
                                                          ┘                  ◄── any browser
```

Pick **one** host for the live game (the one in `mobile/app.json` → `extra.gameUrl`). Both read the same
Supabase database, so you can switch later without losing stories.

## 1. Database (once)
Create a free Supabase project and run `supabase/migrations/0001_init.sql` in its SQL editor.
Keep `SUPABASE_URL` and the **service role** key for the steps below. Never put them in a `VITE_` variable.

## 2a. Netlify (recommended: auto-deploys on push)
1. Netlify → **Add new site → Import an existing project → GitHub** → pick `audio-odessy`.
   The build settings are read from `netlify.toml`.
2. Site settings → Environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_PROVIDER`
   (`mock` for free testing, or `anthropic` / `openai` plus `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`).
3. Deploy. From then on, every push to `main` redeploys automatically.

## 2b. Replit (always-on server, text streams directly)
1. Replit → **Create → Import from GitHub** → `audio-odessy`. Name it **Audio Odessy**.
2. Add the same Secrets as above. Press **Run** to test, then **Deploy** (the build and run commands are in `.replit`).
3. After pushing to GitHub, open the Repl → Git pane → **Pull**, then **Republish**.

## 3. iPhone app (TestFlight / App Store)
1. Replit → Import the same repo a second time and name it **Audio Odessy Mobile**.
   Add the Secret `AUDIO_ODESSY_MODE = mobile` and press **Run**, then scan the QR code with Expo Go.
2. Set `mobile/app.json` → `extra.gameUrl` to the live game URL from step 2 and commit it.
3. Build and submit: see `mobile/README.md` (`eas build` then `eas submit`).

Game updates never need a new App Store build. Only changes inside `mobile/` (icon, name, native features) do.
