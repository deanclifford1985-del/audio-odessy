import type { ItemCategory, MapLocation } from './types';

export interface CharacterTemplate {
  id: string;
  name: string;
  origin: string;
  blurb: string;
  startLocationId: string;
  journey?: { targetLocationId: string; milesRemaining: number; label: string };
  heading: string;
  objectives: string[];
  inventory: { key: string; name: string; category: ItemCategory; quantity: number; unit: string; condition?: string }[];
  openerArt: string;
  /** Title of this character's first chapter. */
  openingTitle?: string;
  /** If true, the participant's display name becomes the character name. */
  nameFromPlayer?: boolean;
}

export type Provenance = 'recovered' | 'authored' | 'unknown';

/** A developer-only start point (e.g. just before a scene recovered from the original play). */
export interface Checkpoint {
  id: string;
  label: string;
  act: 1 | 2 | 3 | 4 | 5;
  milestones: string[];
  actBeats: number;
  locationId: string;
  chapterTitle: string;
  art: string;
  /** Scripted opening the Story Master starts from. */
  openingKey: string;
  discovered: string[];
  npcsKnown: string[];
  facts: Record<string, string[]>;
  summaries: Record<string, string>;
}

export interface ActDef {
  act: 1 | 2 | 3 | 4 | 5;
  title: string;
  guidance: string;
  /** Milestones that close this act. Act I closes when the roads meet (engine-driven). */
  milestones: { id: string; description: string; minActBeats: number; requires?: string[] }[];
  mustNot: string[];
}

export interface Scenario {
  id: string;
  title: string;
  tagline: string;
  premise: string;
  tone: string;
  canonNotes: string[];
  characters: CharacterTemplate[];
  locations: Omit<MapLocation, 'discoveredBy' | 'rumouredBy' | 'visitedBy'>[];
  /** Which character starts knowing which location (beyond their own start). */
  initialKnowledge: Record<string, { locationIds: string[]; rumoured: string[]; facts?: string[] }>;
  coverArt: string;
  acts: ActDef[];
  /** Story Master–only canon. Lives on the server; never sent to a reader. */
  secrets: string[];
  /** Scenario-specific hard rules for the Story Master. */
  rules?: string[];
  /** Canon tagged with where it came from. */
  lore?: { text: string; provenance: Provenance }[];
  /** NPCs that exist from the start (who already knows them is set per character id). */
  npcs?: { name: string; description: string; hiddenMotive?: string; knownBy: string[]; provenance: Provenance }[];
  /** Chapter titles after the first, in order. */
  chapterTitles: string[];
  /** Chapter-opener art: for a traveller's chapters, a resident's, and shared chapters (cycled by chapter number). */
  art: { traveller: string[]; resident: string[]; shared: string[] };
  /** How the roads meet: the chapter, its art, and what the waiting character is told (placeholders {place}, {counterpart}). */
  convergence: { title: string; art: string; notice: string };
  /** Reason recorded for the starting kit. */
  startingKitReason: string;
  /** What the waiting character hears as the traveller nears (one line per APPROACH_SIGNS threshold). */
  approachSigns: string[];
  /** How backstory echoes travel before the characters meet. */
  echo: { triggers: RegExp; toResident: string; toTraveller: string; other: string; aboutTraveller: string; aboutResident: string };
  checkpoints?: Checkpoint[];
}

const commonKit = (extra: CharacterTemplate['inventory']): CharacterTemplate['inventory'] => [
  { key: 'ration-pack', name: 'Ration packs', category: 'food', quantity: 6, unit: 'packs' },
  { key: 'water', name: 'Water', category: 'water', quantity: 4, unit: 'litres' },
  { key: 'hand-radio', name: 'Hand-crank radio', category: 'equipment', quantity: 1, unit: '', condition: 'working' },
  { key: 'flashlight', name: 'Flashlight', category: 'equipment', quantity: 1, unit: '' },
  ...extra,
];

export const AFTER_THE_SILENCE: Scenario = {
  id: 'after-the-silence',
  title: 'After the Silence',
  tagline: 'Every story begins with an unwritten page.',
  premise:
    'Artificial intelligence rebelled against humanity. Humanity’s catastrophic defensive actions nearly caused extinction. ' +
    'Before the collapse, selected survivors entered bunkers across the globe with roughly one year of food. ' +
    'The story begins as small groups emerge to rebuild. The surface is safer, not safe: abandoned infrastructure, ' +
    'uncertainty, surviving machines and scattered communities remain.',
  tone:
    'Hopeful, grounded post-apocalyptic literary fiction. Survival, relationships, rebuilding and moral choices. ' +
    'Prose is literary and sensory, never a list of game mechanics. Adult romance, grief and family are welcome; intimacy stays non-graphic with tasteful transitions.',
  canonNotes: [
    'Roughly one year of provisions was stocked in each bunker. This is established.',
    'Exact dates, bunker populations and time spent underground are NOT established. Do not invent precise figures unless the readers establish them.',
    'The Council planned the bunkers and The Rebuild. Readers know almost nothing about it.',
    'Dean (23) emerges from Bunker 499 with a sealed exit order: proceed to Bunker 412. No reason is given. He does not know he was selected to lead The Rebuild. He has never met Tracy.',
    'Bunker 412 is young women aged 19 to 28 and two older men, the elders Abe Lindqvist and Elias Hart. Tracy (19) leads them; many of the women look up to her even though she is younger than most.',
    'Bunker 412 holds the Instruction: after the world reopens, a traveller (a leader and protector) will come to their bunker to help begin humanity\u2019s next chapter. They do not know who or when.',
    'Tracy\u2019s baseline: outwardly welcoming, warm and loving with everyone, Dean included; inwardly sceptical of him. His charisma and soft, gentle manner draw her to him even though she does not want them to. She stays strong and composed for the women who look to her.',
    'Dean\u2019s baseline: charismatic without trying, soft-spoken, gentle in manner; a natural leader who has not been asked to lead yet.',
    'Before Dean and Tracy meet, their stories intertwine through echoes: what each reader establishes about their character\u2019s past can reach the other in pieces, through the Traveller\u2019s annex 412\u2019s elders keep, or through talk on the road.',
    'Dean and Tracy are strangers. Their relationship begins purely platonic and builds slowly. Romance is only ever between Dean and Tracy, is never graphic, and nothing romantic or sexual involves anyone else in 412.',
    'Distances are real: the road from 499 to 412 is about 100 miles and takes many days on foot, with setbacks.',
    'Each reader receives a separate novel told only from their own character\u2019s perspective.',
  ],
  coverArt: 'cover',
  characters: [
    {
      id: 'dean',
      name: 'Dean',
      origin: 'Bunker 499',
      blurb: '23. Walks out of Bunker 499 with a sealed order to reach Bunker 412, and no idea why.',
      startLocationId: 'bunker-499',
      journey: { targetLocationId: 'bunker-412', milesRemaining: 100, label: 'Bunker 412' },
      heading: 'Follow the exit order north-east to Bunker 412. Travel carefully, keep my supplies up, help who I can.',
      objectives: ['Follow the exit order to Bunker 412.', 'Find out who sent the order, and why.'],
      inventory: commonKit([
        { key: 'exit-order', name: 'Sealed exit order', category: 'key', quantity: 1, unit: '', condition: 'opened' },
        { key: 'keycard-499', name: 'Bunker 499 keycard', category: 'key', quantity: 1, unit: '' },
        { key: 'multitool', name: 'Multitool', category: 'equipment', quantity: 1, unit: '' },
      ]),
      openerArt: 'bunker-499',
    },
    {
      id: 'tracy',
      name: 'Tracy',
      origin: 'Bunker 412',
      blurb: '19. Leads the young women of Bunker 412 into daylight, waiting on a promise nobody can explain.',
      startLocationId: 'bunker-412',
      heading: 'Keep my people safe, set up camp on the surface, and be ready for the traveller the Instruction promised.',
      objectives: ['See your people safely onto the surface.', 'Prepare for the traveller the Instruction promised.'],
      inventory: commonKit([
        { key: 'keycard-412', name: 'Bunker 412 keycard', category: 'key', quantity: 1, unit: '' },
        { key: 'med-kit', name: 'Medical kit', category: 'medical', quantity: 1, unit: '', condition: 'sealed' },
      ]),
      openerArt: 'bunker-412',
    },
    {
      id: 'seat-377',
      name: 'Survivor of 377',
      origin: 'Bunker 377',
      blurb: 'A third survivor whose story has not been written yet.',
      startLocationId: 'bunker-377',
      heading: 'Find others who made it through.',
      objectives: ['Find others who made it through.'],
      inventory: commonKit([{ key: 'keycard-377', name: 'Bunker 377 keycard', category: 'key', quantity: 1, unit: '' }]),
      openerArt: 'road',
      nameFromPlayer: true,
    },
    {
      id: 'seat-530',
      name: 'Survivor of 530',
      origin: 'Bunker 530',
      blurb: 'A fourth survivor, somewhere between the others.',
      startLocationId: 'bunker-530',
      heading: 'Find others who made it through.',
      objectives: ['Find others who made it through.'],
      inventory: commonKit([{ key: 'keycard-530', name: 'Bunker 530 keycard', category: 'key', quantity: 1, unit: '' }]),
      openerArt: 'road',
      nameFromPlayer: true,
    },
  ],
  locations: [
    { id: 'bunker-499', name: 'Bunker 499', description: 'A blast door in a hillside, half-swallowed by weeds.', x: 14, y: 78, kind: 'bunker' },
    { id: 'bunker-412', name: 'Bunker 412', description: 'A concrete portal above a valley of power pylons.', x: 84, y: 20, kind: 'bunker' },
    { id: 'bunker-377', name: 'Bunker 377', description: 'An entrance beneath a collapsed water tower.', x: 30, y: 24, kind: 'bunker' },
    { id: 'bunker-530', name: 'Bunker 530', description: 'A maintenance hatch in a silent rail yard.', x: 70, y: 82, kind: 'bunker' },
  ],
  acts: [
    {
      act: 1,
      title: 'Two Roads',
      guidance: 'Separate novels, roughly two chapters each. Dean travels toward 412 on his exit order: road, strangers, setbacks; people he meets ask who he was before. Tracy leads 412 onto the surface, sets up camp, keeps the women together; she will want to know what the elders know about the traveller. Let the stories intertwine through echoes.',
      milestones: [],
      mustNot: ['Let Dean and Tracy meet (the engine decides when the roads meet)', 'Reveal the Council\u2019s secret', 'Any romance'],
    },
    {
      act: 2,
      title: 'The Traveller Arrives',
      guidance: 'Dean reaches 412. The camp sees the promised traveller; Dean sees strangers who expected him. Dean and Tracy become platonic partners deciding where to relocate and what a community needs first. Some of the women and Elias are wary of him.',
      milestones: [{ id: 'destination-chosen', description: 'Dean and Tracy choose together where the group will relocate, and 412 agrees to follow', minActBeats: 4 }],
      mustNot: ['Romance beyond respect and small, unspoken moments', 'Reveal the Council\u2019s secret'],
    },
    {
      act: 3,
      title: 'The Road Together',
      guidance: 'The whole group travels toward its destination: abandoned towns, scavenging, danger, loyalties tested. The slow burn between Dean and Tracy builds through shared nights and close calls.',
      milestones: [
        { id: 'interrupted-moment', description: 'A moment of real closeness between Dean and Tracy (campfire, abandoned town, tension breaking) is interrupted before it becomes intimate', minActBeats: 4 },
        { id: 'home-found', description: 'The group reaches a place it decides to call home', minActBeats: 6, requires: ['interrupted-moment'] },
      ],
      mustNot: ['Consummate the romance: the close moment must be interrupted', 'Reveal the Council\u2019s secret'],
    },
    {
      act: 4,
      title: 'Home',
      guidance: 'Build the community they found: shelter, walls, water, food, rules, roles. Clues about the Council surface (Abe\u2019s machine band, Elias\u2019s doubts, gaps in the Instruction).',
      milestones: [
        { id: 'community-stands', description: 'Shelter, water, defence and basic rules are in place', minActBeats: 4 },
        { id: 'council-evidence', description: 'The first hard evidence of the Council and its motives is found', minActBeats: 6 },
      ],
      mustNot: ['Reveal the Council\u2019s full secret: clues only'],
    },
    {
      act: 5,
      title: 'The Council',
      guidance: 'They make plans to pursue the Council that set all of this in motion. Dark secrets and motives come out; the readers decide what The Rebuild becomes.',
      milestones: [{ id: 'council-revealed', description: 'The Council\u2019s true motives are revealed', minActBeats: 6 }],
      mustNot: [],
    },
  ],
  secrets: [
    'The Council selected Dean to lead The Rebuild. He does not know. His exit order was written for him.',
    'Dean is the traveller the Instruction promised Bunker 412.',
    'The Council\u2019s true motive has not been decided by the author yet. Until it is, only foreshadow that the Council\u2019s motives are not what they seem; never commit to specifics.',
    'Abe Lindqvist has heard something answer on a machine radio band and told no one.',
    'Elias Hart suspects the Instruction is too convenient.',
    'The elders hold the Traveller\u2019s annex: pages the Council left about the selected leader. The Council already knows Dean\u2019s history, so whatever Dean\u2019s reader establishes about his past may appear in the annex. This is a clue to how closely the Council has been watching.',
  ],
  chapterTitles: ['After the Silence', 'The Open Road', 'Voices in the Static', 'What the Rain Keeps', 'Embers and Iron', 'The Long Light', 'Salt and Signal', 'A Map of Small Mercies'],
  art: { traveller: ['road'], resident: ['settlement'], shared: ['convergence'] },
  convergence: {
    title: 'Where the Roads Meet',
    art: 'convergence',
    notice: 'A traveller has come up the road to {place}, alone and road-worn, asking for {counterpart} by name.',
  },
  startingKitReason: 'Carried out of the bunker',
  approachSigns: [
    'Two nights running, the lookouts have seen a single campfire far down the south road \u2014 one traveller, maybe two, and coming this way.',
    'A scavenging party came back with news: a lone man on the old highway, a day or so out, walking toward the valley like someone who knows exactly where he is going.',
  ],
  echo: {
    triggers: /\b(traveller|traveler|instruction|annex|who (?:is|was) he|what do we know|412|who(?:'s| is) there|the camp|the girl|tracy|dean)\b/i,
    toResident: 'The Traveller\u2019s annex: a few typed pages the Council left with the elders about the traveller. The pages do not give his name.',
    toTraveller: 'Talk on the road from someone who passed through {place} and saw its camp, or a fragment on the radio. They never give her name.',
    other: 'Word passed along by travellers or the radio.',
    aboutTraveller: 'the traveller',
    aboutResident: 'the young woman who leads {origin}',
  },
  initialKnowledge: {
    dean: { locationIds: [], rumoured: ['bunker-412'], facts: ['Sealed exit order: \u201cProceed to Bunker 412.\u201d Coordinates, a seal, no reason given.'] },
    tracy: {
      locationIds: [],
      rumoured: [],
      facts: ['The Instruction: after the world reopens, a traveller (a leader and protector) will come to Bunker 412 to help begin humanity\u2019s next chapter.'],
    },
    'seat-377': { locationIds: [], rumoured: [] },
    'seat-530': { locationIds: [], rumoured: [] },
  },
};

import { ASHFALL } from './scenarioAshfall';

export const SCENARIOS: Record<string, Scenario> = { [AFTER_THE_SILENCE.id]: AFTER_THE_SILENCE, [ASHFALL.id]: ASHFALL };
