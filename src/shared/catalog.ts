// Public, reader-safe description of each storyline. The client imports only this file, never
// scenario.ts, so Story Master canon and secrets stay on the server.

export interface CatalogEntry {
  id: string;
  title: string;
  /** Script subtitle shown on the menu page. */
  subtitle: string;
  /** Paragraphs of the back-cover blurb. */
  blurb: string[];
  /** Seat counts the host may choose from. */
  seatOptions: number[];
  /** What each seat count means for this story. */
  seatHint: Record<number, string>;
  /** Art key of the Library cover. */
  cover: string;
  /** Developer-only start points. Shown only when the menu is opened with ?dev=1, and only honoured by servers that allow them. */
  checkpoints?: { id: string; label: string }[];
}

export const CATALOG: CatalogEntry[] = [
  {
    id: 'after-the-silence',
    title: 'After the Silence',
    subtitle: 'After the Silence',
    blurb: [
      'Artificial intelligence turned on its makers, and the war that followed nearly ended everyone. A chosen few went underground with a year of food. Now the bunkers are opening.',
      'The surface is safer. Not safe. Each reader steps out of a different door, and the story finds its own way to bring you together — or not.',
    ],
    seatOptions: [2, 3, 4],
    seatHint: {
      2: 'Dean (Bunker 499) and Tracy (Bunker 412).',
      3: 'Dean and Tracy, plus a survivor of another bunker.',
      4: 'Dean and Tracy, plus survivors of other bunkers.',
    },
    cover: 'cover',
  },
  {
    id: 'ashfall-forgotten-lineage',
    title: 'Ashfall: The Forgotten Lineage',
    subtitle: 'Ashfall',
    blurb: [
      'For eighteen years Dean never knew what his blood remembered. Then a summons came from the Academy: ten days to reach it. Come alone. Do not be followed.',
      'At the Academy, Tracy has spent weeks learning its customs and keeping its guest register — and three days before he arrives, a room is reserved that nobody will explain. Two stories, one welcome, and a lineage the world forgot.',
    ],
    seatOptions: [2],
    seatHint: { 2: 'Dean, the druid on the road, and Tracy, the Academy’s Arrival Steward.' },
    cover: 'ashfall-cover',
    checkpoints: [{ id: 'valley-before-rowan', label: 'Valley of Becoming, before Rowan (developer checkpoint)' }],
  },
];

export const catalogEntry = (id: string | undefined): CatalogEntry => CATALOG.find((c) => c.id === id) ?? CATALOG[0];
