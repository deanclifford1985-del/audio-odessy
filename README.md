# Audio Odessy

*Every story begins with an unwritten page.*

A private, choose-your-path novel for 2–4 readers on separate devices. Each reader guides one character; an AI **Story Master** writes most of the book, keeps one shared world, and weaves the separate perspectives together when the characters meet. Every story produces **one novel per reader**, told from that character's eyes.

**How it plays.** You mostly read. The Story Master narrates most of the novel and, at the right points, opens a **writing moment** for you: *Free Time* (camp is settled; do whatever your character would), *Task* (travel, building, facing another reader's character) or *Turning Point* (a moment the story bends on, or a world-impacting event). You write what your character does any way you like ("I go outside to get some air" is fine); the Story Master sets it into the novel as third-person prose, keeping every action and line, and continues from there, deciding what the world gives back. No multiple choice. Between moments it carries the story forward on its own, following your character's **heading**. "Let the story unfold" lets it keep going without you.

**Story spine.** The story runs in five acts (Two Roads · The Traveller Arrives · The Road Together · Home · The Council). Each act closes only when its milestones are met, and the engine validates every milestone the Story Master claims. The Council's secret and other hidden canon live on the server and are never sent to a reader. The full story foundation is in the Audio Odessy Story Foundation doc.

Legacy Defined Games — Master Build Prompt v1.

---

## Quick start (local, no accounts needed)

```bash
npm install
cp .env.example .env      # optional — defaults to the mock Story Master
npm run dev               # http://localhost:5173 (also on your LAN IP)
```

Open the site in **two different browsers** (or a desktop browser and your phone on the same Wi‑Fi using the Network URL Vite prints). One reader chooses **Begin a New Story**, shares the access code, the other chooses **Join a Story**. Each picks a character; the host presses **Open the Book**.

Local data is saved as JSON in `.data/` (delete the folder to start fresh).

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server + the same API the Netlify function serves, backed by `.data/` |
| `npm test` | Engine/server tests (vitest) — 20 tests, deterministic mock AI |
| `npm run test:e2e` | Two real browsers play a story against `npm run dev` (Playwright, Python) |
| `npm run typecheck` | TypeScript, strict |
| `npm run build` | Production build into `dist/` |
| `npm run build:standalone` | One self-contained HTML file (engine runs in the browser, mock AI, localStorage). Good for showing the experience with no server. |

E2E needs `pip install playwright && python -m playwright install chromium` (or set `CHROME_PATH` to an installed Chrome).

---

## Using a real Story Master

Set in `.env` (local) or Netlify **Site settings → Environment variables** (deployed). Keys are only ever read on the server.

```
AI_PROVIDER=anthropic          # or openai
ANTHROPIC_API_KEY=sk-ant-...
AI_MODEL=claude-sonnet-5-5     # optional override
```

**Cost:** each beat sends the scene's compact state (recent passages, rolling summary, visible facts, inventory) and asks for up to ~1,800 output tokens. Expect roughly 3–6k input + 0.6–1.2k output tokens per beat. Multiply by your provider's current per-token pricing to estimate an evening (a two-player session is often ~30–50 beats). Nothing is called while `AI_PROVIDER=mock`.

---

## Deployment (Netlify + Supabase)

Nothing has been deployed and no paid services were created. When you're ready:

1. **Supabase** (free tier is fine): create a project, open the SQL editor and run `supabase/migrations/0001_init.sql`. Copy the **Project URL** and the **service_role** key (Settings → API).
2. **Netlify**: create a site from this repository (or `netlify deploy` with the CLI). Build settings come from `netlify.toml` (`npm run build`, publish `dist`, functions in `netlify/functions`).
3. In Netlify → Environment variables, add:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `AI_PROVIDER`, plus `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` (or leave `AI_PROVIDER=mock`)
4. Deploy. Share the site URL; invitation links look like `https://your-site/#join=K7QXM-4TRWN`.

**Generation mode.** Netlify documents a 10‑second limit for streaming functions, which a real AI passage can exceed. Deploys therefore use `VITE_GENERATION_MODE=background` (set in `netlify.toml`): the page is written by `generate-background` (up to 15 minutes), the reader polls, and the finished passage is revealed with the ink-writing effect. If your site's limits allow it, set `VITE_GENERATION_MODE=stream` to see the text arrive token by token instead. Local dev streams.

For a throwaway demo without a database you can set `ALLOW_MEMORY_STORE=true`; stories vanish whenever the function goes cold.

---

## How it works

```
Browser (React)                        Server (Netlify functions / Vite dev middleware)
──────────────────                     ─────────────────────────────────────────────────
Menu · Lobby · Book reader             /api/*  → src/server/http.ts → StoryService
 └ useStory: poll + resubscribe          ├ guest sessions: 256-bit seat token, SHA-256 stored
 └ runs queued jobs, streams prose       ├ membership + permissions checked on every call
                                         ├ optimistic transactions (revision compare-and-swap)
                                         └ engine (src/engine)
                                              state.ts  create / join / claim / start / views
                                              loop.ts   contributions, jobs, validation, commit
                                              mock.ts   deterministic Story Master
                                              provider.ts Anthropic / OpenAI adapters
                                              compile.ts  finished-novel compilation
```

**Scene loop.** A reader submits free text with an idempotency key → the server validates turn, scene and beat → when every POV in the scene has written (or passed, in shared scenes) a generation job is queued → a client claims the job's lease and the Story Master returns prose plus *proposed* events → the server validates every event (inventory can't go negative or duplicate; moves only to known places; time per beat bounded; cross-POV events only to other characters, as perceivable text) → everything commits atomically with a revision check → readers see it on their next poll. Streaming text is provisional; nothing changes until the commit. Failed generation leaves state untouched and shows **Try again**.

**Echoes.** Dean and Tracy meet in Chapter 2, but their stories intertwine before that: whatever a reader establishes about their character's past can reach the other in pieces (the Traveller's annex 412's elders keep; talk on the road), never with more than a reader actually wrote.

**Guard rails.** Long roads take days on foot (≤25 miles a passage), and two characters cannot meet until **both** have reached Chapter 2: until then the traveller is held at least 8 miles out by detours, storms and complications. As the traveller approaches, the person waiting starts to notice signs (a distant campfire, then word of a lone man on the highway). Free-written moves are interpreted within the world's rules.

**Two novels.** Shared scenes are written once per point of view, the same events through each character's eyes. A reader's own decisions appear only in their own novel. When the host closes the book, the Library shows each reader's novel as its own volume, and participants can read both.

**One world, many perspectives.** Each character has their own location, clock, knowledge and scene history. Clocks may drift at most 72 hours apart. A radio broadcast or traveller's news becomes a *pending delivery* that surfaces only in the receiver's next beat, as what they could actually perceive. When Dean's journey ends, Tracy's next beat absorbs the arrival and both stories merge into a shared scene where each reader writes or passes before the Story Master resolves.

**Privacy.** During play each reader receives only their own POV's passages, inventory, journal, map and the people they have met. NPC hidden motives never leave the server. A finished novel is readable by its participants only — there is no public sharing.

**Player agency.** Player words are committed verbatim as their own passages; the Story Master is instructed never to invent a player character's major choices, consent, dialogue commitments or irreversible actions.

---

## Project layout

```
src/shared/      types, scenario seed (After the Silence), ids
src/engine/      narrative engine (pure TS, runs on server or in-browser)
src/server/      service, HTTP router, stores (file, memory, Supabase), Vite dev plugin
src/client/      React UI: screens/, useStory hook, settings, icons, art
src/assets/art/  generated artwork (WebP)
netlify/         functions: api (all endpoints), generate-background (durable jobs)
supabase/        SQL migrations
tests/           vitest engine tests, Playwright two-browser e2e
```

## Accessibility

Real selectable text; adjustable text size; writing speed (gentle → instant); reduced-motion mode (also follows the OS setting) that skips the book-opening and ink animation; keyboard paging (←/→, PgUp/PgDn, Home/End); Esc closes panels; swipe on touch; focus moves to new screens and returns to the tab that opened a panel; no functional text baked into images.

## Platforms: web, Replit and the iPhone app

One GitHub repo covers all of it, the same way Boomtown is set up:
- **Netlify:** `netlify.toml` + `netlify/functions` (auto-deploys on every push)
- **Replit:** `.replit` + `start.sh` + `src/server/node.ts` (a plain Node server; text streams directly)
- **iPhone / Android:** `mobile/`, an Expo WebView shell that loads the live game (TestFlight / App Store)

See **DEPLOY.md** for the step-by-step.

## Storylines
- **After the Silence:** post-apocalyptic; Dean from Bunker 499, Tracy leading Bunker 412.
- **Ashfall: The Forgotten Lineage:** fantasy; Dean summoned across the Ashfall, Tracy the Academy's Arrival Steward. Adapted from Dean's original campaign (see `src/shared/scenarioAshfall.ts` for provenance-tagged canon).
