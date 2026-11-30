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

## 1. Saving stories
- **Netlify:** nothing to set up. Without Supabase, stories are kept in **Netlify Blobs** automatically. Blobs is durable,
  and both Netlify functions (the API and the background Story Master) share it.
- **Replit:** stories are saved as files in `.data/`, which is fine in the workspace. A Replit *deployment* loses them when it republishes.
- **To share one library between Netlify and Replit**, create a free Supabase project, run
  `supabase/migrations/0001_init.sql` in its SQL editor, and set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` on both hosts.
  These keys are server-side only. Never put them in a `VITE_` variable.

## 2a. Netlify (recommended: auto-deploys on push)
1. Netlify → **Add new site → Import an existing project → GitHub** → pick `audio-odessy`.
   The build settings are read from `netlify.toml`.
2. Site settings → Environment variables: `AI_PROVIDER` (`mock` = the free built-in Story Master, or `anthropic` / `openai`
   plus `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`, marked secret). Add the Supabase keys only if you use Supabase.
   `ALLOW_MEMORY_STORE` is no longer needed on Netlify.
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

## Storylines
- **After the Silence:** Dean (Bunker 499) and Tracy (Bunker 412), 2 to 4 readers.
- **Ashfall: The Forgotten Lineage:** Dean on the Ashfall road and Tracy, the Academy's Arrival Steward, with 2 readers.
  Developer checkpoint (just before Rowan in the Valley of Becoming): open the menu with `?dev=1`. It only works where the
  server allows it: local dev, the standalone preview, or a host with `ALLOW_DEV_CHECKPOINTS=true`.
