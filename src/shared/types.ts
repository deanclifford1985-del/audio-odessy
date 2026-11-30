// Audio Odessy — domain model.
// The server owns a single authoritative StoryState aggregate per story.
// Every entity has a stable ID; collections mirror the planned relational
// tables (see supabase/migrations) so the aggregate can be normalised later.

export type ID = string;

export type StoryStatus = 'lobby' | 'active' | 'completed';

export interface Participant {
  id: ID;
  displayName: string;
  characterId: ID | null;
  /** sha256 of the guest session token. The raw token never leaves the client after issue. */
  sessionTokenHash: string;
  isHost: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

export interface Character {
  id: ID;
  name: string;
  /** e.g. "Bunker 499" */
  origin: string;
  blurb: string;
  locationId: ID;
  /** Hours since this character emerged. Each POV advances independently within a bound. */
  worldTime: number;
  /** Optional long-range goal location, e.g. Dean travelling toward Bunker 412. */
  journey?: { targetLocationId: ID; milesRemaining: number; label: string; startMiles: number; signsSent: number };
  /** The reader's standing direction. The Story Master follows it during autonomous passages. */
  heading: string;
  claimedBy: ID | null;
}

export interface Scene {
  id: ID;
  chapter: number;
  title: string;
  /** Characters whose POV this scene is told from. >1 means a shared scene. */
  perspective: ID[];
  shared: boolean;
  status: 'open' | 'closed';
  /** Characters whose input is needed before the next generation. */
  awaiting: ID[];
  /** Inputs gathered for the current beat (shared scenes need all of them or a pass). */
  beatInputs: Record<ID, ID | 'pass'>;
  beat: number;
  /** Consecutive Story Master–only passages since the last reader input. */
  autoBeats: number;
  /** How many autonomous passages the current chain must reach before asking a reader again. */
  autoTarget?: number;
  /** The writing moment the Story Master has opened for the reader(s) of this scene. */
  moment?: Moment | null;
  /** A scripted opening this scene starts from (e.g. a developer checkpoint). */
  openingKey?: string;
  createdAt: number;
}

export type MomentKind = 'free-time' | 'task' | 'turning-point';
export interface Moment {
  kind: MomentKind;
  /** One or two scene-setting lines: where we are, what the moment is. Never options. */
  framing: string;
}

export interface BackstoryFact {
  id: ID;
  characterId: ID;
  text: string;
  sceneId: ID | null;
  at: number;
  /** Characters this fact has already reached as an echo. */
  echoedTo: ID[];
}

/** Story spine: five acts, each gated by milestones the engine validates. */
export interface ArcState {
  act: 1 | 2 | 3 | 4 | 5;
  milestones: Record<string, { at: number; sceneId: ID | null }>;
  /** Shared-scene passages written in the current act (pacing for gates). */
  actBeats: number;
}

export interface Passage {
  id: ID;
  sceneId: ID;
  chapter: number;
  /** Global, strictly increasing chronological order across the whole novel. */
  order: number;
  perspective: ID[];
  sharedSceneId: ID | null;
  kind: 'narration' | 'contribution' | 'chapter-opener';
  authorCharacterId: ID | null;
  text: string;
  /** Which writing moment a reader's passage answered. */
  moment?: MomentKind;
  /** For a reader's passage: exactly what they typed, before the Story Master set it into the novel's voice. */
  source?: string;
  /** Optional chapter opener metadata */
  opener?: { title: string; subtitle: string; art: string };
  committedAt: number;
  revision: number;
}

export interface Contribution {
  id: ID;
  idempotencyKey: string;
  characterId: ID;
  participantId: ID;
  sceneId: ID;
  beat: number;
  text: string;
  pass: boolean;
  moment?: MomentKind;
  status: 'pending' | 'resolved';
  createdAt: number;
}

export type Visibility = 'all' | ID[];

export interface WorldEvent {
  id: ID;
  seq: number;
  type:
    | 'story-started'
    | 'scene-opened'
    | 'scene-closed'
    | 'passage-committed'
    | 'inventory'
    | 'knowledge'
    | 'location-discovered'
    | 'moved'
    | 'npc-met'
    | 'relationship'
    | 'cross-event-queued'
    | 'cross-event-delivered'
    | 'convergence'
    | 'story-completed';
  payload: Record<string, unknown>;
  visibleTo: Visibility;
  sceneId: ID | null;
  createdAt: number;
}

export type FactKind = 'objective' | 'clue' | 'discovery' | 'event' | 'fact';

export interface Fact {
  id: ID;
  kind: FactKind;
  text: string;
  sceneId: ID | null;
  at: number;
  /** Objective resolved? */
  done?: boolean;
}

export interface MapLocation {
  id: ID;
  name: string;
  description: string;
  /** Schematic coordinates, 0..100 on both axes. Fictional, not geographic. */
  x: number;
  y: number;
  kind: 'bunker' | 'ruin' | 'settlement' | 'landmark' | 'road' | 'wild';
  discoveredBy: ID[];
  /** Locations that are rumoured are drawn faintly until visited. */
  rumouredBy: ID[];
  visitedBy: ID[];
}

export type ItemCategory =
  | 'food'
  | 'water'
  | 'currency'
  | 'key'
  | 'equipment'
  | 'weapon'
  | 'ammunition'
  | 'medical'
  | 'misc';

export interface InventoryItem {
  id: ID;
  ownerCharacterId: ID;
  /** Stable key used for merging, e.g. "ration-pack". Unique per owner. */
  key: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  condition?: string;
}

export interface InventoryEvent {
  id: ID;
  itemId: ID;
  ownerCharacterId: ID;
  kind: 'acquire' | 'consume' | 'transfer-out' | 'transfer-in' | 'lose';
  delta: number;
  reason: string;
  sceneId: ID | null;
  at: number;
}

export interface Npc {
  id: ID;
  name: string;
  description: string;
  /** Server-only. Never sent to clients. */
  hiddenMotive?: string;
  knownBy: ID[];
  /** Which character's group they travel with, if any. */
  groupOf: ID | null;
}

export interface Relationship {
  id: ID;
  /** Character who holds this view */
  fromCharacterId: ID;
  /** NPC id or character id */
  toId: ID;
  label: string;
  note: string;
}

export interface ReadingProgress {
  participantId: ID;
  passageId: ID | null;
  paragraph: number;
  updatedAt: number;
}

export interface GenerationJob {
  id: ID;
  sceneId: ID;
  beat: number;
  contributionIds: ID[];
  status: 'queued' | 'running' | 'done' | 'failed';
  attempts: number;
  leaseUntil: number;
  /** Cross-POV deliveries frozen into this job's input when it was claimed. Only these are marked delivered on commit. */
  deliveryIds?: ID[];
  /** Backstory echoes frozen into this job's input. */
  echoIds?: { factId: ID; to: ID }[];
  error: string | null;
  createdAt: number;
  updatedAt: number;
}

/** An event authored in one POV that must surface in another — delivered only when that POV next advances. */
export interface PendingDelivery {
  id: ID;
  fromCharacterId: ID;
  toCharacterId: ID;
  kind: 'radio' | 'traveler' | 'discovery' | 'sign';
  /** What the receiving character can perceive. Never includes the sender's private knowledge. */
  perceivable: string;
  /** Deliver once the receiver's world time reaches this value. */
  deliverAfterWorldTime: number;
  delivered: boolean;
  /** When delivered, the two POVs merge into a shared scene. */
  convergence?: boolean;
  createdAt: number;
}

export interface StoryState {
  id: ID;
  schemaVersion: 1;
  scenarioId: string;
  title: string;
  status: StoryStatus;
  revision: number;
  createdAt: number;
  updatedAt: number;
  joinCode: string;
  joinCodeExpiresAt: number;
  seats: number;
  eventSeq: number;
  passageSeq: number;
  participants: Participant[];
  characters: Character[];
  scenes: Scene[];
  passages: Passage[];
  contributions: Contribution[];
  worldEvents: WorldEvent[];
  knowledge: Record<ID, Fact[]>;
  locations: MapLocation[];
  inventoryItems: InventoryItem[];
  inventoryEvents: InventoryEvent[];
  npcs: Npc[];
  relationships: Relationship[];
  readingProgress: Record<ID, ReadingProgress>;
  generationJobs: GenerationJob[];
  pendingDeliveries: PendingDelivery[];
  /** Rolling per-character summary used to keep prompts small. */
  summaries: Record<ID, string>;
  arc: ArcState;
  /** History a reader has established for their own character (e.g. answering "who were you, before?"). */
  backstory: BackstoryFact[];
  /** Completed-novel visibility must be agreed by every participant. Default private to participants. */
  visibilityVotes: Record<ID, 'participants'>;
  /** Developer checkpoint the story was started from, if any (never used for normal play). */
  checkpointId?: string;
}

// ───────────── Story Master contract ─────────────

export interface ProposedInventoryChange {
  key: string;
  name: string;
  category: ItemCategory;
  unit: string;
  delta: number;
  condition?: string;
  reason: string;
  /** Owner. Defaults to the scene's first POV character. Must be in the scene's perspective. */
  characterId?: string;
  /** Only for transfers between characters in the same shared scene. */
  toCharacterId?: string;
}

export interface StoryMasterOutput {
  /** Single-POV scenes: the passage. */
  prose: string;
  /** Shared scenes: one passage per POV character id, same events, each told from that character's eyes. */
  povProse?: Record<string, string>;
  events: {
    inventory?: ProposedInventoryChange[];
    knowledge?: { kind: FactKind; text: string; characterId?: string }[];
    resolveObjectives?: string[];
    discoverLocations?: {
      id?: string;
      name: string;
      description: string;
      kind: MapLocation['kind'];
      x?: number;
      y?: number;
      rumourOnly?: boolean;
    }[];
    moveTo?: string | null;
    milesTravelled?: number;
    npcs?: { name: string; description: string; joinsGroup?: boolean; hiddenMotive?: string }[];
    relationships?: { toName: string; label: string; note: string }[];
    hoursElapsed?: number;
    crossEvents?: {
      toCharacterId: string;
      kind: PendingDelivery['kind'];
      perceivable: string;
      delayHours?: number;
    }[];
    nextDecision?: 'player' | 'continue';
    /** When nextDecision is 'player': the writing moment to open (no options — open writing). */
    moment?: { kind: MomentKind; framing: string } | null;
    /** Each reader's input re-set as novel prose (third person, past tense), keyed by character id.
     *  Keeps every action, line and intention; adds no decisions, feelings or outcomes. */
    readerPassages?: Record<string, string>;
    /** History the reader just established for their own character (only what they wrote). */
    backstory?: { characterId?: string; text: string }[];
    /** A story-spine milestone this passage achieves (validated against the current act). */
    milestone?: string | null;
    /** Updated rolling summary of the story so far from this scene's POV (≤150 words). */
    summary?: string;
    endChapter?: { nextTitle: string } | null;
  };
}

export interface StoryMasterInput {
  storyTitle: string;
  scenario: {
    id: string;
    premise: string;
    tone: string;
    canonNotes: string[];
    /** Scenario-specific hard rules (e.g. never write a protagonist's speech or choices). */
    rules?: string[];
    /** Canon with its provenance: recovered from the original play, authored for this adaptation, or unknown. */
    lore?: { text: string; provenance: 'recovered' | 'authored' | 'unknown' }[];
  };
  perspective: { id: string; name: string; origin: string; blurb: string }[];
  scene: { chapter: number; title: string; shared: boolean; beat: number; openingKey?: string };
  summary: string;
  recentPassages: { kind: Passage['kind']; author: string | null; text: string }[];
  playerInputs: { characterId: string; characterName: string; text: string | null; pass: boolean }[];
  visibleFacts: Record<string, string[]>;
  inventory: Record<string, { key: string; name: string; quantity: number; unit: string; category: string }[]>;
  knownLocations: { id: string; name: string; kind: string; visited: boolean }[];
  currentLocation: Record<string, string>;
  journey: Record<string, { label: string; milesRemaining: number } | null>;
  knownPeople: { name: string; description: string; inGroup: boolean }[];
  deliveries: { toCharacterId: string; kind: string; perceivable: string }[];
  otherCharacters: { id: string; name: string; origin: string }[];
  isOpening: boolean;
  /** No reader input this beat: the Story Master advances the story on its own. */
  autonomous: boolean;
  /** Minimum words of narration per POV for this beat (keeps the 75/25 balance). */
  targetWords: number;
  headings: Record<string, string>;
  /** 'hold' → the travellers may not arrive yet: introduce a complication, detour or delay instead. */
  journeyGate: Record<string, 'open' | 'hold' | null>;
  arc: { act: number; title: string; guidance: string; allowedMilestones: { id: string; description: string }[]; achieved: string[]; mustNot: string[] };
  /** Story Master–only canon. Never sent to any reader. */
  secrets: string[];
  /** Set when a Free Time moment is due this chapter. */
  freeTimeDue: boolean;
  /** Opening words of every paragraph already in these POVs' novels, so nothing is ever repeated. Not sent to the AI. */
  usedParagraphs?: string[];
  /** Fragments of another character's established history this POV can learn now, and through what channel. */
  echoes: { toCharacterId: string; about: string; fact: string; channel: string }[];
}

// ───────────── Client view (redacted per participant) ─────────────

export interface ClientStoryView {
  id: ID;
  scenarioId: string;
  title: string;
  status: StoryStatus;
  revision: number;
  updatedAt: number;
  joinCode: string | null; // only visible to host while in lobby
  seats: number;
  me: { participantId: ID; displayName: string; characterId: ID | null; isHost: boolean };
  participants: { id: ID; displayName: string; characterName: string | null; online: boolean; isHost: boolean }[];
  characters: { id: ID; name: string; origin: string; blurb: string; claimed: boolean; claimedByMe: boolean; art?: string }[];
  passages: Passage[];
  scene: {
    id: ID;
    title: string;
    chapter: number;
    shared: boolean;
    awaitingMe: boolean;
    awaitingOthers: string[];
    submittedThisBeat: boolean;
    moment: Moment | null;
  } | null;
  job: { id: ID; status: GenerationJob['status']; error: string | null; leaseUntil: number } | null;
  inventory: InventoryItem[];
  knowledge: Fact[];
  locations: (Omit<MapLocation, 'discoveredBy' | 'rumouredBy' | 'visitedBy'> & {
    visited: boolean;
    rumoured: boolean;
    current: boolean;
  })[];
  journey: Character['journey'] | null;
  people: { id: ID; name: string; description: string; inGroup: boolean; relationship: string | null }[];
  readingProgress: ReadingProgress | null;
  chapterCount: number;
  authors: string[];
  /** Whose novel this view shows (own during play; selectable once completed). */
  novel: { characterId: ID; name: string; origin: string } | null;
  novels: { characterId: ID; name: string; origin: string }[];
  heading: string;
  act: { number: number; title: string };
  balance: { storyMasterWords: number; readerWords: number; storyMasterPassages: number; readerPassages: number };
}

export interface StorySummary {
  id: ID;
  /** Older saves may not carry it; treat a missing value as After the Silence. */
  scenarioId?: string;
  title: string;
  status: StoryStatus;
  authors: string[];
  chapterCount: number;
  updatedAt: number;
  myCharacter: string | null;
  myCharacterId: ID | null;
  novels: { characterId: ID; name: string; origin: string; chapters: number }[];
}
