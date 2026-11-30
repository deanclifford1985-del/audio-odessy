import { newId } from '../shared/ids';
import type {
  ArcState,
  MomentKind,
  Character,
  Contribution,
  GenerationJob,
  ID,
  ItemCategory,
  MapLocation,
  Scene,
  StoryMasterInput,
  StoryMasterOutput,
  StoryState,
} from '../shared/types';
import {
  GameError,
  JOB_LEASE_MS,
  activeJobFor,
  addUnique,
  appendPassage,
  chapterCount,
  cleanText,
  findParticipant,
  getScenario,
  novelBalance,
  openScene,
  openSceneFor,
  pushEvent,
  queueJob,
  wordCount,
} from './state';
import { compileNovel } from './compile';


export const MAX_CONTRIBUTION_CHARS = 4000;
export const MAX_HOURS_PER_BEAT = 24;
export const MAX_TIME_SKEW_HOURS = 72;
export const MAX_MILES_PER_BEAT = 25; // roughly a hard day on foot
/** Hard cap on passages per chapter (the Story Master usually ends chapters sooner). */
export const BEATS_PER_CHAPTER = 8;
/** Story Master share of each reader's novel, by words. */
export const TARGET_NARRATION_SHARE = 0.75;
export const MIN_NARRATION_WORDS = 380;
export const MAX_NARRATION_WORDS = 1100;
/** Max Story Master–only passages in a row before a reader decides again. */
export const MAX_AUTO_BEATS = 3;
/** After each reader decision the Story Master answers it, then carries the story on for this many passages (≈ 3 : 1). */
export const AUTO_AFTER_DECISION = 2;
/** "Let the story unfold": passages written on top of the one the request itself produces. */
export const AUTO_AFTER_UNFOLD = 1;
/** Both characters must have reached this chapter before their roads can meet. */
export const MIN_CHAPTERS_BEFORE_MEETING = 2;
/** At most this many backstory echoes reach a POV per passage. */
export const MAX_ECHOES_PER_BEAT = 2;
/** Until the meeting gate opens, a traveller cannot get closer than this. */
export const HOLD_MILES = 8;
/** Miles remaining at which the counterpart starts noticing signs of an approaching traveller. */
export const APPROACH_SIGNS = [35, 15];
/** A cross-POV event surfaces once the receiver's clock is within this many hours of when it happened. */
export const DELIVERY_WINDOW_HOURS = 24;

const CATEGORIES: ItemCategory[] = ['food', 'water', 'currency', 'key', 'equipment', 'weapon', 'ammunition', 'medical', 'misc'];
const LOCATION_KINDS: MapLocation['kind'][] = ['bunker', 'ruin', 'settlement', 'landmark', 'road', 'wild'];

// ───────────────────────── Contributions ─────────────────────────

export interface SubmitResult {
  contributionId: ID;
  jobId: ID | null;
  duplicate: boolean;
}

export function submitContribution(
  state: StoryState,
  participantId: ID,
  input: { idempotencyKey: string; text?: string; pass?: boolean; expectedSceneId?: ID; expectedBeat?: number },
  now: number,
): SubmitResult {
  const key = cleanText(input.idempotencyKey, 80);
  if (key.length < 8) throw new GameError('bad_key', 'Missing idempotency key.');
  const existing = state.contributions.find((c) => c.idempotencyKey === key && c.participantId === participantId);
  if (existing) {
    const job = activeJobFor(state, existing.sceneId);
    return { contributionId: existing.id, jobId: job?.id ?? null, duplicate: true };
  }

  if (state.status !== 'active') throw new GameError('not_active', 'This story is not in progress.', 409);
  const p = findParticipant(state, participantId);
  const cid = p.characterId;
  if (!cid) throw new GameError('no_character', 'Choose a character first.', 409);
  const scene = openSceneFor(state, cid);
  if (!scene) throw new GameError('no_scene', 'There is no open scene for your character.', 409);
  if (input.expectedSceneId && input.expectedSceneId !== scene.id) throw new GameError('stale', 'The story has moved on. Refresh to read the latest page.', 409);
  if (typeof input.expectedBeat === 'number' && input.expectedBeat !== scene.beat) throw new GameError('stale', 'The story has moved on. Refresh to read the latest page.', 409);
  if (activeJobFor(state, scene.id)) throw new GameError('busy', 'The Story Master is still writing.', 409);
  if (!scene.awaiting.includes(cid)) throw new GameError('not_your_turn', 'The story is not waiting on you right now.', 409);
  if (cid in scene.beatInputs) throw new GameError('already_submitted', 'You have already written for this moment.', 409);

  const pass = !!input.pass;
  const text = pass ? '' : cleanText(input.text, MAX_CONTRIBUTION_CHARS);
  if (!pass && !text) throw new GameError('empty', 'Write what happens next, or let the story unfold.');

  const contribution: Contribution = {
    id: newId('con'),
    idempotencyKey: key,
    characterId: cid,
    participantId,
    sceneId: scene.id,
    beat: scene.beat,
    text,
    pass,
    ...(scene.moment ? { moment: scene.moment.kind } : {}),
    status: 'pending',
    createdAt: now,
  };
  state.contributions.push(contribution);
  scene.beatInputs[cid] = pass ? 'pass' : contribution.id;

  let jobId: ID | null = null;
  const allIn = scene.awaiting.every((id) => id in scene.beatInputs);
  if (allIn) {
    const ids = scene.awaiting.map((id) => scene.beatInputs[id]).filter((x): x is ID => x !== 'pass');
    // Contribution IDs for passes are still recorded so the job knows who passed.
    const passIds = state.contributions.filter((c) => c.sceneId === scene.id && c.beat === scene.beat && c.pass).map((c) => c.id);
    jobId = queueJob(state, scene, [...ids, ...passIds], now).id;
  }
  return { contributionId: contribution.id, jobId, duplicate: false };
}

// ───────────────────────── Jobs ─────────────────────────

export function claimJob(state: StoryState, jobId: ID, participantId: ID, now: number): GenerationJob {
  const p = findParticipant(state, participantId);
  const job = state.generationJobs.find((j) => j.id === jobId);
  if (!job) throw new GameError('no_job', 'Unknown writing job.', 404);
  const scene = state.scenes.find((s) => s.id === job.sceneId)!;
  if (!p.characterId || !scene.perspective.includes(p.characterId)) throw new GameError('forbidden', 'Not your scene.', 403);
  if (job.status === 'done') throw new GameError('done', 'Already written.', 409);
  if (job.status === 'running' && job.leaseUntil > now) throw new GameError('running', 'Already being written.', 409);
  if (job.attempts >= 6 && job.status === 'failed') {
    // Allow manual retries but keep a ceiling against runaway loops.
    if (now - job.updatedAt < 30_000) throw new GameError('cooldown', 'Give the Story Master a moment before retrying.', 429);
  }
  job.deliveryIds = deliveriesFor(state, scene).map((d) => d.id);
  job.echoIds = echoesFor(state, scene, job);
  job.status = 'running';
  job.attempts += 1;
  job.leaseUntil = now + JOB_LEASE_MS;
  job.error = null;
  job.updatedAt = now;
  return job;
}

export function failJob(state: StoryState, jobId: ID, attempt: number, message: string, now: number): boolean {
  const job = state.generationJobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'running' || job.attempts !== attempt) return false;
  job.status = 'failed';
  job.error = cleanText(message, 200) || 'The Story Master could not finish this page.';
  job.leaseUntil = 0;
  job.updatedAt = now;
  return true;
}

function charOf(state: StoryState, id: ID): Character {
  const c = state.characters.find((x) => x.id === id);
  if (!c) throw new GameError('no_character', 'Unknown character.');
  return c;
}

export function deliveriesFor(state: StoryState, scene: Scene) {
  return state.pendingDeliveries.filter((d) => {
    if (d.delivered || !scene.perspective.includes(d.toCharacterId)) return false;
    const rcv = charOf(state, d.toCharacterId);
    return rcv.worldTime + DELIVERY_WINDOW_HOURS >= d.deliverAfterWorldTime;
  });
}

export const MOMENT_KINDS: MomentKind[] = ['free-time', 'task', 'turning-point'];

/** Milestones the Story Master may achieve right now (current act, prerequisites met, enough room to build). */
export function eligibleMilestones(state: StoryState, scene: Scene) {
  const act = getScenario(state.scenarioId).acts.find((a) => a.act === state.arc.act);
  if (!act || !scene.shared) return [];
  return act.milestones.filter((m) => !state.arc.milestones[m.id] && state.arc.actBeats >= m.minActBeats && (m.requires ?? []).every((r) => state.arc.milestones[r]));
}

export function arcBrief(state: StoryState, scene: Scene): StoryMasterInput['arc'] {
  const act = getScenario(state.scenarioId).acts.find((a) => a.act === state.arc.act)!;
  return {
    act: act.act,
    title: act.title,
    guidance: act.guidance,
    allowedMilestones: eligibleMilestones(state, scene).map((m) => ({ id: m.id, description: m.description })),
    achieved: Object.keys(state.arc.milestones),
    mustNot: act.mustNot,
  };
}

const ASKS_ABOUT_OTHER = /\b(traveller|traveler|instruction|annex|who (?:is|was) he|what do we know|412|who(?:'s| is) there|the camp|the girl|tracy|dean)\b/i;

/** Before the roads meet, pieces of each character's established history reach the other through believable channels. */
export function echoesFor(state: StoryState, scene: Scene, job: GenerationJob): { factId: ID; to: ID }[] {
  if (scene.shared) return []; // once they've met, they tell each other directly
  const to = scene.perspective[0];
  const asked = job.contributionIds
    .map((id) => state.contributions.find((c) => c.id === id))
    .some((c) => c && !c.pass && ASKS_ABOUT_OTHER.test(c.text));
  const alreadyThisScene = (state.backstory ?? []).some((b) => b.echoedTo.includes(to) && b.sceneId !== null && state.generationJobs.some((j) => j.sceneId === scene.id && (j.echoIds ?? []).some((e) => e.factId === b.id && e.to === to)));
  if (!asked && (alreadyThisScene || scene.beat < 2)) return [];
  return (state.backstory ?? [])
    .filter((b) => b.characterId !== to && !b.echoedTo.includes(to))
    .slice(0, MAX_ECHOES_PER_BEAT)
    .map((b) => ({ factId: b.id, to }));
}

function echoChannel(state: StoryState, to: Character, about: Character): string {
  if (about.journey && !to.journey)
    return 'The Traveller\u2019s annex: a few typed pages the Council left with the elders about the traveller. The pages do not give his name.';
  if (to.journey) return `Talk on the road from someone who passed through ${state.locations.find((l) => l.id === to.journey!.targetLocationId)?.name ?? 'the valley'} and saw its camp, or a fragment on the radio. They never give her name.`;
  return 'Word passed along by travellers or the radio.';
}

/** A paragraph's identity for repeat detection: its first words, normalised. */
export function paragraphKey(t: string) {
  return t.toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

/** The character a traveller is heading toward (whoever is at, or came from, the journey's destination). */
export function counterpartOf(state: StoryState, c: Character): Character | null {
  if (!c.journey) return null;
  return (
    state.characters.find((o) => o.id !== c.id && o.locationId === c.journey!.targetLocationId) ??
    state.characters.find((o) => o.id !== c.id && o.origin === c.journey!.label) ??
    null
  );
}

/** Roads may only meet once both characters have lived a few chapters of their own. */
export function meetingGateOpen(state: StoryState, c: Character): boolean {
  const other = counterpartOf(state, c);
  if (!other) return true;
  return chapterCount(state, c.id) >= MIN_CHAPTERS_BEFORE_MEETING && chapterCount(state, other.id) >= MIN_CHAPTERS_BEFORE_MEETING;
}

export function narrationShare(state: StoryState, characterId: ID): number {
  const b = novelBalance(compileNovel(state.passages, state.scenes, characterId));
  const total = b.storyMasterWords + b.readerWords;
  return total ? b.storyMasterWords / total : 1;
}

export function targetWordsFor(state: StoryState, scene: Scene, contributions: Contribution[]): number {
  const beatWords = contributions.reduce((n, c) => n + (c.pass ? 0 : wordCount(c.text)), 0);
  let deficit = 0;
  for (const id of scene.perspective) {
    const b = novelBalance(compileNovel(state.passages, state.scenes, id));
    const readerAfter = b.readerWords + contributions.filter((c) => c.characterId === id && !c.pass).reduce((n, c) => n + wordCount(c.text), 0);
    deficit = Math.max(deficit, Math.ceil(readerAfter * (TARGET_NARRATION_SHARE / (1 - TARGET_NARRATION_SHARE))) - b.storyMasterWords);
  }
  return Math.max(MIN_NARRATION_WORDS, Math.min(MAX_NARRATION_WORDS, Math.max(beatWords * 3, deficit)));
}

export function buildMasterInput(state: StoryState, job: GenerationJob): StoryMasterInput {
  const scenario = getScenario(state.scenarioId);
  const scene = state.scenes.find((s) => s.id === job.sceneId)!;
  const persp = scene.perspective.map((id) => charOf(state, id));
  const contributions = job.contributionIds
    .map((id) => state.contributions.find((c) => c.id === id))
    .filter((c): c is Contribution => !!c);

  const recent = state.passages
    .filter((p) => p.kind !== 'chapter-opener' && scene.perspective.some((id) => p.perspective.includes(id)))
    .slice(-8)
    .map((p) => ({ kind: p.kind, author: p.authorCharacterId ? charOf(state, p.authorCharacterId).name : null, text: p.text }));

  const visibleFacts: Record<string, string[]> = {};
  const inventory: StoryMasterInput['inventory'] = {};
  const currentLocation: Record<string, string> = {};
  const journey: StoryMasterInput['journey'] = {};
  for (const c of persp) {
    visibleFacts[c.name] = (state.knowledge[c.id] ?? []).slice(-20).map((f) => `${f.kind}${f.done ? ' (done)' : ''}: ${f.text}`);
    inventory[c.name] = state.inventoryItems
      .filter((i) => i.ownerCharacterId === c.id && i.quantity > 0)
      .map((i) => ({ key: i.key, name: i.name, quantity: i.quantity, unit: i.unit, category: i.category }));
    const loc = state.locations.find((l) => l.id === c.locationId);
    currentLocation[c.name] = loc ? `${loc.name} (${loc.id})` : 'unknown';
    journey[c.name] = c.journey ? { label: c.journey.label, milesRemaining: c.journey.milesRemaining } : null;
  }
  const ids = new Set(scene.perspective);
  const knownLocations = state.locations
    .filter((l) => [...ids].some((id) => l.discoveredBy.includes(id) || l.rumouredBy.includes(id)))
    .map((l) => ({ id: l.id, name: l.name, kind: l.kind, visited: [...ids].some((id) => l.visitedBy.includes(id)) }));
  const knownPeople = state.npcs
    .filter((n) => [...ids].some((id) => n.knownBy.includes(id)))
    .map((n) => ({ name: n.name, description: n.description, inGroup: !!n.groupOf && ids.has(n.groupOf) }));

  return {
    storyTitle: state.title,
    scenario: { premise: scenario.premise, tone: scenario.tone, canonNotes: scenario.canonNotes },
    perspective: persp.map((c) => ({ id: c.id, name: c.name, origin: c.origin, blurb: c.blurb })),
    scene: { chapter: scene.chapter, title: scene.title, shared: scene.shared, beat: scene.beat },
    summary: scene.perspective.map((id) => state.summaries[id]).filter(Boolean).join('\n'),
    recentPassages: recent,
    playerInputs: contributions.map((c) => ({ characterId: c.characterId, characterName: charOf(state, c.characterId).name, text: c.pass ? null : c.text, pass: c.pass })),
    visibleFacts,
    inventory,
    knownLocations,
    currentLocation,
    journey,
    knownPeople,
    deliveries: (job.deliveryIds ? state.pendingDeliveries.filter((d) => job.deliveryIds!.includes(d.id)) : deliveriesFor(state, scene)).map((d) => ({ toCharacterId: d.toCharacterId, kind: d.kind, perceivable: d.perceivable })),
    otherCharacters: state.characters.filter((c) => !ids.has(c.id)).map((c) => ({ id: c.id, name: c.name, origin: c.origin })),
    isOpening: scene.beat === 0 && contributions.length === 0,
    autonomous: contributions.every((c) => c.pass),
    targetWords: targetWordsFor(state, scene, contributions),
    headings: Object.fromEntries(persp.map((c) => [c.name, c.heading])),
    arc: arcBrief(state, scene),
    secrets: getScenario(state.scenarioId).secrets,
    freeTimeDue: scene.beat >= 2 && !state.contributions.some((c) => c.sceneId === scene.id && c.moment === 'free-time'),
    usedParagraphs: [
      ...new Set(
        scene.perspective.flatMap((id) =>
          compileNovel(state.passages, state.scenes, id)
            .filter((p) => p.kind === 'narration')
            .flatMap((p) => p.text.split(/\n{2,}/).map(paragraphKey)),
        ),
      ),
    ],
    echoes: (job.echoIds ?? []).flatMap((e) => {
      const fact = (state.backstory ?? []).find((b) => b.id === e.factId);
      if (!fact) return [];
      const about = charOf(state, fact.characterId);
      return [{ toCharacterId: e.to, about: about.journey ? 'the traveller' : `the young woman who leads ${about.origin}`, fact: fact.text, channel: echoChannel(state, charOf(state, e.to), about) }];
    }),
    journeyGate: Object.fromEntries(persp.map((c) => [c.name, c.journey ? (meetingGateOpen(state, c) ? 'open' : 'hold') : null])),
  };
}

// ───────────────────────── Commit ─────────────────────────

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

const clampInt = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : dflt;
  return Math.max(lo, Math.min(hi, n));
};

/**
 * Validates the Story Master's proposal and applies it atomically to `state` (caller persists with a revision check).
 * Returns false if the job is no longer current (another writer won) — caller must discard the output.
 */
export function applyOutput(state: StoryState, jobId: ID, attempt: number, raw: StoryMasterOutput, now: number): boolean {
  const job = state.generationJobs.find((j) => j.id === jobId);
  if (!job || job.status !== 'running' || job.attempts !== attempt) return false;
  const scene = state.scenes.find((s) => s.id === job.sceneId);
  if (!scene || scene.status !== 'open' || scene.beat !== job.beat) return false;

  const persp = scene.perspective;
  // One narration per POV. Shared scenes are told separately through each character's eyes.
  const proseFor: Record<ID, string> = {};
  for (const id of persp) {
    const own = raw?.povProse && typeof raw.povProse === 'object' ? cleanText((raw.povProse as Record<string, unknown>)[id], 12_000) : '';
    proseFor[id] = own || cleanText(raw?.prose, 12_000);
    if (proseFor[id].length < 40) throw new GameError('bad_output', 'The Story Master returned an empty page.');
  }
  const ev = raw.events && typeof raw.events === 'object' ? raw.events : {};
  const ownerOf = (id: unknown) => (typeof id === 'string' && persp.includes(id) ? id : persp[0]);

  // 1. Player contributions become passages first, verbatim — the AI never rewrites what a player wrote.
  const contribs = job.contributionIds
    .map((id) => state.contributions.find((c) => c.id === id))
    .filter((c): c is Contribution => !!c);
  // A reader's own words belong to their own novel only. The Story Master may set casual input
  // ("I go outside to get some air") into the novel's voice; the original is kept beside it.
  const rendered = raw?.events && typeof raw.events === 'object' && raw.events.readerPassages && typeof raw.events.readerPassages === 'object' ? (raw.events.readerPassages as Record<string, unknown>) : {};
  for (const c of contribs) {
    c.status = 'resolved';
    if (c.pass) continue;
    const r = cleanText(rendered[c.characterId], 6000);
    const usable = r.length >= 8 && r.length <= Math.max(600, c.text.length * 3);
    const text = usable ? r : c.text;
    appendPassage(state, scene, { kind: 'contribution', authorCharacterId: c.characterId, text, perspective: [c.characterId], moment: c.moment, source: text !== c.text ? c.text : undefined }, now);
  }
  const hadReaderInput = contribs.some((c) => !c.pass);
  const hadUnfold = !hadReaderInput && contribs.length > 0 && !scene.shared;

  // 2. Narration — one passage per POV.
  for (const id of persp) {
    const narration = appendPassage(state, scene, { kind: 'narration', authorCharacterId: null, text: proseFor[id], perspective: [id] }, now);
    pushEvent(state, 'passage-committed', { passageId: narration.id }, [id], scene.id, now);
  }

  // 3. Time — bounded so parallel POVs never drift too far apart.
  const hours = clampInt(ev.hoursElapsed, 0, MAX_HOURS_PER_BEAT, 1);
  const others = state.characters.filter((c) => !persp.includes(c.id));
  const slowest = others.length ? Math.min(...others.map((c) => c.worldTime)) : Infinity;
  for (const id of persp) {
    const c = charOf(state, id);
    const allowed = Math.max(0, Math.min(hours, slowest + MAX_TIME_SKEW_HOURS - c.worldTime));
    c.worldTime += allowed;
  }

  // 4. Inventory ledger.
  for (const ch of (Array.isArray(ev.inventory) ? ev.inventory : []).slice(0, 10)) {
    if (!ch || typeof ch !== 'object') continue;
    const key = slug(String(ch.key || ch.name || ''));
    const name = cleanText(ch.name, 60);
    const delta = clampInt(ch.delta, -50, 50, 0);
    if (!key || !name || delta === 0) continue;
    const category: ItemCategory = CATEGORIES.includes(ch.category) ? ch.category : 'misc';
    const owner = ownerOf(ch.characterId);
    const reason = cleanText(ch.reason, 120) || 'Story event';
    let item = state.inventoryItems.find((i) => i.ownerCharacterId === owner && i.key === key);
    if (delta > 0) {
      if (!item) {
        item = { id: newId('itm'), ownerCharacterId: owner, key, name, category, quantity: 0, unit: cleanText(ch.unit, 20) };
        state.inventoryItems.push(item);
      }
      item.quantity += delta;
      if (ch.condition) item.condition = cleanText(ch.condition, 40);
      state.inventoryEvents.push({ id: newId('ive'), itemId: item.id, ownerCharacterId: owner, kind: 'acquire', delta, reason, sceneId: scene.id, at: now });
    } else {
      if (!item || item.quantity <= 0) continue; // can't lose what you don't have
      const take = Math.min(item.quantity, -delta);
      const to = typeof ch.toCharacterId === 'string' && ch.toCharacterId !== owner && persp.includes(ch.toCharacterId) ? ch.toCharacterId : null;
      item.quantity -= take;
      state.inventoryEvents.push({ id: newId('ive'), itemId: item.id, ownerCharacterId: owner, kind: to ? 'transfer-out' : reason.toLowerCase().includes('lost') ? 'lose' : 'consume', delta: -take, reason, sceneId: scene.id, at: now });
      if (to) {
        let dest = state.inventoryItems.find((i) => i.ownerCharacterId === to && i.key === key);
        if (!dest) {
          dest = { ...item, id: newId('itm'), ownerCharacterId: to, quantity: 0 };
          state.inventoryItems.push(dest);
        }
        dest.quantity += take;
        state.inventoryEvents.push({ id: newId('ive'), itemId: dest.id, ownerCharacterId: to, kind: 'transfer-in', delta: take, reason, sceneId: scene.id, at: now });
      }
    }
    pushEvent(state, 'inventory', { owner, key, delta }, [owner], scene.id, now);
  }
  // Remove emptied items (ledger keeps history) to avoid zero-quantity clutter and duplicates.
  state.inventoryItems = state.inventoryItems.filter((i) => i.quantity > 0);

  // 5. Knowledge (per character — never copied to characters outside this scene).
  for (const k of (Array.isArray(ev.knowledge) ? ev.knowledge : []).slice(0, 8)) {
    const text = cleanText(k?.text, 240);
    if (!text) continue;
    const kind = ['objective', 'clue', 'discovery', 'event', 'fact'].includes(k.kind) ? k.kind : 'event';
    const targets = typeof k.characterId === 'string' && persp.includes(k.characterId) ? [k.characterId] : persp;
    for (const id of targets) {
      const list = (state.knowledge[id] ??= []);
      if (list.some((f) => f.text === text)) continue;
      list.push({ id: newId('fct'), kind, text, sceneId: scene.id, at: now });
    }
    pushEvent(state, 'knowledge', { text }, targets, scene.id, now);
  }
  for (const r of (Array.isArray(ev.resolveObjectives) ? ev.resolveObjectives : []).slice(0, 4)) {
    const needle = cleanText(r, 200).toLowerCase();
    if (!needle) continue;
    for (const id of persp) for (const f of state.knowledge[id] ?? []) if (f.kind === 'objective' && f.text.toLowerCase().includes(needle)) f.done = true;
  }

  // 6. Locations.
  const anchor = state.locations.find((l) => l.id === charOf(state, persp[0]).locationId)!;
  for (const [i, d] of (Array.isArray(ev.discoverLocations) ? ev.discoverLocations : []).slice(0, 3).entries()) {
    const name = cleanText(d?.name, 60);
    if (!name) continue;
    let loc = state.locations.find((l) => (d.id && l.id === d.id) || l.name.toLowerCase() === name.toLowerCase());
    if (!loc) {
      const j = charOf(state, persp[0]).journey;
      const target = j ? state.locations.find((l) => l.id === j.targetLocationId) : null;
      const fx = target ? (target.x - anchor.x) * 0.15 : 8 - i * 6;
      const fy = target ? (target.y - anchor.y) * 0.15 : -6 + i * 5;
      loc = {
        id: `loc-${slug(name)}-${state.locations.length}`,
        name,
        description: cleanText(d.description, 200),
        x: clampInt(typeof d.x === 'number' ? d.x : anchor.x + fx + (i - 1) * 4, 3, 97, 50),
        y: clampInt(typeof d.y === 'number' ? d.y : anchor.y + fy + (i - 1) * 3, 3, 97, 50),
        kind: LOCATION_KINDS.includes(d.kind) ? d.kind : 'landmark',
        discoveredBy: [],
        rumouredBy: [],
        visitedBy: [],
      };
      state.locations.push(loc);
    }
    for (const id of persp) addUnique(d.rumourOnly ? loc.rumouredBy : loc.discoveredBy, id);
    pushEvent(state, 'location-discovered', { locationId: loc.id }, persp, scene.id, now);
  }

  // 7. Movement + journey.
  if (typeof ev.moveTo === 'string' && ev.moveTo) {
    const target = state.locations.find(
      (l) => (l.id === ev.moveTo || l.name.toLowerCase() === String(ev.moveTo).toLowerCase()) && persp.some((id) => l.discoveredBy.includes(id) || l.rumouredBy.includes(id)),
    );
    if (target) {
      for (const id of persp) {
        charOf(state, id).locationId = target.id;
        addUnique(target.discoveredBy, id);
        addUnique(target.visitedBy, id);
      }
      pushEvent(state, 'moved', { to: target.id }, persp, scene.id, now);
    }
  }
  const miles = clampInt(ev.milesTravelled, 0, MAX_MILES_PER_BEAT, 0);
  const arrivals: Character[] = [];
  for (const id of persp) {
    const c = charOf(state, id);
    if (!c.journey || miles <= 0) continue;
    const floor = meetingGateOpen(state, c) ? 0 : HOLD_MILES;
    c.journey.milesRemaining = Math.max(Math.min(floor, c.journey.milesRemaining), c.journey.milesRemaining - miles);
    if (c.journey.milesRemaining === 0) arrivals.push(c);
    // The person waiting at the far end starts to notice the traveller long before they meet.
    const other = counterpartOf(state, c);
    if (other && !persp.includes(other.id)) {
      const texts = [
        'Two nights running, the lookouts have seen a single campfire far down the south road \u2014 one traveller, maybe two, and coming this way.',
        'A scavenging party came back with news: a lone man on the old highway, a day or so out, walking toward the valley like someone who knows exactly where he is going.',
      ];
      APPROACH_SIGNS.forEach((threshold, i) => {
        if (c.journey!.milesRemaining <= threshold && c.journey!.signsSent <= i) {
          c.journey!.signsSent = i + 1;
          state.pendingDeliveries.push({
            id: newId('dlv'),
            fromCharacterId: c.id,
            toCharacterId: other.id,
            kind: i === 0 ? 'sign' : 'traveler',
            perceivable: texts[i],
            deliverAfterWorldTime: c.worldTime,
            delivered: false,
            createdAt: now,
          });
        }
      });
    }
  }

  // 8. People.
  for (const n of (Array.isArray(ev.npcs) ? ev.npcs : []).slice(0, 3)) {
    const name = cleanText(n?.name, 50);
    if (!name || state.characters.some((c) => c.name.toLowerCase() === name.toLowerCase())) continue;
    let npc = state.npcs.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!npc) {
      npc = { id: newId('npc'), name, description: cleanText(n.description, 200), hiddenMotive: cleanText(n.hiddenMotive, 200) || undefined, knownBy: [], groupOf: null };
      state.npcs.push(npc);
    }
    for (const id of persp) addUnique(npc.knownBy, id);
    if (n.joinsGroup) npc.groupOf = persp[0];
    pushEvent(state, 'npc-met', { npcId: npc.id }, persp, scene.id, now);
  }
  for (const r of (Array.isArray(ev.relationships) ? ev.relationships : []).slice(0, 4)) {
    const toName = cleanText(r?.toName, 50).toLowerCase();
    const label = cleanText(r?.label, 40);
    if (!toName || !label) continue;
    const npc = state.npcs.find((x) => x.name.toLowerCase() === toName && persp.some((id) => x.knownBy.includes(id)));
    const pc = state.characters.find((c) => c.name.toLowerCase() === toName && scene.shared && persp.includes(c.id));
    const toId = npc?.id ?? pc?.id;
    if (!toId) continue;
    for (const from of persp) {
      if (from === toId) continue;
      const existing = state.relationships.find((x) => x.fromCharacterId === from && x.toId === toId);
      if (existing) {
        existing.label = label;
        existing.note = cleanText(r.note, 200);
      } else state.relationships.push({ id: newId('rel'), fromCharacterId: from, toId, label, note: cleanText(r.note, 200) });
    }
    pushEvent(state, 'relationship', { toId, label }, persp, scene.id, now);
  }

  // 8b. History readers established for their own characters (never invented by the Story Master).
  state.backstory ??= [];
  for (const b of (Array.isArray(ev.backstory) ? ev.backstory : []).slice(0, 3)) {
    const text = cleanText(b?.text, 240);
    const owner = typeof b?.characterId === 'string' && persp.includes(b.characterId) ? b.characterId : null;
    const wrote = owner && contribs.some((c) => c.characterId === owner && !c.pass);
    if (!text || !owner || !wrote || state.backstory.some((x) => x.characterId === owner && x.text === text)) continue;
    state.backstory.push({ id: newId('bks'), characterId: owner, text, sceneId: scene.id, at: now, echoedTo: [] });
  }
  for (const e of job.echoIds ?? []) {
    const fact = state.backstory.find((b) => b.id === e.factId);
    if (!fact || fact.echoedTo.includes(e.to)) continue;
    fact.echoedTo.push(e.to);
    const about = charOf(state, fact.characterId);
    (state.knowledge[e.to] ??= []).push({ id: newId('fct'), kind: 'clue', text: `About ${about.journey ? 'the traveller' : 'the leader of ' + about.origin}: ${fact.text.replace(new RegExp(`\\b${about.name}\\b`, 'g'), about.journey ? 'the traveller' : 'she')}`.slice(0, 240), sceneId: scene.id, at: now });
  }

  // 9. Deliveries that were included in this beat are now delivered.
  const delivered = state.pendingDeliveries.filter((d) => !d.delivered && (job.deliveryIds ?? []).includes(d.id));
  for (const d of delivered) {
    d.delivered = true;
    (state.knowledge[d.toCharacterId] ??= []).push({ id: newId('fct'), kind: 'clue', text: d.perceivable.slice(0, 240), sceneId: scene.id, at: now });
    pushEvent(state, 'cross-event-delivered', { deliveryId: d.id }, [d.toCharacterId], scene.id, now);
  }

  // 10. New cross-POV events queued for others (never visible to them until delivered).
  const sender = charOf(state, persp[0]);
  for (const x of (Array.isArray(ev.crossEvents) ? ev.crossEvents : []).slice(0, 2)) {
    const to = state.characters.find((c) => c.id === x?.toCharacterId && !persp.includes(c.id));
    const perceivable = cleanText(x?.perceivable, 400);
    if (!to || !perceivable) continue;
    const kind = ['radio', 'traveler', 'discovery', 'sign'].includes(x.kind) ? x.kind : 'sign';
    state.pendingDeliveries.push({
      id: newId('dlv'),
      fromCharacterId: sender.id,
      toCharacterId: to.id,
      kind,
      perceivable,
      deliverAfterWorldTime: sender.worldTime + clampInt(x.delayHours, 0, 48, 0),
      delivered: false,
      createdAt: now,
    });
    pushEvent(state, 'cross-event-queued', { to: to.id, kind }, [sender.id], scene.id, now);
  }

  // 11. Summaries.
  if (typeof ev.summary === 'string' && ev.summary.trim()) for (const id of persp) state.summaries[id] = cleanText(ev.summary, 1200);

  // 12. Finish the job and decide what happens next.
  job.status = 'done';
  job.leaseUntil = 0;
  job.updatedAt = now;
  scene.beat += 1;
  scene.beatInputs = {};
  // The writing moment opened for the next reader turn (open writing, no options).
  const m = ev.moment && typeof ev.moment === 'object' ? ev.moment : null;
  scene.moment = {
    kind: m && MOMENT_KINDS.includes(m.kind) ? m.kind : 'task',
    framing: cleanText(m?.framing, 280),
  };

  // Story spine: count shared beats in the act; accept a milestone only when its gate is met.
  if (scene.shared && state.arc.act >= 2) state.arc.actBeats += 1;
  const proposed = typeof ev.milestone === 'string' ? ev.milestone : null;
  if (proposed && eligibleMilestones(state, scene).some((x) => x.id === proposed)) {
    state.arc.milestones[proposed] = { at: now, sceneId: scene.id };
    pushEvent(state, 'knowledge', { milestone: proposed }, persp, scene.id, now);
    const act = getScenario(state.scenarioId).acts.find((a) => a.act === state.arc.act);
    if (act && act.milestones.every((x) => state.arc.milestones[x.id]) && state.arc.act < 5) {
      state.arc.act = (state.arc.act + 1) as ArcState['act'];
      state.arc.actBeats = 0;
    }
  }
  if (hadReaderInput || hadUnfold) {
    scene.autoBeats = 0;
    scene.autoTarget = hadReaderInput ? AUTO_AFTER_DECISION : AUTO_AFTER_UNFOLD;
  } else if (scene.beat > 1) scene.autoBeats = (scene.autoBeats ?? 0) + 1;

  const convergingNow = delivered.find((d) => d.convergence);
  if (convergingNow) {
    // The receiver's beat has now absorbed the arrival; both POVs merge.
    beginConvergence(state, [convergingNow.fromCharacterId, convergingNow.toCharacterId], now);
    return true;
  }

  for (const c of arrivals) {
    if (!c.journey) continue;
    const target = state.locations.find((l) => l.id === c.journey!.targetLocationId);
    const waitingFor = state.characters.find((o) => o.id !== c.id && o.locationId === c.journey!.targetLocationId && !persp.includes(o.id));
    if (target) {
      c.locationId = target.id;
      addUnique(target.discoveredBy, c.id);
      addUnique(target.visitedBy, c.id);
    }
    const counterpart = waitingFor ?? state.characters.find((o) => o.id !== c.id && o.origin === c.journey!.label && !persp.includes(o.id));
    c.journey = undefined;
    if (counterpart && !scene.shared) {
      // Close the traveller's scene; the counterpart learns of the arrival on their next beat, then the scenes merge.
      state.pendingDeliveries.push({
        id: newId('dlv'),
        fromCharacterId: c.id,
        toCharacterId: counterpart.id,
        kind: 'traveler',
        perceivable: `A traveller has come up the road to ${target?.name ?? 'the bunker'}, alone and road-worn, asking for ${counterpart.name} by name.`,
        deliverAfterWorldTime: 0,
        delivered: false,
        convergence: true,
        createdAt: now,
      });
      scene.status = 'closed';
      scene.awaiting = [];
      pushEvent(state, 'scene-closed', { sceneId: scene.id, reason: 'arrived' }, persp, scene.id, now);
      return true;
    }
  }

  const endChapter = ev.endChapter && typeof ev.endChapter === 'object' ? ev.endChapter : null;
  if ((endChapter && scene.beat >= 3) || scene.beat >= BEATS_PER_CHAPTER) {
    scene.status = 'closed';
    scene.awaiting = [];
    pushEvent(state, 'scene-closed', { sceneId: scene.id }, persp, scene.id, now);
    const title = cleanText(endChapter?.nextTitle, 60) || nextChapterTitle(scene.chapter + 1);
    const next = openScene(state, persp, scene.chapter + 1, title, now, chapterArt(state, persp));
    queueJob(state, next, [], now);
    return true;
  }

  // The story moves on by itself: after every decision the Story Master carries it forward at least once,
  // and keeps going (up to MAX_AUTO_BEATS) while it has momentum or the 75/25 balance needs restoring.
  const needMore = persp.some((id) => narrationShare(state, id) < TARGET_NARRATION_SHARE);
  const continuing = scene.autoBeats < MAX_AUTO_BEATS && (scene.autoBeats < (scene.autoTarget ?? 0) || ev.nextDecision === 'continue' || needMore);
  if (continuing) {
    scene.awaiting = [];
    queueJob(state, scene, [], now);
  } else {
    scene.awaiting = [...persp];
  }
  return true;
}


function beginConvergence(state: StoryState, ids: ID[], now: number) {
  if (state.arc.act < 2) {
    state.arc.act = 2;
    state.arc.actBeats = 0;
    state.arc.milestones['roads-meet'] = { at: now, sceneId: null };
  }
  const chars = ids.map((id) => charOf(state, id));
  for (const id of ids) {
    const s = openSceneFor(state, id);
    if (s) {
      s.status = 'closed';
      s.awaiting = [];
      pushEvent(state, 'scene-closed', { sceneId: s.id, reason: 'convergence' }, s.perspective, s.id, now);
    }
  }
  const meetAt = chars[1].locationId; // the receiver's location — the traveller came to them
  for (const c of chars) c.locationId = meetAt;
  const t = Math.max(...chars.map((c) => c.worldTime));
  for (const c of chars) c.worldTime = t;
  const chapter = Math.max(...state.scenes.filter((s) => s.perspective.some((p) => ids.includes(p))).map((s) => s.chapter)) + 1;
  const scene = openScene(state, ids, chapter, 'Where the Roads Meet', now, 'convergence');
  pushEvent(state, 'convergence', { sceneId: scene.id, characters: ids }, ids, scene.id, now);
  queueJob(state, scene, [], now);
}

const TITLES = ['After the Silence', 'The Open Road', 'Voices in the Static', 'What the Rain Keeps', 'Embers and Iron', 'The Long Light', 'Salt and Signal', 'A Map of Small Mercies'];
export function nextChapterTitle(n: number) {
  return TITLES[(n - 1) % TITLES.length];
}
function chapterArt(state: StoryState, persp: ID[]) {
  if (persp.length > 1) return 'convergence';
  const c = charOf(state, persp[0]);
  return c.journey ? 'road' : 'settlement';
}
