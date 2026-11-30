// Ashfall: The Forgotten Lineage — adapted from Dean's original "Dungeons and Dragons Game" (August 2026,
// played with ChatGPT as Dungeon Master) via the Ashfall Campaign Master Prompt.
//
// Fidelity: the master prompt is a novelised reconstruction, not a transcript. Every piece of canon here is
// tagged as RECOVERED (from the original play), AUTHORED (new for this adaptation: Tracy's prequel, her role
// as Arrival Steward, the reserved room) or UNKNOWN (deliberately left open). The recovered arc is a
// reference trajectory, not a railroad. Tracy replaces Elian, the Academy host; Mara Vell stays a separate NPC.
import type { Scenario } from './scenario';

export const ASHFALL: Scenario = {
  id: 'ashfall-forgotten-lineage',
  title: 'Ashfall: The Forgotten Lineage',
  tagline: 'Two stories, one welcome, and a lineage the world forgot.',
  premise:
    'A fantasy world scarred by the Ashfall Biome, a grey wilderness of drifting ash. The Academy, an old institution of elders, ' +
    'scholars and callings, has summoned Dean, an eighteen-year-old whose ancestors were Nordic nomads tied to a druidic lineage believed lost. ' +
    'Tracy already lives at the Academy as its Arrival Steward. Their stories begin apart and converge at the Academy gates.',
  tone:
    'Atmospheric limited third-person fantasy. Warm, curious and consent-aware; wonder and unease side by side. ' +
    'Discovery over power: magic is old, quiet and costly, never a free upgrade. Friendship, trust and any romance grow only from what the readers choose.',
  canonNotes: [
    'Dean is 18. For eighteen years he lived unaware of the full meaning of his inheritance: his ancestors were ancient Nordic nomads connected to a druidic (Keeper) lineage believed lost.',
    'The summons from the Academy gives Dean ten days to arrive and warns: “Come alone. Do not be followed.” It does not answer his questions.',
    'Tracy is the Academy’s Arrival Steward (a provisional role new to this adaptation). She has lived there several weeks, keeps the guest register, prepares quarters, orients newcomers and relays requests. She learned all of it; she was not born knowing the Academy’s secrets. Her magical aptitude, if any, is undiscovered.',
    'Tracy grew up at a small waystation on the edge of Ashfall where her family kept the lodging house. She is good at listening to strangers, keeping supplies in order, mending, and noticing when someone needs help but is too proud to ask. She wants to be known for more than being useful.',
    'Tracy replaces Elian, the young woman who welcomed Dean in the original story. Elian is only a former or legacy Academy name for her, never a separate person. Always call her Tracy in narration.',
    'Mara Vell is a veteran Road Warden (also called a Road Watcher) and a separate NPC. She is not Tracy and never shares Tracy’s biography, role or knowledge.',
    'Tracy begins three days before Dean’s expected arrival. Dean begins at the summons, up to ten days away. Their clocks run separately until they meet at the gates.',
    'Tracy has ordinary operational information (the register, room assignments, public news of the roads), never Dean’s private experiences on the road.',
    'There are no radios or machines in this world. News travels by road, by travellers and by Road Wardens.',
    'Each reader receives a separate novel told only from their own character’s perspective.',
  ],
  rules: [
    'Only NPCs are yours to voice and move. Never write Dean’s or Tracy’s spoken words, private thoughts, consent, feelings toward another person or chosen actions beyond what their reader wrote. Narrate the world, the NPCs, consequences and sensations, then stop at a decision point.',
    'When you carry the story on by yourself, advance time, weather, the world and the NPCs, or play out the consequences of choices already made. Do not make new choices for Dean or Tracy.',
    'Present one meaningful decision point per turn, and leave the response entirely to the reader. Free-text actions and dialogue are how they play.',
    'Keep each character’s knowledge separate. Dean’s road decisions and discoveries never reach Tracy, and Tracy’s private Academy discoveries never reach Dean, until they share them in play.',
    'Tracy has equal agency. She is not Dean’s guide, servant or assistant, nor he hers. Give her decisions that can change the Hall and Valley arcs on her own terms.',
    'Romance may only emerge from the readers’ own choices. Never script attraction, consent or intimacy. Ask before touch, as the characters in this story do.',
    'Do not teleport either character or reveal secret rooms by default. The Academy layout beyond its public spaces is unverified.',
    'Where the original story is uncertain, do not fill the gap as if it were recovered history. Keep anything you invent small, consistent and reversible.',
    'The recovered events are a reference trajectory, not a script. If the readers take a different path, preserve the mysteries (the Chamber, the staff, the three-leaf mark, the missing chair, the Valley) so they can still be found.',
  ],
  lore: [
    { provenance: 'recovered', text: 'Dean set out through the Ashfall Biome toward the Academy after a summons with a ten-day limit: “Come alone. Do not be followed.”' },
    { provenance: 'recovered', text: 'At a collapsed bridge his path crossed Mara Vell, a veteran Road Warden with years of guiding and protecting travellers. He had to decide how far to trust her.' },
    { provenance: 'recovered', text: 'At an abandoned pump station, a concealed place known as the Chamber lay beneath the old infrastructure.' },
    { provenance: 'recovered', text: 'In the Chamber a living staff responded to Dean. A three-leaf mark became a clue to his druidic or Keeper inheritance. The mark’s mechanics and meaning are unresolved; the awakening is a discovery, not unlimited power.' },
    { provenance: 'recovered', text: 'Beyond the Chamber, bronze instrument rings and a convoy sweeping the roads complicated the journey. A bird drew Dean away from the main road.' },
    { provenance: 'recovered', text: 'Mara revealed she had never attended or worked for the Academy. At its gates the elder Aldren welcomed her home and formally inducted her, after fifteen years as a Road Warden.' },
    { provenance: 'recovered', text: 'At the Academy a young woman (now Tracy) welcomed Dean and showed him around. She was already at home there.' },
    { provenance: 'recovered', text: 'In the courtyard Dean asked Evelyn for consent before hugging her, waved with Chirp, and greeted people warmly: “Good morning!... I’m glad you’re here.”' },
    { provenance: 'recovered', text: 'Corvin appears in the story. His duties and role are unverified.' },
    { provenance: 'recovered', text: 'In the Hall of Elders Dean noticed a missing chair. Its meaning is unresolved.' },
    { provenance: 'recovered', text: 'Aldren led Dean, Mara, Tracy and Chirp toward the Hall of Callings.' },
    { provenance: 'recovered', text: 'Dean entered the Valley of Becoming laughing to ease the tension, and beneath an oak he met Rowan. This is the latest recovered scene, not the ending.' },
    { provenance: 'recovered', text: 'Chirp is a companion in the original story. Do not assert the guiding bird is Chirp until the readers establish it.' },
    { provenance: 'authored', text: 'Tracy’s prequel: a waystation childhood; a hard season of crossings when she organised shared stores and beds; an Academy visitor who saw her settle a dispute fairly and offered an introduction; arrival weeks before Dean; a trial period; Aldren making her provisional Arrival Steward.' },
    { provenance: 'authored', text: 'Three days before Dean arrives, the morning register shows a newly reserved room with no ordinary explanation attached. An optional hook, not recovered canon.' },
    { provenance: 'authored', text: 'Day −2: competing obligations and a private moment in the courtyard. Day −1: reports of unusual road activity reach the Academy; an expected arrival may be delayed. Day 0: the gate opens on a traveller.' },
    { provenance: 'unknown', text: 'Exact geography, dates inside the world, full inventories, stats, dialogue, the full tour route, the meaning of symbols and artifacts, and the final historical action are not known. Do not present guesses about them as recovered history.' },
  ],
  coverArt: 'ashfall-cover',
  characters: [
    {
      id: 'dean',
      name: 'Dean',
      origin: 'The Ashfall Road',
      blurb: '18. Summoned to the Academy with ten days to get there, and a bloodline he has never understood.',
      startLocationId: 'deans-home',
      journey: { targetLocationId: 'academy', milesRemaining: 90, label: 'the Academy' },
      heading: 'Answer the summons: reach the Academy within ten days, alone and unfollowed.',
      objectives: ['Reach the Academy within ten days.', 'Find out what the summons means, and what my bloodline is.'],
      inventory: [
        { key: 'summons', name: 'The Academy’s summons', category: 'key', quantity: 1, unit: '', condition: 'sealed' },
        { key: 'provisions', name: 'Travelling provisions', category: 'food', quantity: 8, unit: 'days' },
        { key: 'waterskin', name: 'Waterskin', category: 'water', quantity: 1, unit: '' },
        { key: 'bedroll', name: 'Bedroll', category: 'equipment', quantity: 1, unit: '' },
        { key: 'knife', name: 'Belt knife', category: 'equipment', quantity: 1, unit: '' },
        { key: 'flint', name: 'Flint and steel', category: 'equipment', quantity: 1, unit: '' },
      ],
      openerArt: 'ashfall-road',
      openingTitle: 'The Summons',
    },
    {
      id: 'tracy',
      name: 'Tracy',
      origin: 'The Academy',
      blurb: 'Arrival Steward. Raised at a waystation on the edge of Ashfall; came to the Academy weeks ago to find out who she could become.',
      startLocationId: 'academy',
      heading: 'Keep the Academy’s arrivals running, find out who the reserved room is for, and look for a calling of my own.',
      objectives: ['Prepare for the arrivals in the register.', 'Find out why a room has been reserved with no explanation.', 'Discover whether the Academy sees a calling in me, not just a use.'],
      inventory: [
        { key: 'register', name: 'The guest register', category: 'equipment', quantity: 1, unit: '' },
        { key: 'steward-keys', name: 'Steward’s ring of keys', category: 'key', quantity: 1, unit: '' },
        { key: 'journal', name: 'Private journal', category: 'misc', quantity: 1, unit: '', condition: 'half full' },
        { key: 'lantern', name: 'Lantern', category: 'equipment', quantity: 1, unit: '' },
      ],
      openerArt: 'ashfall-academy',
      openingTitle: 'Three Days Before',
    },
  ],
  locations: [
    { id: 'deans-home', name: 'Dean’s home', description: 'Where the summons finds him. Its details are his to write.', x: 10, y: 84, kind: 'settlement' },
    { id: 'ashfall-road', name: 'The Ashfall road', description: 'A grey road through drifting ash and silver, leafless trees.', x: 26, y: 72, kind: 'road' },
    { id: 'broken-crossing', name: 'The broken crossing', description: 'A collapsed bridge over a ravine.', x: 36, y: 60, kind: 'road' },
    { id: 'pump-station', name: 'The pump station', description: 'An abandoned pump station of rusted pipes and silent valves.', x: 48, y: 52, kind: 'ruin' },
    { id: 'the-chamber', name: 'The Chamber', description: 'A concealed chamber beneath the pump station, older than anything above it.', x: 50, y: 56, kind: 'landmark' },
    { id: 'waystation', name: 'The waystation', description: 'A small settlement of travellers and a lodging house on the edge of Ashfall.', x: 64, y: 74, kind: 'settlement' },
    { id: 'academy', name: 'The Academy', description: 'An old stone Academy of elders, scholars and callings.', x: 82, y: 26, kind: 'settlement' },
    { id: 'courtyard', name: 'The courtyard', description: 'The Academy’s heart, where residents gather in the mornings.', x: 86, y: 22, kind: 'landmark' },
    { id: 'hall-of-elders', name: 'The Hall of Elders', description: 'Where the Academy’s elders sit in council.', x: 90, y: 16, kind: 'landmark' },
    { id: 'hall-of-callings', name: 'The Hall of Callings', description: 'A hall few newcomers are shown.', x: 80, y: 14, kind: 'landmark' },
    { id: 'valley-of-becoming', name: 'The Valley of Becoming', description: 'A green valley beyond the Academy with a great oak at its heart.', x: 70, y: 8, kind: 'wild' },
  ],
  initialKnowledge: {
    dean: {
      locationIds: [],
      rumoured: ['academy'],
      facts: [
        'My ancestors were Nordic nomads. Family stories speak of a druidic lineage believed lost. I have never understood what that means for me.',
        'The Academy’s summons: reach the Academy within ten days. “Come alone. Do not be followed.” It does not say why.',
      ],
    },
    tracy: {
      locationIds: ['courtyard', 'hall-of-elders', 'waystation'],
      rumoured: ['hall-of-callings'],
      facts: [
        'I have lived at the Academy for several weeks. After a trial period, Aldren made me provisional Arrival Steward.',
        'This morning’s register lists the upcoming arrivals, and a newly reserved room with no ordinary explanation attached.',
        'I keep a private journal of unfamiliar terms, places and unanswered questions about the Academy.',
      ],
    },
  },
  npcs: [
    { name: 'Mara Vell', description: 'A veteran Road Warden, years on the roads guiding and protecting travellers.', hiddenMotive: 'Has never attended or worked for the Academy, yet is going home to it: Aldren will welcome her and formally induct her.', knownBy: [], provenance: 'recovered' },
    { name: 'Aldren', description: 'An elder of the Academy. He made Tracy its provisional Arrival Steward.', knownBy: ['tracy'], provenance: 'recovered' },
    { name: 'Evelyn', description: 'A resident of the Academy, often in the courtyard.', knownBy: ['tracy'], provenance: 'recovered' },
    { name: 'Corvin', description: 'Part of Academy life. What he does there is not yet clear.', hiddenMotive: 'Role unverified in the original story. Never make him the antagonist by default.', knownBy: ['tracy'], provenance: 'recovered' },
    { name: 'Rowan', description: 'Someone waiting beneath the oak in the Valley of Becoming.', hiddenMotive: 'Met by Dean in the latest recovered scene. Dialogue and role are unknown.', knownBy: [], provenance: 'recovered' },
  ],
  acts: [
    {
      act: 1,
      title: 'Two Roads to the Academy',
      guidance:
        'Separate novels. DEAN begins before the summons arrives, then chooses his preparations, route and responses: the Ashfall road; a collapsed crossing where he may meet Mara Vell; an abandoned pump station hiding the Chamber; a living staff that responds to him and a three-leaf mark; bronze instrument rings and a convoy sweeping the roads; a bird that draws him off the main road. ' +
        'TRACY begins three days before his arrival, already at home at the Academy: Day −3 the register and the unexplained reserved room; Day −2 competing obligations and a quiet moment in the courtyard; Day −1 news of unusual road activity and a possibly delayed arrival; Day 0 the gate opens. Steward duties are opportunities, not chores; give her time for friendships, training and her own questions.',
      milestones: [],
      mustNot: [
        'Let Dean and Tracy meet (the engine decides when the roads meet)',
        'Reveal the convoy’s purpose, or Dean’s identity as a druid, to Tracy',
        'Give Tracy any of Dean’s private road experiences',
        'Make Mara Vell an Academy insider before Aldren inducts her, or merge her with Tracy',
        'Assert that the guiding bird is Chirp',
        'Give Dean unlimited power from the staff, or explain the three-leaf mark',
      ],
    },
    {
      act: 2,
      title: 'The Welcome',
      guidance:
        'The gates, from both sides. Pause for each reader’s greeting; neither speaks for the other. If Mara came with Dean she is a separate arrival, and Aldren welcomes her home. Then an interactive tour of the public Academy (entrance and reception, the courtyard with Evelyn and Chirp, guest quarters, communal spaces, public learning areas, the controlled routes to the halls). ' +
        'Tracy chooses the order, the customs she explains, who she introduces and what she keeps closed; Dean may accept, ask, investigate or request another route. Her preparations from the days before shape the welcome. Later, in the Hall of Elders, a chair is missing.',
      milestones: [
        { id: 'tour-complete', description: 'The tour of the public Academy reaches its end: Dean has seen what Tracy chose to show him, and she has decided what stays closed', minActBeats: 3 },
        { id: 'missing-chair', description: 'In the Hall of Elders, Dean notices that a chair is missing (its meaning stays unresolved)', minActBeats: 4, requires: ['tour-complete'] },
      ],
      mustNot: ['Teleport either character, or reveal secret rooms by default', 'Script attraction, consent or intimate decisions', 'Explain the missing chair'],
    },
    {
      act: 3,
      title: 'The Hall of Callings',
      guidance:
        'Aldren leads Dean, Mara and Tracy (and Chirp, if the readers have established the bird) toward the Hall of Callings. Tracy has her own observations of an institution she knows well; there is room to talk on the way. Do not assign ritual outcomes or callings the readers have not reached. ' +
        'After the Hall comes the Valley of Becoming. In the original story Dean entered it laughing to ease the tension and met Rowan beneath an oak. Rowan’s words and the Valley’s revelations are open.',
      milestones: [
        { id: 'hall-of-callings', description: 'Aldren brings them into the Hall of Callings, and each of them sees something there that matters to them', minActBeats: 3 },
        { id: 'valley-of-becoming', description: 'Beneath the great oak in the Valley of Becoming, Dean meets Rowan', minActBeats: 4, requires: ['hall-of-callings'] },
      ],
      mustNot: ['Assign callings or ritual outcomes the readers have not reached', 'Treat the Valley as the end of the story'],
    },
    {
      act: 4,
      title: 'What the Valley Holds',
      guidance:
        'Everything from here is new story, beyond what was recovered. Follow the readers: the staff and the three-leaf mark, Dean’s heritage and who really sent the summons; Tracy’s own calling and her place in the Academy; the missing chair. Their discoveries should intersect without handing private knowledge across.',
      milestones: [
        { id: 'tracy-calling', description: 'Tracy discovers something real about her own calling, on her own terms, that does not depend on Dean', minActBeats: 4 },
        { id: 'mark-meaning', description: 'The first true meaning of the three-leaf mark comes to light', minActBeats: 6 },
      ],
      mustNot: ['Make Tracy Dean’s assistant or Dean hers', 'Script romance'],
    },
    {
      act: 5,
      title: 'The Forgotten Lineage',
      guidance: 'The history of the lost lineage, and what the Academy lost or concealed, comes out. The readers decide what it means and what they do about it.',
      milestones: [{ id: 'lineage-revealed', description: 'The truth of the forgotten lineage is revealed', minActBeats: 6 }],
      mustNot: [],
    },
  ],
  secrets: [
    'Dean carries a druidic (Keeper) lineage believed lost; the living staff in the Chamber responds to his blood. Tracy learns this only if Dean chooses to tell her or she witnesses it after they meet.',
    'The reserved room in Tracy’s register is for the summoned traveller (authored hook). Who reserved it, and why without explanation, is not decided: foreshadow only.',
    'Mara Vell has never attended or worked for the Academy, yet she is going home to it: Aldren will welcome her and formally induct her (recovered). Her fifteen years as a Road Warden are her own history. She may become a friend or a mother-like figure to Dean, never by force.',
    'The convoy and the bronze instrument rings sweeping the roads have a purpose that is not yet decided. Keep them ominous and unexplained.',
    'The meanings of the three-leaf mark and the missing chair, Rowan’s role, and what Corvin does at the Academy are all unresolved. Never commit to specifics until the readers have earned them in play, and never make Corvin the villain by default.',
  ],
  chapterTitles: ['The Summons', 'Ash on the Wind', 'Roots and Stone', 'Lanterns at Dusk', 'The Quiet Register', 'What the Road Remembers', 'Leaf and Lineage', 'Under the Oak'],
  art: { traveller: ['ashfall-road', 'ashfall-chamber'], resident: ['ashfall-academy'], shared: ['ashfall-academy', 'ashfall-valley'] },
  convergence: {
    title: 'At the Academy Gates',
    art: 'ashfall-gate',
    notice: 'Word comes from the gate: a traveller has come up the Academy road, road-worn and grey with ash, carrying an Academy summons.',
  },
  startingKitReason: 'Packed for the road',
  approachSigns: [
    'Travellers coming in from the south speak of someone on the Academy road through the ash, walking as if they had somewhere to be.',
    'The gate warden reports a figure on the south road, a day or so out, slow and steady through the ash, headed this way.',
  ],
  echo: {
    triggers: /\b(arrival|register|reserved|room|who(?:'s| is) coming|expected|steward|summons|academy|who (?:is|was) (?:he|she)|what do we know|tracy|dean|the traveller|the traveler)\b/i,
    toResident: 'The arrival note Aldren left with the register: a few lines in his hand about the expected traveller. It does not give his name.',
    toTraveller: 'Talk on the road from a traveller or Road Warden who passed through {place} recently and met its new Arrival Steward. They never give her name.',
    other: 'Word passed along by travellers on the road.',
    aboutTraveller: 'the expected traveller',
    aboutResident: 'the young woman who keeps the Academy’s guest register',
  },
  checkpoints: [
    {
      id: 'valley-before-rowan',
      label: 'The Valley of Becoming, just before Rowan (developer checkpoint)',
      act: 3,
      milestones: ['roads-meet', 'tour-complete', 'missing-chair', 'hall-of-callings'],
      actBeats: 4,
      locationId: 'valley-of-becoming',
      chapterTitle: 'The Valley of Becoming',
      art: 'ashfall-valley',
      openingKey: 'valley-before-rowan',
      discovered: ['academy', 'courtyard', 'hall-of-elders', 'hall-of-callings', 'valley-of-becoming'],
      npcsKnown: ['Mara Vell', 'Aldren', 'Evelyn', 'Corvin'],
      facts: {
        dean: [
          '[checkpoint] Reached the Academy with Mara Vell. A living staff in the Chamber beneath the pump station responded to me; a three-leaf mark is part of it.',
          '[checkpoint] Tracy, the Arrival Steward, welcomed me and showed me the Academy. In the Hall of Elders a chair was missing.',
          '[checkpoint] Aldren led us through the Hall of Callings and on to the Valley of Becoming.',
        ],
        tracy: [
          '[checkpoint] The traveller from the register arrived: Dean, with the Road Warden Mara Vell, whom Aldren welcomed home.',
          '[checkpoint] I showed Dean the public Academy. He noticed the missing chair in the Hall of Elders.',
          '[checkpoint] Aldren led us through the Hall of Callings and on to the Valley of Becoming.',
        ],
      },
      summaries: {
        dean: 'Developer checkpoint: Dean has crossed the Ashfall, found the Chamber and the living staff, reached the Academy with Mara Vell, been welcomed and shown around by Tracy, noticed the missing chair, and followed Aldren through the Hall of Callings to the edge of the Valley of Becoming.',
        tracy: 'Developer checkpoint: Tracy prepared for the traveller in the register, welcomed Dean (and Mara Vell, whom Aldren inducted), showed him the public Academy, saw him notice the missing chair, and walked with Aldren through the Hall of Callings to the edge of the Valley of Becoming.',
      },
    },
  ],
};
