# Audio Odessy — Implementation Report (v1 build)

## Status by phase

| Phase | Status | Notes |
| --- | --- | --- |
| 1 · Menu, responsive book reader, seeded scenario, mock engine | **Done** | Approved concept‑4 look; opening animation; live ink writing; tabs; ribbon input |
| 2 · Persistence, create/join, two clients, reconnect, privacy | **Done locally** | File store in dev; Supabase store + migration written but **not verified against a live project** |
| 3 · AI provider, event validation, cross‑POV, shared scenes, resources | **Done with mock; real providers unverified** | Anthropic/OpenAI adapters written to their streaming APIs; no keys were available to test |
| 4 · Library, compilation, polish, a11y, mobile, deploy docs | **Done** | Netlify functions bundle and run locally; **not deployed** |

## Revision 2 (Dean's feedback, 29 Nov)

| Request | What changed |
| --- | --- |
| ~75% Story Master, ~25% readers | Each decision gets the Story Master's answer plus 2 autonomous passages (≈3 : 1); every passage is written to a target length; the engine adds passages until the Story Master holds ≥ 75% of each novel's words. Journal shows the balance by passages and by words. |
| Story generates on its own | Autonomous passages follow each character's editable **heading**; "Let the story unfold" continues without a decision; at most 3 Story Master passages in a row before asking again. |
| Choose-your-path play | Story Master offers 2–4 choices at each decision point (validated, per POV, always including a way forward). Tap to choose; "Write your own" remains. Chosen paths appear as small markers in the novel. |
| Dean shouldn't arrive instantly | ≤ 25 miles per passage; meeting gated until both characters reach Chapter 3 (traveller held ≥ 8 miles out); approach signs reach Tracy at 35 and 15 miles; cross-POV deliveries are frozen per job so they're never marked received without appearing in prose (bug found and fixed). |
| Two novels per story | Shared scenes produce one passage per POV; contributions are private to their author; Library shows one volume per reader once complete; reader has a novel switcher. Streaming in shared scenes only sends a reader their own POV section. |

## Revision 3 (Story Foundation, 29 Nov)

| Request | What changed |
| --- | --- |
| No multiple choice; open, guard-railed writing | Choices removed everywhere. The Story Master opens typed writing moments (Free Time, Task, Turning Point & World Event) with a one-line framing. Readers write prose continuations that print in their novel. |
| Free Time once a chapter | The engine tells the Story Master when Free Time is owed (`freeTimeDue`). |
| Story canon from Dean | Dean (23) carries a sealed exit order to 412 and doesn't know he was selected; 412 holds the Instruction; 412 is young women 19–28 led by Tracy (19), plus elders Abe and Elias; Dean and Tracy start as strangers. |
| Five-act arc | Acts and milestones are server state. Milestones are accepted only in the right act, after enough shared story, with prerequisites (e.g. "home found" requires the interrupted close moment). |
| Hidden canon | Council secrets are Story Master–only and covered by a privacy test. The Council's motive is still open; until chosen, the Story Master only foreshadows. |
| Page turns | Slide animation only for reader-initiated turns; following new ink jumps without sliding. |

## Revision 4 (29 Nov, late)

| Request | What changed |
| --- | --- |
| Readers can type casually ("I go outside to get some air") | The Story Master returns each reader's input re-set as novel prose (`readerPassages`); the engine prints it, keeps the original as `source` (hover to see), and falls back to the raw text if the rendering is empty or balloons past 3× the input. |
| Stories intertwine before they meet | Reader-established history is recorded as backstory (only what a reader wrote). Before the meeting, fragments echo into the other POV when they ask about each other, or once a chapter: through the Traveller's annex (Tracy) or road talk (Dean), without the other's name. Echoes are frozen per job like other deliveries. |
| Meet in Chapter 2 | Meeting gate lowered from Chapter 3 to Chapter 2. |
| Tracy's nature | Canon baselines: Tracy warm and welcoming outwardly, privately sceptical of Dean, drawn to his charisma and soft manner against her will, strong for the women; Dean charismatic, soft-spoken, gentle. They colour narration; readers still decide what their characters do. |

## Revision 5 — reading pace

The book never turns a page by itself. New text no longer moves the reader; the ink writes on the visible page and, when it reaches the edge, waits there ("Continued on the next page", the next-page arrow pulses) until the reader turns. It also pauses while the reader is paging back through earlier text. The reader's place is re-found only after a resize or text-size change.

## Acceptance criteria (from page 10)

| Criterion | Evidence |
| --- | --- |
| Two browsers join the same code | e2e: desktop Chrome + phone‑sized Chrome, separate contexts |
| Dean and Tracy see different openings | e2e + unit test; each POV only receives its own passages |
| Free‑text decisions produce consistent new prose | e2e + unit: verbatim player passage, then narration, state updated |
| Authorized cross‑POV event arrives without leaking hidden facts | e2e: Dean's radio broadcast appears in Tracy's next beat; his scavenging, inventory and NPC motives never reach her |
| Simultaneous input does not duplicate events | unit: 3 concurrent submits with one key → 1 contribution, 1 job; 2 racing runners → 1 commit |
| Inventory and map persist after refresh | e2e: reload + Continue → identical inventory and map; unit: fresh service on same store |
| A completed novel can be reread | standalone e2e: host finishes → Library → read-only compiled novel with both POVs |
| Phone layout works without clipping | e2e: 390×844 viewport, no horizontal overflow; single-page reader, bottom tabs, sheet panels |
| Failed AI requests recover safely | unit: injected provider failure leaves passages/inventory untouched; retry commits |

Run them: `npm test` (20 passing) and `npm run dev` + `npm run test:e2e`.

## Art

Eight decorative pieces generated with Higgsfield (GPT Image 2.6, ~2 credits each): library backdrop, leather cover, endpaper panorama, and five chapter vignettes (Bunker 499, Bunker 412, the road, convergence, settlement). All functional text is HTML. CSS/SVG supplies parchment, ornaments, leather controls and icons, so the UI still works if images fail to load.

## Missing credentials / unverified integrations

- **AI provider keys** — none provided. Mock Story Master is used everywhere. Real adapters are untested.
- **Supabase** — no project. `SupabaseStore` and `0001_init.sql` are untested against a live database.
- **Netlify** — not deployed. Streaming vs. background generation chosen from Netlify's documented 10 s streaming limit; deploys default to background mode.

## Known limitations

- Persistence is one JSONB aggregate per story with revision CAS. Entities have stable IDs mirroring the planned tables, but normalised tables (and per-row RLS policies) are a follow-up.
- Rate limiting is per function instance (best effort). Add Netlify's platform rate limiting for production.
- Guest sessions only (seat keys). Seat keys can be copied to another device in Settings; there are no accounts or password recovery.
- In a shared scene only the reader who triggered the job sees token-by-token text; the other sees the passage animate in when it commits.
- Presence updates are skipped by the "unchanged" fast path during active play when nothing else changed (lobby presence is live).
- Completed-novel visibility is fixed to participants; the voting fields exist but there is no public-sharing UI by design.
- The mock Story Master is keyword-driven: good for testing flows, not representative of real prose quality.
- Map is a schematic with fictional coordinates; new places are placed along the travel direction.

## Suggested next steps

1. Add an Anthropic key locally (`AI_PROVIDER=anthropic`) and play a few beats to tune the system prompt and chapter length.
2. Create the Supabase project, run the migration, deploy to Netlify, and run the e2e against the deployed URL.
3. Normalise the aggregate into tables once the schema settles; add row-level policies if direct client access is ever wanted.
4. Future features from the brief: narration/ambient audio (the "Audio" in the name), generated per-chapter illustrations, PDF/EPUB export, more scenarios.

## Revision 6 — no repeated paragraphs

Reported: the same paragraphs ("At night he took the order out…", "There were reminders everywhere of the war…") appeared several times in one novel.

- The engine now sends the Story Master the opening words of every paragraph already in each reader's novel (`usedParagraphs`). The mock never reuses one of them. The list is stripped before any prompt goes to a real AI model, which is told separately never to repeat itself.
- In shared scenes, a line counts as fresh only if neither reader's telling of it is already in that reader's novel.
- The mock's banks of world, road, camp and shared lines are much larger. It also assembles new connective lines from parts (more than 2,000 combinations), and writes a shorter passage rather than repeat itself.
- The convergence scene is written only once.
- New test: a long two-player run checks every paragraph in both novels for duplicates (21 tests in total).

## Revision 7: Ashfall, Netlify Blobs, and a second storyline

**Ashfall: The Forgotten Lineage** is added as a selectable campaign (`ashfall-forgotten-lineage`). After the Silence and every existing save are untouched.
- Its canon follows the Ashfall Campaign Master Prompt. Every lore line is tagged `recovered` / `authored` / `unknown` and sent to the Story Master as `scenario.lore`. Tracy replaces Elian; Mara Vell is a separate NPC (with a server-only secret); Aldren, Evelyn and Corvin are seeded (Corvin's role is unresolved); Rowan stays unmet until the Valley.
- Separate openings: Dean starts before the summons ("The Summons") with a 90-mile journey to the Academy; Tracy starts at the Academy three days before ("Three Days Before"), as Arrival Steward, with the unexplained reserved room.
- Hard rules for this story (`scenario.rules`): only NPCs are voiced; the Story Master never writes Dean's or Tracy's speech, thoughts, consent or choices; knowledge stays separate; romance is never scripted. The built-in (mock) Story Master's Ashfall lines follow the same rules.
- Acts: Two Roads to the Academy → The Welcome (tour, missing chair) → The Hall of Callings (Hall, Valley/Rowan) → What the Valley Holds → The Forgotten Lineage. Milestones are gated as before.
- The meeting at "At the Academy Gates" reflects what Tracy prepared beforehand, and Aldren welcomes Mara home if she came with Dean.
- Developer checkpoint `valley-before-rowan`: only when the server allows it (`ALLOW_DEV_CHECKPOINTS=true`, local dev or the standalone preview); the menu shows it with `?dev=1`.
- New art (Higgsfield GPT Image 2.6): the Ashfall cover, the road, the Academy, the Chamber, the gates, the Valley.

**Engine made story-generic:** chapter titles, chapter art, convergence title, art and notice, approach signs, echo channels and triggers, and kit wording all come from the scenario. There is a public `catalog.ts` for the menu, so the client never imports Story Master canon. The New Story page has a story picker; the Lobby and Library use each story's art and covers.

**Netlify fix:** with `ALLOW_MEMORY_STORE`, the API function and the background generator ran as separate instances with separate memory, so no page was ever written. Without Supabase, Netlify now uses **Netlify Blobs** (`src/server/blobsStore.ts`): durable, shared by both functions, with compare-and-swap commits on the ETag. Tested against Netlify's local Blobs server.

**Also fixed:** FileStore used one shared temp file per story, so two simultaneous commits could fail their rename. Each write now uses a unique temp file (affects the Replit and dev servers).

Tests: 31 unit tests (including 9 for the Ashfall acceptance criteria and 1 for Blobs), the two-browser After the Silence run, a new two-browser Ashfall run (dev server and the Replit Node server), and the standalone preview.

## Revision 8: phone writing dock and "Let the Story Master continue"

Reported on iPhone: the "Add to the story" button sat below the screen and the page could not scroll to it.
- On phones the writing ribbon is now a dock pinned to the bottom of the screen. It stays above the on-screen keyboard (tracked with `visualViewport`), and the book shrinks to fit the space that is left (`100dvh`).
- The dock shows the moment and two always-visible buttons: **Write your own** (opens the textarea, with **Add to the story** / **Not now**) and **Let the Story Master continue**.
- On desktop, **Let the Story Master continue** is a full button beside **Add to the story**, replacing the small text link.
- To give the page back to the story on phones: slimmer tabs and pager, and the host's "Finish the novel" hides while the dock is open (fold the dock to reach it).
- New browser test `tests/e2e/mobile_dock.py` checks an iPhone 14 with Safari toolbars and an iPhone SE: every button on screen, writing works, continuing works.
