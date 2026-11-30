import { newId, newJoinCode } from '../shared/ids';
import { SCENARIOS, type Checkpoint } from '../shared/scenario';
import { compileNovel } from './compile';
import type {
  Character,
  ClientStoryView,
  Fact,
  GenerationJob,
  ID,
  Passage,
  Scene,
  StoryState,
  StorySummary,
  Visibility,
  WorldEvent,
} from '../shared/types';

export const MAX_SEATS = 4;
export const MIN_SEATS = 1; // 1 is allowed for solo testing; UI offers 2–4.
export const JOIN_CODE_TTL_MS = 7 * 24 * 3600 * 1000;
export const ONLINE_WINDOW_MS = 45_000;
export const JOB_LEASE_MS = 120_000;

export class GameError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

export function clone<T>(v: T): T {
  return structuredClone(v);
}

export function getScenario(id: string) {
  const s = SCENARIOS[id];
  if (!s) throw new GameError('unknown_scenario', 'That story does not exist.');
  return s;
}

export function pushEvent(
  state: StoryState,
  type: WorldEvent['type'],
  payload: Record<string, unknown>,
  visibleTo: Visibility,
  sceneId: ID | null,
  now: number,
) {
  state.eventSeq += 1;
  state.worldEvents.push({ id: newId('evt'), seq: state.eventSeq, type, payload, visibleTo, sceneId, createdAt: now });
}

export function createStory(opts: {
  title: string;
  scenarioId: string;
  seats: number;
  hostName: string;
  tokenHash: string;
  now: number;
  /** Developer-only start point; callers must check that checkpoints are allowed. */
  checkpointId?: string;
}): { state: StoryState; participantId: ID } {
  const scenario = getScenario(opts.scenarioId);
  if (opts.checkpointId && !scenario.checkpoints?.some((c) => c.id === opts.checkpointId)) throw new GameError('unknown_checkpoint', 'That checkpoint does not exist.');
  const seats = Math.max(MIN_SEATS, Math.min(MAX_SEATS, Math.floor(opts.seats) || 2, scenario.characters.length));
  const title = cleanText(opts.title, 80) || scenario.title;
  const hostName = cleanName(opts.hostName);
  const participantId = newId('par');
  const now = opts.now;

  const characters: Character[] = scenario.characters.slice(0, seats).map((t) => ({
    id: t.id,
    name: t.name,
    origin: t.origin,
    blurb: t.blurb,
    locationId: t.startLocationId,
    worldTime: 0,
    journey: t.journey ? { ...t.journey, startMiles: t.journey.milesRemaining, signsSent: 0 } : undefined,
    heading: t.heading,
    claimedBy: null,
  }));

  const state: StoryState = {
    id: newId('sto'),
    schemaVersion: 1,
    scenarioId: scenario.id,
    title,
    status: 'lobby',
    revision: 0,
    createdAt: now,
    updatedAt: now,
    joinCode: newJoinCode(),
    joinCodeExpiresAt: now + JOIN_CODE_TTL_MS,
    seats,
    eventSeq: 0,
    passageSeq: 0,
    participants: [
      { id: participantId, displayName: hostName, characterId: null, sessionTokenHash: opts.tokenHash, isHost: true, joinedAt: now, lastSeenAt: now },
    ],
    characters,
    scenes: [],
    passages: [],
    contributions: [],
    worldEvents: [],
    knowledge: {},
    locations: scenario.locations.map((l) => ({ ...l, discoveredBy: [], rumouredBy: [], visitedBy: [] })),
    inventoryItems: [],
    inventoryEvents: [],
    npcs: (scenario.npcs ?? []).map((n) => ({ id: newId('npc'), name: n.name, description: n.description, hiddenMotive: n.hiddenMotive, knownBy: [], groupOf: null })),
    relationships: [],
    readingProgress: {},
    generationJobs: [],
    pendingDeliveries: [],
    summaries: {},
    arc: { act: 1, milestones: {}, actBeats: 0 },
    backstory: [],
    visibilityVotes: {},
    ...(opts.checkpointId ? { checkpointId: opts.checkpointId } : {}),
  };
  return { state, participantId };
}

export function cleanName(name: string): string {
  const n = cleanText(name, 40);
  if (!n) throw new GameError('bad_name', 'Please choose a name.');
  return n;
}

export function cleanText(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  // Strip control chars except newline/tab, collapse excessive blank lines.
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export function findParticipant(state: StoryState, participantId: ID) {
  const p = state.participants.find((x) => x.id === participantId);
  if (!p) throw new GameError('not_member', 'You are not part of this story.', 403);
  return p;
}

export function joinStory(state: StoryState, opts: { name: string; tokenHash: string; now: number }): ID {
  if (state.status !== 'lobby') throw new GameError('already_started', 'This story has already begun.', 409);
  if (opts.now > state.joinCodeExpiresAt) throw new GameError('code_expired', 'That access code has expired.', 410);
  if (state.participants.length >= state.seats) throw new GameError('full', 'Every seat at this book is taken.', 409);
  const id = newId('par');
  state.participants.push({
    id,
    displayName: cleanName(opts.name),
    characterId: null,
    sessionTokenHash: opts.tokenHash,
    isHost: false,
    joinedAt: opts.now,
    lastSeenAt: opts.now,
  });
  return id;
}

export function claimCharacter(state: StoryState, participantId: ID, characterId: ID) {
  if (state.status !== 'lobby') throw new GameError('already_started', 'Characters are fixed once the story begins.', 409);
  const p = findParticipant(state, participantId);
  const c = state.characters.find((x) => x.id === characterId);
  if (!c) throw new GameError('no_character', 'That character is not in this story.');
  if (c.claimedBy && c.claimedBy !== participantId) throw new GameError('taken', `${c.name} has already been chosen.`, 409);
  for (const other of state.characters) if (other.claimedBy === participantId) other.claimedBy = null;
  c.claimedBy = participantId;
  p.characterId = c.id;
}

export function startStory(state: StoryState, participantId: ID, now: number) {
  const p = findParticipant(state, participantId);
  if (!p.isHost) throw new GameError('not_host', 'Only the host can open the book.', 403);
  if (state.status !== 'lobby') throw new GameError('already_started', 'This story has already begun.', 409);
  const unready = state.participants.filter((x) => !x.characterId);
  if (unready.length) throw new GameError('not_ready', `Waiting for ${unready.map((x) => x.displayName).join(', ')} to choose a character.`, 409);
  const scenario = getScenario(state.scenarioId);

  // Unclaimed seats leave the story; the book is sized to who actually showed up.
  state.characters = state.characters.filter((c) => c.claimedBy);
  state.seats = state.characters.length;
  state.status = 'active';
  state.joinCode = '';

  for (const c of state.characters) {
    const t = scenario.characters.find((x) => x.id === c.id)!;
    const owner = state.participants.find((x) => x.id === c.claimedBy)!;
    if (t.nameFromPlayer) c.name = owner.displayName;
    const start = state.locations.find((l) => l.id === c.locationId)!;
    addUnique(start.discoveredBy, c.id);
    addUnique(start.visitedBy, c.id);
    const init = scenario.initialKnowledge[c.id];
    for (const lid of init?.rumoured ?? []) {
      const l = state.locations.find((x) => x.id === lid);
      if (l) addUnique(l.rumouredBy, c.id);
    }
    state.knowledge[c.id] = [
      ...t.objectives.map<Fact>((text) => ({ id: newId('fct'), kind: 'objective', text, sceneId: null, at: now })),
      ...(init?.facts ?? []).map<Fact>((text) => ({ id: newId('fct'), kind: 'fact', text, sceneId: null, at: now })),
    ];
    for (const it of t.inventory) {
      const itemId = newId('itm');
      state.inventoryItems.push({ id: itemId, ownerCharacterId: c.id, ...it });
      state.inventoryEvents.push({ id: newId('ive'), itemId, ownerCharacterId: c.id, kind: 'acquire', delta: it.quantity, reason: scenario.startingKitReason, sceneId: null, at: now });
    }
    for (const n of scenario.npcs ?? []) {
      const npc = state.npcs.find((x) => x.name === n.name);
      if (npc && n.knownBy.includes(c.id)) addUnique(npc.knownBy, c.id);
    }
    for (const lid of init?.locationIds ?? []) {
      const l = state.locations.find((x) => x.id === lid);
      if (l) addUnique(l.discoveredBy, c.id);
    }
    state.summaries[c.id] = '';
  }

  const checkpoint = state.checkpointId ? scenario.checkpoints?.find((x) => x.id === state.checkpointId) : undefined;
  if (checkpoint && state.characters.length > 1) startAtCheckpoint(state, checkpoint, now);
  else
    for (const c of state.characters) {
      const t = scenario.characters.find((x) => x.id === c.id)!;
      const scene = openScene(state, [c.id], 1, t.openingTitle ?? scenario.chapterTitles[0] ?? scenario.title, now, t.openerArt);
      queueJob(state, scene, [], now);
    }
  pushEvent(state, 'story-started', { characters: state.characters.map((c) => c.id), checkpoint: state.checkpointId ?? null }, 'all', null, now);
}

/** Developer checkpoint: skip the separate openings and begin together at a recovered moment. Old saves are untouched. */
function startAtCheckpoint(state: StoryState, cp: Checkpoint, now: number) {
  const ids = state.characters.map((c) => c.id);
  state.arc = { act: cp.act, milestones: Object.fromEntries(cp.milestones.map((m) => [m, { at: now, sceneId: null }])), actBeats: cp.actBeats };
  for (const c of state.characters) {
    c.locationId = cp.locationId;
    c.journey = undefined;
    for (const lid of cp.discovered) {
      const l = state.locations.find((x) => x.id === lid);
      if (l) {
        addUnique(l.discoveredBy, c.id);
        addUnique(l.visitedBy, c.id);
      }
    }
    for (const text of cp.facts[c.id] ?? []) (state.knowledge[c.id] ??= []).push({ id: newId('fct'), kind: 'event', text, sceneId: null, at: now });
    state.summaries[c.id] = cp.summaries[c.id] ?? '';
  }
  for (const n of state.npcs) if (cp.npcsKnown.includes(n.name)) for (const id of ids) addUnique(n.knownBy, id);
  const scene = openScene(state, ids, 1, cp.chapterTitle, now, cp.art);
  scene.openingKey = cp.openingKey;
  queueJob(state, scene, [], now);
}

export function addUnique<T>(arr: T[], v: T) {
  if (!arr.includes(v)) arr.push(v);
}

export function openScene(state: StoryState, perspective: ID[], chapter: number, title: string, now: number, art: string): Scene {
  const scene: Scene = {
    id: newId('scn'),
    chapter,
    title,
    perspective: [...perspective],
    shared: perspective.length > 1,
    status: 'open',
    awaiting: [],
    beatInputs: {},
    beat: 0,
    autoBeats: 0,
    createdAt: now,
  };
  state.scenes.push(scene);
  const names = perspective.map((id) => state.characters.find((c) => c.id === id)!).map((c) => `${c.name} — ${c.origin}`);
  appendPassage(state, scene, {
    kind: 'chapter-opener',
    authorCharacterId: null,
    text: '',
    opener: { title, subtitle: names.join(' & '), art },
  }, now);
  pushEvent(state, 'scene-opened', { sceneId: scene.id, chapter, perspective }, perspective, scene.id, now);
  return scene;
}

export function appendPassage(
  state: StoryState,
  scene: Scene,
  p: Pick<Passage, 'kind' | 'authorCharacterId' | 'text'> & { opener?: Passage['opener']; perspective?: ID[]; moment?: Passage['moment']; source?: string },
  now: number,
): Passage {
  state.passageSeq += 1;
  const passage: Passage = {
    id: newId('psg'),
    sceneId: scene.id,
    chapter: scene.chapter,
    order: state.passageSeq,
    perspective: [...(p.perspective ?? scene.perspective)],
    sharedSceneId: scene.shared ? scene.id : null,
    kind: p.kind,
    authorCharacterId: p.authorCharacterId,
    text: p.text,
    opener: p.opener,
    ...(p.moment ? { moment: p.moment } : {}),
    ...(p.source ? { source: p.source } : {}),
    committedAt: now,
    revision: state.revision + 1,
  };
  state.passages.push(passage);
  return passage;
}

export function queueJob(state: StoryState, scene: Scene, contributionIds: ID[], now: number): GenerationJob {
  const job: GenerationJob = {
    id: newId('job'),
    sceneId: scene.id,
    beat: scene.beat,
    contributionIds,
    status: 'queued',
    attempts: 0,
    leaseUntil: 0,
    error: null,
    createdAt: now,
    updatedAt: now,
  };
  state.generationJobs.push(job);
  return job;
}

export function openSceneFor(state: StoryState, characterId: ID): Scene | null {
  // A character is in exactly one open scene at a time (the most recent containing them).
  for (let i = state.scenes.length - 1; i >= 0; i--) {
    const s = state.scenes[i];
    if (s.status === 'open' && s.perspective.includes(characterId)) return s;
  }
  return null;
}

export function activeJobFor(state: StoryState, sceneId: ID): GenerationJob | null {
  for (let i = state.generationJobs.length - 1; i >= 0; i--) {
    const j = state.generationJobs[i];
    if (j.sceneId === sceneId && j.status !== 'done') return j;
  }
  return null;
}

/** Characters this character has met in a shared scene; they may see each other's shared knowledge. */
export function canSee(visibleTo: Visibility, characterId: ID | null): boolean {
  if (visibleTo === 'all') return true;
  return !!characterId && visibleTo.includes(characterId);
}

// ───────────────────────── Views ─────────────────────────

export function wordCount(t: string) {
  const m = t.match(/[A-Za-z0-9\u00C0-\u024F'\u2019-]+/g);
  return m ? m.length : 0;
}

export function novelBalance(passages: Passage[]) {
  let storyMasterWords = 0;
  let readerWords = 0;
  let storyMasterPassages = 0;
  let readerPassages = 0;
  for (const p of passages) {
    if (p.kind === 'narration') (storyMasterWords += wordCount(p.text)), storyMasterPassages++;
    else if (p.kind === 'contribution') (readerWords += wordCount(p.text)), readerPassages++;
  }
  return { storyMasterWords, readerWords, storyMasterPassages, readerPassages };
}

export function buildView(state: StoryState, participantId: ID, now: number, opts: { novel?: string } = {}): ClientStoryView {
  const me = findParticipant(state, participantId);
  const cid = me.characterId;
  const novels = state.status === 'lobby' ? [] : state.characters.map((c) => ({ characterId: c.id, name: c.name, origin: c.origin }));
  // During play a reader sees only their own novel. Once the book is closed every participant may read every novel.
  const novelId = state.status === 'completed' && opts.novel && novels.some((n) => n.characterId === opts.novel) ? opts.novel : cid;
  const novel = novels.find((n) => n.characterId === novelId) ?? null;
  const character = cid ? state.characters.find((c) => c.id === cid) ?? null : null;
  const scene = cid ? openSceneFor(state, cid) : null;
  const job = scene ? activeJobFor(state, scene.id) : null;

  // Completed novels are readable in full by every participant; during play each reader sees only their POV.
  const passages = novelId ? compileNovel(state.passages, state.scenes, novelId) : [];

  const awaitingOthers = scene
    ? scene.awaiting
        .filter((id) => id !== cid && !(id in scene.beatInputs))
        .map((id) => state.characters.find((c) => c.id === id)?.name ?? '')
    : [];

  return {
    id: state.id,
    title: state.title,
    status: state.status,
    revision: state.revision,
    updatedAt: state.updatedAt,
    joinCode: me.isHost && state.status === 'lobby' ? state.joinCode : null,
    seats: state.seats,
    scenarioId: state.scenarioId,
    me: { participantId: me.id, displayName: me.displayName, characterId: cid, isHost: me.isHost },
    participants: state.participants.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      characterName: p.characterId ? state.characters.find((c) => c.id === p.characterId)?.name ?? null : null,
      online: now - p.lastSeenAt < ONLINE_WINDOW_MS,
      isHost: p.isHost,
    })),
    characters: state.characters.map((c) => ({
      id: c.id,
      name: c.name,
      origin: c.origin,
      blurb: c.blurb,
      claimed: !!c.claimedBy,
      claimedByMe: c.claimedBy === me.id,
      art: getScenario(state.scenarioId).characters.find((t) => t.id === c.id)?.openerArt,
    })),
    passages,
    scene:
      scene && state.status === 'active'
        ? {
            id: scene.id,
            title: scene.title,
            chapter: scene.chapter,
            shared: scene.shared,
            awaitingMe: !!cid && scene.awaiting.includes(cid) && !(cid in scene.beatInputs) && !job,
            awaitingOthers,
            submittedThisBeat: !!cid && cid in scene.beatInputs,
            moment: scene.moment ?? null,
          }
        : null,
    job: job ? { id: job.id, status: job.status, error: job.error, leaseUntil: job.leaseUntil } : null,
    inventory: cid ? state.inventoryItems.filter((i) => i.ownerCharacterId === cid && i.quantity > 0) : [],
    knowledge: cid ? [...(state.knowledge[cid] ?? [])] : [],
    locations: cid
      ? state.locations
          .filter((l) => l.discoveredBy.includes(cid) || l.rumouredBy.includes(cid))
          .map(({ discoveredBy, rumouredBy, visitedBy, ...l }) => ({
            ...l,
            visited: visitedBy.includes(cid),
            rumoured: !discoveredBy.includes(cid),
            current: character?.locationId === l.id,
          }))
      : [],
    journey: character?.journey ?? null,
    people: cid
      ? state.npcs
          .filter((n) => n.knownBy.includes(cid))
          .map((n) => ({
            id: n.id,
            name: n.name,
            description: n.description, // hiddenMotive deliberately omitted
            inGroup: n.groupOf === cid,
            relationship: state.relationships.find((r) => r.fromCharacterId === cid && r.toId === n.id)?.label ?? null,
          }))
          .concat(
            // Other player characters appear only once met in a shared scene.
            state.characters
              .filter((c) => c.id !== cid && state.scenes.some((s) => s.shared && s.perspective.includes(cid) && s.perspective.includes(c.id)))
              .map((c) => ({
                id: c.id,
                name: c.name,
                description: `${c.origin}. ${c.blurb}`,
                inGroup: true,
                relationship: state.relationships.find((r) => r.fromCharacterId === cid && r.toId === c.id)?.label ?? null,
              })),
          )
      : [],
    readingProgress: state.readingProgress[participantId] ?? null,
    chapterCount: novelId ? chapterCount(state, novelId) : 0,
    authors: state.participants.map((p) => p.displayName),
    novel,
    novels,
    heading: character?.heading ?? '',
    act: { number: state.arc?.act ?? 1, title: getScenario(state.scenarioId).acts.find((a) => a.act === (state.arc?.act ?? 1))?.title ?? '' },
    balance: novelBalance(passages),
  };
}

export function setHeading(state: StoryState, participantId: ID, text: string) {
  const p = findParticipant(state, participantId);
  if (state.status !== 'active') throw new GameError('not_active', 'This story is not in progress.', 409);
  const c = state.characters.find((x) => x.id === p.characterId);
  if (!c) throw new GameError('no_character', 'Choose a character first.', 409);
  const h = cleanText(text, 300);
  if (!h) throw new GameError('empty', 'Give your character a direction to follow.');
  c.heading = h;
}

export function chapterCount(state: StoryState, cid: ID): number {
  return state.passages.filter((p) => p.kind === 'chapter-opener' && p.perspective.includes(cid)).length;
}

export function buildSummary(state: StoryState, participantId: ID): StorySummary {
  const me = findParticipant(state, participantId);
  return {
    id: state.id,
    scenarioId: state.scenarioId,
    title: state.title,
    status: state.status,
    authors: state.participants.map((p) => p.displayName),
    chapterCount: me.characterId ? chapterCount(state, me.characterId) : 0,
    updatedAt: state.updatedAt,
    myCharacter: me.characterId ? state.characters.find((c) => c.id === me.characterId)?.name ?? null : null,
    myCharacterId: me.characterId,
    novels: state.status === 'lobby' ? [] : state.characters.map((c) => ({ characterId: c.id, name: c.name, origin: c.origin, chapters: chapterCount(state, c.id) })),
  };
}

export function touchPresence(state: StoryState, participantId: ID, now: number) {
  const p = findParticipant(state, participantId);
  p.lastSeenAt = now;
}

export function saveProgress(state: StoryState, participantId: ID, passageId: ID | null, paragraph: number, now: number) {
  findParticipant(state, participantId);
  if (passageId && !state.passages.some((p) => p.id === passageId)) throw new GameError('bad_passage', 'Unknown passage.');
  state.readingProgress[participantId] = {
    participantId,
    passageId,
    paragraph: Math.max(0, Math.min(10_000, Math.floor(paragraph) || 0)),
    updatedAt: now,
  };
}

export function completeStory(state: StoryState, participantId: ID, now: number) {
  const p = findParticipant(state, participantId);
  if (!p.isHost) throw new GameError('not_host', 'Only the host can close the book.', 403);
  if (state.status !== 'active') throw new GameError('not_active', 'This story is not in progress.', 409);
  if (state.generationJobs.some((j) => j.status === 'running' && j.leaseUntil > now))
    throw new GameError('busy', 'A page is still being written. Try again in a moment.', 409);
  state.status = 'completed';
  for (const s of state.scenes) s.status = 'closed';
  for (const j of state.generationJobs) if (j.status !== 'done') j.status = 'failed';
  pushEvent(state, 'story-completed', {}, 'all', null, now);
}
