// Ashfall: The Forgotten Lineage — prose for the deterministic mock Story Master.
// House rule from the campaign brief: the Story Master never writes Dean's or Tracy's speech, thoughts,
// consent or choices. These lines narrate the world, the NPCs, sensations and consequences, then stop at a
// decision. Recovered scenes are a reference path; nothing here explains the mark, the chair or Rowan.
import type { Bank, Hook, Who } from './mock';

export const ASHFALL_BANK_ID = 'ashfall-forgotten-lineage';

const P = (id: string) => (id === 'tracy' ? { s: 'she', o: 'her', p: 'her', S: 'She' } : id === 'dean' ? { s: 'he', o: 'him', p: 'his', S: 'He' } : { s: 'they', o: 'them', p: 'their', S: 'They' });

const WORLD_ROAD = [
  'Ash came down all morning, fine as flour and soundless, settling in the folds of {N}’s cloak and on the backs of {p} hands. Where the wind had swept the road clear, the stones underneath were the dark of old iron.',
  'The trees of the Ashfall stood silver and leafless on either side of the road, their bark smooth as bone. Once, far off among them, something knocked on wood — three slow knocks — and then nothing.',
  'There were cairns along the road, small stacks of grey stones left by travellers who had come this way before, some of them very old. A few had a pinch of salt on the top stone, the way people leave offerings.',
  'Toward noon the haze thinned enough to show the sun as a pale coin, and the whole grey country turned briefly the colour of pewter. A hare sat up in the ash at the roadside, watched {N} pass, and did not run.',
  'Every step lifted a small grey cloud that hung in the still air behind {o} for a long time. The road kept the prints of whoever had walked it last. Some of them were fresh.',
  'Where a stream crossed the road the ash had been washed away, and green things grew along the banks as if they had been waiting for permission: watercress, a fern, a single wild violet. The water was cold enough to ache.',
  'By late afternoon the wind came up from the west and the ash moved across the land in long, low curtains. The road ahead appeared and disappeared, appeared and disappeared, like something breathing.',
  'An old milestone stood half-buried at the roadside, its numbers worn smooth. Someone had scratched a small three-leaved sprig into the stone below them, long ago, and the lichen had grown into the lines.',
  'The sky at dusk went the colour of a banked fire. Out across the Ashfall a few far lights showed — a farm, a camp, a waystation — each one very small and very steady.',
  'The night was cold and clear above the ash. The stars were thick enough to throw a faint light on the road, and the silver trees stood in it like people who had stopped to listen.',
];
const WORLD_ACADEMY = [
  'The Academy woke in layers: first the kitchens, then the bells, then the murmur of the courtyard as residents crossed it with books and baskets and cups of something steaming. Pigeons argued on the roof of the Hall of Elders.',
  'Rain moved over the Academy in the afternoon, soft and steady, darkening the old stone and filling the courtyard with the smell of wet moss. Somewhere a gutter overflowed with a sound like a small bell.',
  'In the guest wing the corridors were quiet. Sunlight came through the tall windows in long bars and lay across the floor, and dust turned slowly in it.',
  'Evelyn crossed the courtyard with her arms full of cut herbs, trailing the smell of rosemary, and called a greeting to someone up in a window. Someone up in the window called something back, and they both laughed.',
  'The great oak in the courtyard dropped a leaf now and then, unhurried, as it had for longer than anyone at the Academy could say. Students sat under it to read, and moved around the shade as the day went on.',
  'Bells rang the hours. Lessons began and ended behind closed doors; a voice reciting something old rose and fell through one of them, the words too far off to follow.',
  'At dusk the lamplighters went round the colonnades with their long poles, and one by one the lanterns came awake, until the whole courtyard was ringed with small gold lights.',
  'Corvin passed through the reception hall in the late afternoon with the air of someone with somewhere to be. He nodded to {N} on his way, and the door at the far end closed behind him.',
  'The register lay open on the reception desk where it always lay, its pages soft from handling. The newest entries were in three different hands. The oldest, at the front, were in ink that had gone brown.',
  'Ash sometimes reached even the Academy, on days when the wind came from the south. It lay in a fine grey line along the top of the outer wall, and the residents swept it off the steps without remark.',
];
const WORLD_SHARED = [
  'The Academy kept its hours around them whether they watched or not: bells for meals, the low hum of lessons, the slap of wet laundry on the lines behind the kitchens.',
  'Evening came down gold through the colonnades. Students drifted toward the dining hall in twos and threes; the lamplighters began their rounds; the oak in the courtyard filled with roosting birds.',
  'Rain in the night, and in the morning the whole courtyard smelled of wet stone and green leaves, and the Hall of Elders stood darker than the rest, its doors shut.',
  'Aldren was seen crossing the courtyard twice that day, unhurried, stopping to speak with people as he went. Each time, his eyes went once to the two of them and then away.',
  'Mara Vell had taken to sitting on the low wall by the gate in the evenings, watching the road out of old habit. Travellers who came in nodded to her the way travellers nod to Road Wardens everywhere.',
  'A thin grey line of ash had blown in over the south wall in the night, and residents were sweeping it from the steps with long brooms. Nobody seemed to find it remarkable.',
];

const ROAD = [
  'The road ran on through the Ashfall, grey on grey, and {N} walked it through the long middle of the day. The pack settled into the ache between {p} shoulders. The silver trees thinned and thickened and thinned again.',
  'They were long, quiet miles. A dry riverbed, a fallen tree to climb over, a hill that showed only another hill. The ash muffled every footstep, so that the loudest sound for an hour was {N}’s own breath.',
  'Morning brought a stretch of old paved road, the stones heaved up by roots, and the walking was easier for a while. By midday it gave out into ash again, and the going slowed.',
  'The day’s walk followed a ridge with a long view across the Ashfall: grey to every horizon, pricked here and there with the dark green of some sheltered hollow where things still grew.',
  'Rain turned the ash to a grey paste that clung to boots and hems. The miles came slowly. By evening {N} was mud to the knee, and the summons in {p} pack had stayed dry, wrapped in oilcloth.',
];
const HOLD = [
  'Where the road dipped into a hollow, a line of bronze rings stood across it, each one taller than a man and humming faintly in the still air. Beyond them, tracks of many wheels. The way around them cost the rest of the afternoon.',
  'A convoy had passed this way: deep ruts in the ash, a broken axle-pin, hoofprints by the hundred. The road beyond was churned to grey mire, and the going was slow, and slower, and then for a while impossible.',
  'Ash fell so thickly through the morning that the road vanished under it entirely. There was nothing to do but find the lee of a rock and wait until the air cleared, watching the day go by grey and silent.',
  'A bridge stood ahead, whole — and guarded, by people in grey coats who were stopping every traveller and turning out their packs. Going round meant a long detour upstream, and the light was already going.',
];
const NEAR = [
  'Late in the day the ash began to thin, and the trees with it, and the land rose toward a line of hills. On the highest of them, catching the last of the sun, stood towers — pale stone, many-windowed, unmistakable. The Academy.',
];
const RESIDENT = [
  'There were three arrivals in the register that week besides the reserved room: a scholar from the coast, a girl of fourteen with a letter from her village, and a pair of brothers who had walked in from the east. Each needed a bed, a meal and a first evening that did not feel like being lost.',
  'The guest wing was quiet in the afternoon, and the work there was the kind that fills hands without needing much from the head: linens to count, shutters to check, a stubborn lamp-wick to trim. Through the window the courtyard went about its day.',
  'The kitchens sent up word that the bread delivery had been short, and the cook, a broad, cheerful man called Tamsin, wanted to know whether the guest wing could make do with yesterday’s loaves. It was a small thing. Small things, at the Academy, had a way of being Tracy’s.',
  'Evelyn found {N} in the courtyard at midday and sat down on the bench beside {o} with a bundle of herbs in her lap, stripping the leaves one by one into a bowl. The smell of rosemary hung in the warm air between them.',
  'The new girl from the village — her name was Ilse — had been at the Academy two days and still turned the wrong way out of the dining hall every time. Twice that morning she was found outside the doors of the Hall of Callings, looking at them.',
  'Aldren sent down a note in his small, neat hand: the lamps in the east passage were to be kept lit through the night until further word. It did not say why. The east passage led to the reserved room.',
];
const ROADSIDE = [
  { name: 'The broken crossing', description: 'A collapsed bridge over a ravine, its far half hanging from the cliff.', kind: 'road' as const },
  { name: 'The pump station', description: 'An abandoned pump station of rusted pipes and silent valves, half-buried in ash.', kind: 'ruin' as const },
  { name: 'The bronze rings', description: 'Instrument rings of bronze standing along the road, humming faintly.', kind: 'landmark' as const },
  { name: 'Greyford', description: 'A shallow ford where a cold stream runs clear through the ash.', kind: 'road' as const },
  { name: 'The last waystation', description: 'A low stone lodging house, smoke from its chimney, the final stop before the Academy.', kind: 'settlement' as const },
];
const NEAR_HOME = [
  { name: 'The guest quarters', description: 'The Academy’s guest wing, quiet rooms along a passage of tall windows.', kind: 'settlement' as const },
  { name: 'The reception hall', description: 'The entrance hall, where the register lies open on its desk.', kind: 'landmark' as const },
  { name: 'The communal hall', description: 'A long dining hall with a fire at each end.', kind: 'settlement' as const },
  { name: 'The public reading rooms', description: 'Rooms of books open to every resident, smelling of dust and lamp oil.', kind: 'landmark' as const },
];

const OPENINGS: Record<string, string[]> = {
  dean: [
    'The morning began like any other morning for eighteen years: grey light, the smell of ash on the air, the small familiar sounds of home. Whatever {N} had planned for the day, the road outside was empty and the kettle was on.',
    'The rider came a little before noon, grey to the knees with road dust, and did not dismount. A letter changed hands. Heavy paper, a seal pressed into dark green wax — three leaves on a single stem — and {N}’s name written on the front in a careful hand that {s} had never seen.',
    'Inside, a summons. The Academy requested {p} presence within ten days. There were directions, and a line at the bottom set apart from the rest: Come alone. Do not be followed.',
    'It did not say why. It did not say who had sent it. The rider was already a small grey shape on the road, and then the road was empty again, and the letter was very light in {N}’s hand.',
  ],
  tracy: [
    'The Academy woke before Tracy did, as it always did: the first bell, the kitchens, a door somewhere, footsteps crossing the courtyard. After several weeks the sounds were no longer strange. They were simply the morning.',
    'The guest register lay open on the reception desk where she had left it the night before. The day’s arrivals were listed in the usual way — a name, a place of origin, a room. Three days from now there was one more entry.',
    'One room, the quiet one at the end of the east passage. Reserved. No name. No place of origin. No reason. The hand was Aldren’s, small and neat, and every other entry on the page had all three.',
    'Outside, the courtyard filled slowly with light. The oak at its centre dropped a leaf. Somewhere a pigeon was complaining to another pigeon. The register lay open between Tracy’s hands, and the empty spaces on the line looked back at her.',
  ],
};
const OPENING_FACT: Record<string, string> = {
  dean: 'The Academy’s summons arrived by rider: ten days to reach the Academy. Come alone. Do not be followed.',
  tracy: 'Day −3. The register shows a room reserved three days from now, with no name, no origin and no reason.',
};
const OPENING_FRAMING: Record<string, string> = {
  dean: 'The summons is open in {N}’s hands, ten days to the Academy. What {s} takes, and how {s} leaves, is {N}’s to decide.',
  tracy: 'Day −3 at the Academy. Arrivals to prepare for, and a reserved room nobody has explained.',
};

// Observation, not inner monologue: objects, places and small physical facts around each character.
const REFLECT: Record<string, string[]> = {
  dean: [
    'The summons stayed in the oilcloth packet at the top of the pack. Every evening, unpacking, {N}’s hands found it first. The green wax seal had cracked a little at one edge from the walking.',
    '{N}’s boots had worn through at the left heel by the third day. Ash got in through the gap and worked its way between the toes, fine as sand, and there was no getting all of it out.',
    'Bread, a little cheese, water from the skin. The provisions went down a day at a time, as they were meant to. The road did not seem to be getting shorter at the same rate.',
    'Now and then the same small brown bird turned up at the edge of the road — or one very like it — hopping along the top of a cairn, flitting off, landing a little further ahead.',
  ],
  tracy: [
    'The journal lay on the desk in Tracy’s room, open at the page where she kept unanswered questions. The list had grown by two lines since the week began. The reserved room was the newest.',
    'Her room was small and plain and hers: a bed, a desk, a window onto the courtyard, a shelf with three borrowed books on it and a cup from home that had come all the way from the waystation wrapped in a shawl.',
    'The steward’s keys hung at Tracy’s belt and spoke whenever she moved, a small bright jangle that people had learned to recognise. Children in the courtyard sometimes looked up at the sound before they saw her.',
    'Her hands smelled of lamp oil and lavender from the guest linens by the end of most days. At the waystation it had been woodsmoke and bread. Some evenings, in the courtyard, the smell of the kitchen fires came close to it.',
    'Through the window of Tracy’s room, across the courtyard, the doors of the Hall of Callings stood shut, as they had stood shut every day she had been here.',
  ],
};

const HOOKS_ROAD: Hook[] = [
  { text: 'Where the road should have crossed the ravine there was only air. The bridge had come down, its far half hanging from the cliff like a broken jaw. On the far side, beside a grey Road Warden’s coat spread out to dry on a rock, a woman was watching {N} with her arms folded.', moment: { kind: 'turning-point', framing: 'The bridge is down, and a Road Warden on the far side has already seen {N}.' } },
  { text: 'Toward evening the road passed an abandoned pump station, half-sunk in the ash: rusted pipes, valve-wheels seized in place, a door hanging by one hinge. And from somewhere beneath it, air was moving — cool, and smelling of green, as if the ground itself were breathing out.', moment: { kind: 'task', framing: 'An abandoned pump station, and cool green-smelling air rising from somewhere beneath it.' } },
  { text: 'Bronze rings stood along the road ahead, a whole line of them, each taller than a man and humming faintly in the still air. Far off beyond them, dust was rising: a convoy, many wagons, sweeping the road toward {o}.', moment: { kind: 'turning-point', framing: 'Humming bronze rings line the road, and a convoy is coming down it fast.' } },
  { text: 'A small brown bird landed on the road ahead, cocked its head at {N}, and flew a little way off to the left, away from the main road. It landed on a cairn. It waited. When nothing happened, it flew back, and did it again.', moment: { kind: 'free-time', framing: 'A small bird keeps leading off the main road and coming back, as if waiting for {N}.' } },
  { text: 'At the waystation that night an old salt trader sat across the fire from {N} and looked at {o} for a long while. “You’ve the look of somebody who’s been sent for,” he said at last. “Who were you, before the letter came?”', moment: { kind: 'free-time', framing: 'An old trader across the waystation fire has asked who {N} was before the summons came.' } },
];
const HOOKS_RESIDENT: Hook[] = [
  { text: 'Before breakfast two things arrived at once. Ilse, the new girl, had lost her way again and was standing in the wrong passage close to tears. And Tamsin, up from the kitchens, needed someone to cover the stores count for the guest wing — a week overdue — before noon. Both of them were looking at {N}.', moment: { kind: 'task', framing: 'A lost newcomer and an overdue duty, both waiting on {N} at once.' } },
  { text: 'A carter came in through the gate at midday with news from the roads: bronze rings standing where there had been none a month ago, and a convoy sweeping the south road. Travellers were being turned back. An expected arrival, he said, might be late.', moment: { kind: 'turning-point', framing: 'News from the road: rings, a convoy, and arrivals that may be delayed.' } },
  { text: 'The courtyard emptied after the noon bell, and for once nothing was waiting on {N}. Across the way, the doors of the Hall of Callings stood shut, as always. Evelyn, passing, glanced at them too, and then at {N}, and smiled.', moment: { kind: 'free-time', framing: 'A rare quiet hour in the courtyard, with the doors of the Hall of Callings shut across the way.' } },
  { text: 'Aldren stopped {N} in the east passage, outside the reserved room. He looked at the door, then at {o}. “The one who comes,” he said, “will be tired. Tired people need less than we think, and more.” He did not say who. He went on down the passage.', moment: { kind: 'task', framing: 'Aldren has spoken of “the one who comes” and walked on. The reserved room is right there.' } },
  { text: 'Toward evening the gate warden sent word that someone on the south road had been seen through the ash — one figure, perhaps two, a long way off and slow. It might be anyone. The lamps in the east passage were already lit.', moment: { kind: 'turning-point', framing: 'Figures on the south road, a long way off. The gate will open soon.' } },
];

const FREE_TIME = {
  road: [
    'A sheltered hollow off the road, a small fire, the summons safe in its oilcloth. Nothing needs doing until morning. The evening is {N}’s own.',
    'A dry barn at the edge of a waystation field, an hour of light left, nothing pressing. The time is {N}’s.',
  ],
  camp: [
    'The day’s arrivals are settled and the register is closed for the night. The courtyard lamps are lit. The evening is {N}’s.',
    'A rest day at the Academy: nobody lost, nothing broken, no one at the gate. The time is {N}’s own.',
  ],
  shared: [
    'The courtyard is quiet, the lamps are lit, and nothing is asked of {N} or {X} until morning. The evening is theirs.',
    'A free afternoon at the Academy: lessons in session, the halls shut, the oak casting a long shade. {N} and {X} have a few hours.',
  ],
};
const TASKS = {
  road: ['The next stretch: a long day across open ash before the hills. How {N} takes it is {N}’s to say.', 'Provisions are lower than they should be. There is a waystation a mile off the road, and daylight for one of two things.'],
  camp: ['Three arrivals are due and only two rooms are ready. The guest wing needs {N}.', 'The register has to be squared before the elders sit. Something in it does not add up.'],
  shared: ['The Academy has a shape and a set of customs, and only some of its doors are open. Where the day goes next is up to {N} and {X}.', 'Aldren has asked for them both. He is waiting by the oak.'],
};

const SHARED_AUTO = [
  'The day went by in the Academy’s ordinary rhythm — bells, meals, the scrape of chairs in the communal hall — and the two of them were part of it now, for better or worse. People had begun to nod to {N} in passing.',
  'Word of the new arrival had gone round the Academy the way word always does, and by evening people were finding small reasons to cross the courtyard. Most of them found a reason to look at {N} and {X}, together, and then a reason not to.',
  'Ilse attached herself to them for most of the morning, asking questions faster than anyone could answer them, and then vanished as suddenly as she had come, in the direction of the kitchens.',
  'The weather turned in the afternoon. Rain on the colonnades, the oak dripping, residents running with books held over their heads. The courtyard emptied and filled again as the shower passed.',
  'Evelyn brought two cups of something hot and herby out to the courtyard, set them down on the wall within reach of {N} and {X}, and went away again without a word, smiling to herself.',
];

const DAY_OPENERS = [
  'Morning came up pale over the ash, the sun a white coin behind the haze. The world was very quiet.',
  'The first bell rang across the Academy, and then the second, and the day began whether anyone was ready for it or not.',
  'Dawn was cold and windless. A thin new layer of ash had settled overnight on everything that had been left outside.',
  'A clear morning, rare and bright. The silver trees threw long blue shadows across the grey, and for an hour the world looked almost new.',
  'Mist lay in the low places at sunrise and burned off slowly. Somewhere a bird was trying the same four notes over and over.',
];
const RESPONSES = [
  'The world answered in its own time.',
  'What came of it was not quite what anyone expected.',
  'Things shifted, in the small ways first.',
  'The day took it, and went on from there.',
  'Somewhere, something took note.',
];

const CONVERGENCE: Record<string, string[]> = {
  dean: [
    'The road came up out of the last of the ash and there were the gates of the Academy: tall, old, iron-bound oak, standing open, lanterns already lit on either side though the light had not quite gone.',
    'Beyond them was a courtyard, and a great oak, and people — more people than {N} had seen in one place for days — crossing it with books and baskets as if nothing at all were unusual. A few of them glanced toward the gate. Most of them did not.',
    'One of them was coming toward the gate. A young woman, a lantern in one hand and a ring of keys at her belt, walking the way people walk in a place they know by heart. Unlike {N}, she looked as though she belonged here. She stopped a few paces inside the gate and waited.',
  ],
  tracy: [
    'The gate warden’s word had been brief, and Tracy had come at once, lantern in hand, through a courtyard that went on with its evening as if nothing were happening.',
    'The traveller stood just outside the gate. Grey to the knees with ash, a pack on his back, boots worn through at one heel. Younger than she had pictured. He had the stillness of someone who has walked a very long way and is not yet sure he has stopped.',
    'She could see the signs of the journey on him. She could not see what he carried. The register, the rooms, the people waiting inside — those were familiar. He was not. Tracy stopped a few paces inside the gate, the lantern light falling between them.',
  ],
};

const SCRIPTED = {
  'valley-before-rowan': {
    lines: {
      dean: [
        'The path left the last of the Academy’s gardens through a gap in an old wall, and then the land fell away and the Valley of Becoming lay open below: long grass, wildflowers, a stream catching the light, and at its heart a single oak so great that the whole valley seemed to have grown up around it.',
        'Aldren stopped at the edge where the path began to descend. Mara Vell stopped beside him, her arms folded. Tracy stood a step to {N}’s left, her lantern unlit in her hand.',
        'Down in the valley, beneath the oak, someone was waiting. Too far to see a face. A figure sitting at the foot of the trunk, quite still, as if they had been sitting there a long time and could sit there a long time more.',
        'Aldren said nothing. The tension of the whole long day sat in the air between them like held breath. The path ran down into the grass, toward the oak.',
      ],
      tracy: [
        'Tracy had never been shown this place. Beyond the gap in the old garden wall the land fell away, and the Valley of Becoming lay below in the late light: long grass, a stream, and the oak — so great that the valley seemed to have been made to hold it.',
        'Aldren had stopped at the top of the path. Mara stood with him. Dean stood a step to her right, grey still in the creases of his coat from the road.',
        'Beneath the oak someone was waiting, sitting quite still at the foot of the great trunk. Too far to see a face.',
        'Nobody spoke. The path ran down into the grass. Whatever this place was, the Academy had kept it from her until now.',
      ],
    },
    knowledge: 'At the edge of the Valley of Becoming. Someone is waiting beneath the oak.',
    framing: 'The Valley of Becoming lies open below, and beneath the great oak someone is waiting.',
    summary: '[checkpoint] At the edge of the Valley of Becoming, before Rowan.',
  },
};

const PEOPLE: Bank['people'] = {
  dean: [
    { name: 'Mara Vell', description: 'A veteran Road Warden in a grey coat, years on the roads guiding and protecting travellers.', hiddenMotive: 'Has never attended or worked for the Academy, yet is going home to it.' },
    { name: 'Hob Tarrant', description: 'An old salt trader who works the waystations, talkative and shrewd.', hiddenMotive: 'Sells news as well as salt, to anyone who pays.' },
    { name: 'Wren', description: 'A ferry-keeper’s daughter at Greyford, quick and wary.', hiddenMotive: 'Has seen the convoy stop at the ford at night.' },
  ],
  tracy: [
    { name: 'Ilse', description: 'A newcomer of fourteen with a letter from her village, forever turning the wrong way.', hiddenMotive: 'Keeps finding herself at the doors of the Hall of Callings.' },
    { name: 'Tamsin', description: 'The Academy’s cook: broad, cheerful, and the keeper of every rumour in the kitchens.', hiddenMotive: 'Knows which elders eat late and why.' },
  ],
};

const prepNouns = /\b(room|bed|linens?|sheets?|bread|soup|stew|tea|bath|water|fire|hearth|lamp|lantern|blanket|flowers?|map|candle|meal|food|towel|clothes)\b/gi;

export const ASHFALL_BANK: Bank = {
  world: { road: WORLD_ROAD, camp: WORLD_ACADEMY, shared: WORLD_SHARED },
  road: ROAD,
  hold: HOLD,
  near: NEAR,
  resident: RESIDENT,
  roadside: ROADSIDE,
  nearHome: NEAR_HOME,
  nearHomeLine: 'The day’s errands ran through {PLACE}',
  openings: OPENINGS,
  openingFact: OPENING_FACT,
  openingFraming: OPENING_FRAMING,
  reflect: REFLECT,
  hooksRoad: HOOKS_ROAD,
  hooksResident: HOOKS_RESIDENT,
  freeTime: FREE_TIME,
  tasks: TASKS,
  sharedAuto: SHARED_AUTO,
  dayOpeners: DAY_OPENERS,
  responses: RESPONSES,
  convergence: CONVERGENCE,
  convergenceEvents: {
    knowledge: 'The traveller has reached the Academy gates.',
    resolveObjectives: ['reach the academy', 'prepare for the arrivals'],
    relationNote: 'First meeting at the Academy gates.',
    framing: 'The traveller and the Arrival Steward, a few paces apart at the Academy gates. Neither has spoken.',
    summary: '[shared] The roads met at the Academy gates.',
  },
  // What Tracy prepared in the days before shapes what greets Dean (perceivable things only, never her thoughts).
  convergenceExtra: (input, pov) => {
    const out: string[] = [];
    const tracyFacts = Object.entries(input.visibleFacts).flatMap(([, facts]) => facts).filter((f) => f.includes('Prepared for the arrival:'));
    const nouns = [...new Set(tracyFacts.join(' ').match(prepNouns)?.map((n) => n.toLowerCase()) ?? [])].slice(0, 4);
    if (tracyFacts.length)
      out.push(
        pov.id === 'tracy'
          ? `Everything she had readied in the days before was waiting behind her: ${nouns.length ? nouns.join(', ') : 'the room at the end of the east passage'}, and the lamps in the east passage burning.`
          : `Afterwards ${pov.name} would find that someone had made ready for ${P(pov.id).o} before ${P(pov.id).s} ever arrived: ${nouns.length ? nouns.join(', ') : 'a room at the end of a lamplit passage'}. Small things. They were not nothing.`,
      );
    if (input.knownPeople.some((p) => p.name === 'Mara Vell'))
      out.push('Behind the traveller, Mara Vell had stopped in the gateway. From the steps of the Hall of Elders an old man was coming down toward her, unhurried, his hands held out. “Mara,” said Aldren. “Welcome home.”');
    return out;
  },
  scripted: SCRIPTED,
  milestoneBeats: [
    { id: 'tour-complete', intent: /\b(tour|show|around|courtyard|quarters|guest|room|library|reading|kitchens?|dining|communal|garden|customs?|introduc\w*)\b/i, text: 'By the time the bells rang for the evening meal they had walked the whole of the public Academy: the reception hall and its register, the courtyard and the oak, the guest wing, the communal hall, the reading rooms. The doors to the inner halls stayed shut. Beyond them, the Academy kept its own counsel.', knowledge: 'Walked the public Academy. The doors to the inner halls stayed shut.' },
    { id: 'missing-chair', intent: /\b(elders?|hall|chairs?|council|aldren|seat)\b/i, text: 'In the Hall of Elders the chairs stood in a long crescent of dark carved wood, each one different, each one old. And one place in the crescent was empty — not a chair pushed back, but no chair at all, the stone beneath it paler than the floor around it, as if something had stood there for a very long time and been taken away. No one in the hall looked at the gap. Everyone was careful not to.', knowledge: 'In the Hall of Elders, one chair is missing from the crescent. The stone beneath is paler.' },
    { id: 'hall-of-callings', intent: /\b(callings?|follow|aldren|hall|go|lead|enter|doors?)\b/i, text: 'Aldren led them across the courtyard to the doors that had been shut every day, and opened them. Inside, the Hall of Callings was long and high and full of slanting light, and along its walls hung objects that had nothing in common but their age: a shepherd’s crook, a loom, a blacksmith’s hammer, a lute with no strings. Each of them had a name carved beneath it. Aldren walked slowly, and let them look.', knowledge: 'Aldren opened the Hall of Callings: old tools and instruments along the walls, each with a name carved beneath.' },
    { id: 'valley-of-becoming', intent: /\b(valley|oak|laugh\w*|walk\w*|down|enter|go|approach\w*|rowan|tree)\b/i, text: 'The path ran down through the long grass, and the valley closed around them, warm and green and humming with bees. Beneath the great oak the waiting figure looked up. Close to, it was a person of no particular age, sitting with their back against the trunk as if it were an old friend, watching {N} come with an expression of great and patient interest.', knowledge: 'Beneath the great oak in the Valley of Becoming, someone called Rowan was waiting.', npc: { name: 'Rowan', description: 'Someone waiting beneath the oak in the Valley of Becoming, of no particular age, patient and watchful.' } },
    { id: 'tracy-calling', intent: /\b(calling|my own|journal|study|train\w*|learn\w*|practi[cs]e|gift|power|magic|chosen)\b/i, text: 'Something in the work answered. It was small — a door that opened when it should have stuck, a word in an old book that would not stop catching the eye, the way the oak’s leaves turned when {N} passed beneath them — but it was there, and it was not borrowed from anyone else.', knowledge: 'Something answered: a small sign of a calling of her own.' },
    { id: 'mark-meaning', intent: /\b(mark|leaf|leaves|staff|three|sprig|seal)\b/i, text: 'For a moment the three-leaf mark was not a mark at all but a shape that meant something, the way a word in a half-learned language suddenly means something. Then the moment passed. But the meaning stayed, at the edge of things, waiting to be read properly.', knowledge: 'The three-leaf mark began, for a moment, to mean something.' },
    { id: 'lineage-revealed', intent: /\b(lineage|ancestors?|bloodline|keepers?|druids?|archive|records?|history|nomads?)\b/i, text: 'The old record lay open between them, and the names in it ran back further than the Academy’s own founding, and the last of them was a name that someone had tried, and failed, to scrape away.', knowledge: 'An old record of the lost lineage, with a name someone tried to scrape away.' },
  ],
  closenessFallback: 'Whatever passed between them in that moment belonged to the two of them alone. Around them the courtyard went on with its evening, the lamplighters on their rounds, the oak full of settling birds.',
  leadLine: 'People gathered round, the way people do when someone at the Academy takes a thing in hand. What followed took the rest of the morning, and when it was done the work had a shape it had not had before.',
  leadFact: 'Organised the work at hand.',
  buildLine: 'The work went the way work goes: slowly at first, then all at once. Tools borrowed from the groundskeeper, a ladder that was too short, a great deal of patience. By evening it was done, and it would hold.',
  buildFact: 'Mended and built what was needed.',
  signal: {
    intent: /\b(send word|send a (?:letter|message|note)|write (?:a letter|to)|letter to|message to|a note for)\b/i,
    kind: 'traveler',
    line: () => 'The message went off with the next Road Warden heading that way, folded small and sealed. Whether it would arrive, and when, was out of anyone’s hands now.',
    fact: (q) => (q ? `Sent word by Road Warden: “${q.slice(0, 120)}”` : 'Sent word by Road Warden.'),
    perceivable: (q) => (q ? `A Road Warden came in with a folded note, sealed and a little grey with ash: “${q.slice(0, 200)}”` : 'A Road Warden came in with a folded note, sealed and a little grey with ash.'),
  },
  finds: [
    { key: 'dried-berries', name: 'Dried berries', category: 'food', unit: 'handfuls', delta: 2, reason: 'Found in a forgotten crock' },
    { key: 'clean-water', name: 'Clean water', category: 'water', unit: 'skins', delta: 1, reason: 'Drawn from a covered cistern' },
    { key: 'ash-scarf', name: 'Ash-cloth scarf', category: 'equipment', unit: '', delta: 1, reason: 'Left on a hook by some earlier traveller' },
    { key: 'herbs', name: 'Bundle of healing herbs', category: 'medical', unit: '', delta: 1, reason: 'Hung up to dry and never collected' },
  ],
  foodKey: { key: 'provisions', name: 'Travelling provisions', unit: 'days' },
  rest: {
    road: { text: 'Night came down cold and enormous over the Ashfall. Near midnight, far down the road, a line of lanterns moved steadily through the dark — wagons, many of them — and the faint hum of bronze carried on the wind. They did not come this way.', clue: 'A convoy moving by night with lanterns, and the hum of bronze on the wind.' },
    camp: { text: 'Night settled over the Academy. The lamps in the east passage burned on, as Aldren had asked. Once, very late, footsteps crossed the courtyard below the window, slow and unhurried, and stopped, and went on.', clue: null },
  },
  discoveries: [
    {
      ctx: 'road',
      intent: /\b(beneath|below|under\w*|down|descend\w*|stairs?|hatch|cellar|investigat\w*|explor\w*|inside|search\w*|look\w*|air|chamber)\b/i,
      requiresKnown: 'The pump station',
      place: { name: 'The Chamber', description: 'A concealed chamber beneath the pump station, older than anything above it.', kind: 'landmark' },
      text: 'Beneath the pump station, behind a rusted panel that gave at a touch, steps went down into the dark — old steps, much older than the pipes above them, worn hollow in the middle. At the bottom was a chamber of fitted stone, roots growing through its walls. In the centre, on a plinth carved with three leaves on a single stem, stood a staff of living wood. As {N} came near, the smallest of its buds unfolded into a leaf.',
      fact: 'Beneath the pump station: the Chamber, and a living staff on a plinth carved with three leaves. It responded when I came near.',
    },
  ],
  track: { intent: prepNouns, prefix: 'Prepared for the arrival:' },
  headingTravel: /\b(academy|summons|reach)\b/,
  residentJoins: false,
  people: PEOPLE,
  parts: {
    A: ['The hours went by,', 'Afternoon drew slowly toward evening,', 'The day wore on,', 'By the time the light began to go,', 'Toward the middle of the day,', 'For a long while nothing happened,', 'The morning stretched out long and slow,', 'Evening came early under a low sky,'],
    B: ['with ash drifting down soft as feathers', 'with a hawk turning slow circles overhead', 'with clouds piling up in the west', 'with the bells of somewhere far off ringing the hour', 'with a small brown bird hopping along a wall', 'with the smell of woodsmoke on the air', 'with rain threatening and never quite arriving', 'with the sun a pale coin behind the haze'],
    C: ['and the world kept its own counsel', 'and the light moved slowly across the stones', 'and nothing, for once, went wrong', 'and the quiet held', 'and the ordinary work of the day got done', 'and the wind dropped to nothing', 'and the shadows lengthened', 'and the world, for a while, asked nothing'],
    D: ['.', ', which was its own kind of mercy.', ', and that was enough.', ' until the dark came on.', ', though not for long.', ', the way it seldom did.'],
  },
  echoWeave: (kind, facts, pov: Who) =>
    kind === 'resident'
      ? `Tucked into the back of the register was a folded sheet in Aldren’s hand: the arrival note for the reserved room. It was short. “We know little,” it began, and then, lower down: ${facts.map((f) => `“${f}”`).join(' And beneath that: ')} There was no name anywhere on it. ${pov.name} read it through once, and then folded it and put it back exactly where it had been.`
      : `The Road Warden at the waystation had come down from the Academy only a week before, and she talked while she mended her boots. “They’ve a new steward on the gate there, keeps the register. Young.” She bit off a thread. “Heard tell ${facts.map((f) => f.charAt(0).toLowerCase() + f.slice(1).replace(/\.$/, '')).join(', and that ')}.” She did not say the steward’s name, and nobody asked it.`,
  deliveryWeave: (kind, perceivable, pov: Who) => {
    if (kind === 'traveler') return `${perceivable} The news went round the Academy faster than anyone could have carried it.`;
    return `There was something else, too, that day. ${perceivable}`;
  },
};
