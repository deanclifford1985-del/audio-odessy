// Deterministic mock Story Master. Same input → same output, so tests and local play are reproducible
// without an API key. It reads simple intents from the reader's words, carries the story forward on its
// own between decisions (following each character's heading), writes to the requested length, and tells
// shared scenes separately through each character's eyes — exactly the contract the real provider follows.
import { hash32 } from '../shared/ids';
import type { StoryMasterInput, StoryMasterOutput } from '../shared/types';
import type { StoryMaster } from './provider';

type Pron = { s: string; o: string; p: string; S: string; P: string };
const HE: Pron = { s: 'he', o: 'him', p: 'his', S: 'He', P: 'His' };
const SHE: Pron = { s: 'she', o: 'her', p: 'her', S: 'She', P: 'Her' };
const THEY: Pron = { s: 'they', o: 'them', p: 'their', S: 'They', P: 'Their' };
const pron = (id: string) => (id === 'dean' ? HE : id === 'tracy' ? SHE : THEY);

type Who = { id: string; name: string };
/** {N} name · {s}{o}{p}{S}{P} pronouns · {X} the other character's name (shared scenes). */
function fill(t: string, who: Who, other?: Who) {
  const P = pron(who.id);
  return t
    .replace(/\{N\}/g, who.name)
    .replace(/\{X\}/g, other?.name ?? 'the others')
    .replace(/\{S\}/g, P.S)
    .replace(/\{P\}/g, P.P)
    .replace(/\{s\}/g, P.s)
    .replace(/\{o\}/g, P.o)
    .replace(/\{p\}/g, P.p);
}
const words = (t: string) => (t.match(/\S+/g) ?? []).length;
const keyOf = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);

// Connective paragraphs assembled from parts (6 × 6 × 6), for when every stock paragraph has been used.
const PART_A = ['The hours went by the way hours do now,', 'Afternoon slid slowly into evening,', 'The day wore on without asking permission,', 'By the time the light began to go,', 'Somewhere around the middle of the day,', 'For a long while nothing happened,', 'The morning stretched out long and slow,', 'Evening came early under a low sky,'];
const PART_B = ['with the wind combing the long grass', 'with a hawk turning slow circles over the fields', 'with clouds piling up in the west and thinking better of it', 'with nothing to hear but {p} own breathing', 'with a line of crows watching from a dead wire', 'with the smell of dust and wild fennel on the air', 'with rain threatening and never quite arriving', 'with the sun warm on the back of {p} neck'];
const PART_C = ['and {N} kept {p} own counsel', 'and {N} let {p} thoughts go wherever they wanted', 'and nothing, for once, went wrong', 'and {N} found {s} did not mind the quiet', 'and the work of the day slowly got done', 'and {N} filed it all away to think about later', 'and {N} was glad of the stillness', 'and the world, for a while, asked nothing'];
const PART_D = ['.', ', which was its own kind of mercy.', ', and that was enough.', ' until the dark came on.', ', though not for long.', ', the way it seldom did anymore.'];
const pick = <T,>(arr: T[], seed: number, salt = 0) => arr[(seed + salt * 7919) % arr.length];

// ───────────────────────── Prose banks ─────────────────────────

const WORLD = [
  'The wind changed in the night and brought the smell of rain from somewhere a long way off, a cold green smell that got into everything. By morning the sky had cleared again, but {N} kept catching it on the air all day, like a word on the tip of the tongue.',
  'A dog barked once, far off, and then thought better of it. The silence that came after was the old one, the post-war one, the silence of a world that had stopped expecting anyone to answer.',
  'Somewhere a windmill was still turning, its vanes squealing on every pass. {N} could hear it long before {s} saw it, and long after: a small, stubborn machine doing the one thing it was built for, for no one at all.',
  'The fields had gone to seed in long, bleached waves, and the wind moved over them the way a hand moves over the back of an animal. Here and there a fence post leaned out of the grass, holding up nothing.',
  'There was a kind of beauty in the ruin that {N} did not want to admit to. Morning glory had swallowed a gas station whole. A heron stood in what had been a parking lot, perfectly still, as if it had been waiting there for years for someone to notice.',
  'The roads were full of small, sad evidence: a child\u2019s shoe, a suitcase burst open in a ditch, a hand-painted sign that just said SORRY. {N} stopped reading the signs after the first few days. There were too many of them, and they all said the same thing.',
  'It rained in the afternoon, a soft steady rain that did not seem in any hurry to stop. Water ran in the gutters of empty streets and pooled in the craters, and the whole world smelled briefly of something it had forgotten it used to be.',
  'The stars at night were so thick they looked like weather. {N} lay on {p} back and watched them for a long time, and thought that nobody alive had seen a sky like this for a hundred years, and that this, at least, the war had given back.',
  'A herd of horses, wild now, crossed the road ahead in a long, unhurried line. The last of them stopped to look at {N} for a moment with an expression of mild disapproval, then followed the others into the trees.',
  'There were crows on the power lines, hundreds of them, and they rose all at once when {N} passed below, wheeling and shouting, and settled again behind {o} as if nothing had happened. They seemed to be the only ones who had kept the world\u2019s old habits.',
  'The weather turned in the afternoon, the way it does now that no one is watching it: clouds came up fast from the west, heavy and bruise-coloured, and for an hour the rain fell straight down and hissed on the hot asphalt. Afterwards everything smelled of wet dust and green things, and the world looked rinsed and new and a little unsure of itself.',
  'Nature had not waited politely for anyone to come back. Vines had climbed the telephone poles and hung from the wires in long green curtains. A young oak had split a parking lot down the middle. Deer grazed on what had been a golf course, lifting their heads without much fear to watch {N} pass, then going back to their grass.',
  'There were reminders everywhere of the war that had ended the old world — a burnt-out drone tangled in a hedgerow like a dead hawk, a line of scorched craters marching across a field, a billboard with its screen punched black. {N} learned to stop looking at them directly. They were not going anywhere, and neither, it seemed, was the quiet.',
  'The light at the end of the day was the colour of honey and went on for a long time. {N} had forgotten that about evenings — how slowly they came, how the shadows stretched out long and blue across the fields and the first stars came out one at a time as if someone were lighting them by hand.',
  'Insects sang in the long grass, more of them than {N} remembered there ever being. Without traffic and engines and the constant hum of the old world, every small sound carried: the click of beetles, a fox barking somewhere, the creak of a gate swinging on one hinge a quarter-mile off.',
  'Not all the machines had stopped. Twice that day {N} heard something — a high, thin whine at the edge of hearing, there and then gone — and both times the birds went quiet for a moment before they started again. Whatever it was never came close enough to see. {S} did not go looking for it.',
];

const ROAD = [
  'He made good time across a stretch of open prairie, the grass to his knees and the sky enormous in every direction. By midday the bunker hills were a blue line behind him; by evening they were gone, and the only things on the horizon were clouds.',
  'The highway had buckled in long, slow waves, as if the earth had shrugged. {N} walked the crown of it, where the concrete was driest, and counted mile markers until the counting stopped meaning anything and became just a rhythm, like breathing.',
  'An old railway line ran beside the road for most of the day, and {N} walked the ties for a while for the change of it, stepping from one to the next. The rails were orange with rust. Somewhere ahead, they promised, there had once been somewhere worth going.',
  'The morning was all river: a long walk along a flooded valley, wading where the road went under, the water cold enough to make {o} gasp. By noon {s} was soaked to the waist and laughing at {p}self, which was a thing {s} had not done in a long time.',
  'The road unspooled ahead, patient and broken. {N} walked it through the long middle of the day, past cars sunk to their hubs in grass, past a billboard advertising a future nobody had gotten to have. The pack settled into the old ache between {p} shoulders. One foot, then the other. The miles did not care how {s} felt about them.',
  'They kept to the shoulder where the asphalt held and to the fields where it didn’t. Twice {N} stopped to listen to a sound that turned out to be wind. The third time it was not wind, only a deer, crashing away through the brush, and {s} laughed out loud at how hard {p} heart was beating.',
  'The day’s walking took {o} through a dead town — a single main street, a feed store, a church, a diner with its booths still neatly set. {N} did not go in. There was something about the tidiness of it, the plates waiting on the tables, that felt like walking through someone else’s held breath.',
  'Most of the day was nothing — which is to say, it was everything: a creek to ford, a fence to climb, a hill that turned out to have another hill behind it. {N} found a rhythm by mid-afternoon and kept it, the way you keep a song going in your head so you don’t have to listen to your feet.',
];

const HOLD = [
  'A ridge of fallen pylons had come down across the road like dominoes, tangled in their own cable, and there was no getting through. {N} spent the afternoon finding a way round and the evening admitting that the way round had cost {o} most of a day.',
  'The town ahead had walls now \u2014 car bodies and scrap stacked two high across the main street \u2014 and someone behind them had a rifle and no interest in conversation. {N} went the long way, through the river bottoms, and lost the rest of the light doing it.',
  'The bridge at the river was gone — not fallen, but cut, its middle span dropped neatly into the water as if someone had wanted to make a point. {N} walked the bank for most of the afternoon looking for a crossing and found only a long, wasted detour west. By evening {s} was further from where {s} wanted to be than {s} had been that morning.',
  'A storm came in hard from the north and did not let up for a day and a half. {N} sat it out in the cab of an overturned truck, listening to the rain drum on the steel and watching the road ahead turn into a river. There was nothing to do but wait, and eat a little less than {s} wanted to, and wait some more.',
  'The highway ahead ran straight into a sprawl of wreckage — a convoy, military, long dead, but with something among the burnt-out vehicles still turning slowly on its mount, tracking the wind. {N} watched it for an hour from a ditch and then went the long way round, through two miles of briars, and lost most of the day doing it.',
  '{N} turned an ankle on a loose slab of concrete coming down a culvert, and that was the end of walking for a while. It swelled overnight to the size of a fist. {S} bound it tight, cursed it thoroughly, and made what progress {s} could in short, careful stretches, watching the miles refuse to shrink.',
];

const NEAR = [
  'Late in the day {N} came over a rise and stopped dead. Far off to the north-east, standing against the sky like a row of giants, were the pylons — dozens of them, marching up a valley with their cables slack between them. {S} had never seen them before. {S} knew exactly what they meant.',
];

const CAMP = [
  'The women had started a kind of school in the evenings: whoever knew something taught it to whoever didn\u2019t. Knots one night, stars the next, how to splint a finger. Tracy sat at the back and learned to tell north from the moss on the pylons.',
  'Laundry day was a festival. Every line in the camp was strung with clothes, and the women worked in the stream in a long laughing chain, and for an afternoon it was possible to forget that the world had ended.',
  'They found a working bicycle in the dead town, and for a week it was the most important object in the valley. Nadia rode it up and down the track until the chain came off, and then Marisol fixed it, and then everyone wanted a turn.',
  'The first real argument came on the eighth day, about water and who had used too much of it, and it ran hot for an hour before Tracy stepped into the middle of it. She did not raise her voice. She did not need to.',
  'By the third day the camp had a shape to it. The tents went up in a loose ring around the fire pit; the water barrels lined up along the shady side of the bunker wall; someone, without being asked, had built a little table out of a door and two sawhorses, and it had immediately become the place where every argument happened.',
  'Marisol’s crew got the old pumphouse to cough and shudder and finally run, and when the first brown gush of water came out of the pipe and then, slowly, ran clear, the whole camp cheered like it was a holiday. Tracy stood at the back of the crowd and let herself smile for a long time.',
  'The children found the orchard first. They came back with their shirts held out in front of them like baskets, full of small, hard, sour apples, and the adults pretended to scold them and then ate every single one. That night there was something like a party around the fire — thin, tired, and real.',
  'A scouting party went out to the dead town at the end of the valley and came back with half of what they had hoped for and twice the stories. Tracy listened to all of it, sorting the useful from the frightened, and quietly moved two names from the list of people she trusted with a scouting run to the list of people she did not.',
  'The garden was Tracy’s idea and everybody’s work. They turned the soil behind the bunker with shovels and pry bars and their bare hands, and planted the seed stock that had sat sealed in the bunker’s lowest locker for a year. Nobody said aloud what it meant to plant something you would have to stay to harvest. Nobody needed to.',
];

const ROADSIDE = [
  { name: 'Mile-Marker Chapel', description: 'A white clapboard chapel with its steeple fallen into the churchyard.', kind: 'ruin' as const },
  { name: 'Harlan’s Feed & Seed', description: 'A farm supply store, doors chained, roof intact.', kind: 'ruin' as const },
  { name: 'The Drowned Overpass', description: 'A highway overpass standing in a lake that was once a cloverleaf.', kind: 'landmark' as const },
  { name: 'Dry Creek Bridge', description: 'A narrow iron bridge over a creek bed gone to stones.', kind: 'road' as const },
  { name: 'Cottonwood Camp', description: 'Smoke from cookfires among the cottonwoods by a creek — people.', kind: 'settlement' as const },
  { name: 'Signal Hill Relay', description: 'A lattice radio tower on a bald hill, its red lamp long dark.', kind: 'landmark' as const },
  { name: 'The Long Convoy', description: 'A mile of burnt-out military vehicles along the interstate.', kind: 'ruin' as const },
  { name: 'Pylon Valley Road', description: 'The last road north-east, under a march of dead power pylons.', kind: 'road' as const },
];
const NEAR_HOME = [
  { name: 'The Pylon Ridge', description: 'A ridge of dead power pylons above the bunker, with a view of the whole valley.', kind: 'landmark' as const },
  { name: 'Orchard Row', description: 'An abandoned orchard, the trees grown wild and heavy with small hard fruit.', kind: 'wild' as const },
  { name: 'The Pumphouse', description: 'A brick pumphouse by the reservoir, machinery silent.', kind: 'ruin' as const },
  { name: 'Valley Market', description: 'A strip of shuttered shops at the edge of a dead town.', kind: 'ruin' as const },
];
const OPENINGS: Record<string, string[]> = {
  dean: [
    'The door of Bunker 499 did not open so much as surrender. It ground along its track with a sound like a long-held breath let go, and the light that came through the gap was so white and so wide that Dean had to put his arm across his eyes and stand there, swaying, while the world remembered him.',
    'When he could look, there was a hillside. Grass had come up through the gravel apron and gone to seed. A fence line staggered down toward a road he half recognised, its asphalt split by thistle. Somewhere below, a bird he could not name was arguing with the morning. Nothing hummed. Nothing watched. Or nothing he could see.',
    'The envelope had been waiting in his locker when the release cycle started: heavy paper, a wax seal he did not recognise, his name typed on the front as if someone had known for a long time that it would be his. Inside, a single line and a set of coordinates. PROCEED TO BUNKER 412. No signature. No reason. He had read it a dozen times in the last hour of the countdown, looking for the part he must have missed.',
    'Twenty-three years old, a year of rations behind him and a hundred miles of road ahead, and somebody he had never met had already decided where he was going. He did not know whether that made him feel safer or less so.',
    'Dean folded the order into his breast pocket, shouldered the pack, checked the radio’s crank, and started down the hill.',
  ],
  tracy: [
    'The others let Tracy go first. No one said so; they simply stopped, there at the foot of the last stair, and waited, the way people wait for the one they have already decided to follow. Most of them were older than her. None of them seemed to remember that anymore.',
    'Bunker 412 opened onto a valley strung with dead power pylons, their cables slack as old harp strings. The air smelled of cut stone and wet clover. Tracy stepped out into it and felt the sun on the backs of her hands like a stranger’s warm touch — startling, and then, all at once, not.',
    'Behind her came the women of 412, blinking and laughing and holding on to each other, and behind them, slower on the stairs, the two elders. Abe carried the radio case against his chest like a sleeping child. Elias carried nothing at all, and watched the sky as if he expected it to say something.',
    'Every one of them could have recited the Instruction from memory. They had read it aloud every Sunday for a year, under the fluorescent lights: after the world reopens, a traveller will come to this bunker, a leader and a protector, to help begin humanity’s next chapter. A promise with no name on it and no date. Tracy had never decided whether it comforted her.',
    'She turned to face them. Nineteen years old, and thirty faces waiting on her first word in the daylight. Whatever happened next, it would begin with what she told them now.',
  ],
  other: [
    'The hatch gave with a shriek of rust, and {N} climbed up into a morning that had gone on without anyone to see it. The rail yard lay silent in every direction, the rails furred with rust, the signal lamps blind. A year of rations had carried {o} this far. What came next was {p} to decide.',
    'Wind moved through the weeds between the tracks. Far off, something metal turned slowly in the breeze, catching the light and letting it go, catching it and letting it go, like a signal no one was sending.',
    '{N} sat on the lip of the hatch for a long while with {p} boots dangling over the dark, listening. Birds. Wind. The tick of the sun warming old steel. No engines. No voices.',
  ],
};

const REFLECT: Record<string, string[]> = {
  dean: [
    'He caught himself, more than once, rehearsing what he would say at 412. Hello, I was told to come here. Hello, I don\u2019t know why I\u2019m here either. Each version sounded worse than the last, and he gave up and just walked.',
    'He thought about the others from 499, scattering in their own directions, carrying their own sealed envelopes or none at all. He wondered whether any of them had been told where to go, or whether he was the only one who had been chosen. He was not sure which answer frightened him more.',
    'It was strange to be alone after a year of never being alone. In the bunker there had always been a cough in the next bunk, a radio, a card game. Out here his own footsteps were the loudest thing for miles, and he started, after a while, to hum just to have company.',
    'His feet hurt, his shoulders hurt, and he had blisters on top of blisters. None of it bothered him as much as the paper in his pocket. It was so light. It weighed more than everything else he carried.',
    'At night he took the order out and read it again by the last of the light. PROCEED TO BUNKER 412. Somebody had chosen those words. Somebody had chosen him. He turned the possibilities over the way you turn a stone in your pocket — a clerical accident, a test, a trap, a favour — and fell asleep without deciding.',
    'Underground, the distance had been a number on a page. Out here it was hills and creeks and the ache in his left heel, and the number did not seem to get smaller as fast as it should. He made himself stop doing the arithmetic. One day. Then the next one.',
    'He wondered who would be waiting at 412, and whether they would be glad to see him, and what he was supposed to do when he got there. The order did not say. It was, he was beginning to think, the kind of silence that was itself a message.',
  ],
  tracy: [
    'Some mornings Tracy woke before anyone else and lay still for a minute in the grey light, listening to thirty people breathe. It was the only minute of the day that was hers. She had learned to make it last.',
    'She was nineteen. She did not let herself think about that often. When she did, it came as a kind of vertigo: all these women, most of them older than her, and every one of them looking to her, and no one at all for her to look to.',
    'The women had started bringing her things: the first wild strawberries, a carved wooden spoon, a sprig of something that smelled of lemons. Small offerings. She thanked every one of them and felt each one land on her shoulders like a stone.',
    'Abe hummed while he worked the radio, the same three notes over and over, and Tracy had come to find it more comforting than any words. As long as Abe was humming, the world was still listening for something.',
    'At night, when the camp was finally quiet, Tracy let herself think about the Instruction the way she never did in front of the others. A traveller. A leader. As if they did not have one. As if the year underground had only been a waiting room. She was ashamed of the thought, and she thought it anyway.',
    'Leading had always looked easier from the outside. Inside, it was a hundred small decisions a day, each one carrying a little weight that never quite set down: who slept where, who ate first, whose argument she would settle and whose she would let burn out on its own. She carried it. Somebody had to.',
    'Elias found her by the fire late, and sat without speaking for a long time. “When he comes,” he said at last, “if he comes — you will still be the one they look to. Remember that.” She did not ask him how he knew she had been wondering.',
  ],
  other: ['{N} thought about the bunker more than {s} expected to. Out here every horizon was a question. {S} was beginning, slowly, to like questions.'],
};

type Moment = { kind: 'free-time' | 'task' | 'turning-point'; framing: string };
type Hook = { text: string; moment: Moment };
const HOOKS_ROAD: Hook[] = [
  { text: 'Ruth Calder watched {N} across the fire for a long while before she spoke. \u201cSo,\u201d she said at last, poking the embers with a stick. \u201cWho were you, before all this?\u201d', moment: { kind: 'free-time', framing: 'Across the fire, Ruth has asked {N} who {s} was before all this. The night is long and quiet.' } },
  { text: 'At dusk {N} saw smoke rising from a stand of trees off the road — a cookfire, unmistakably, and the faint sound of voices. Company, maybe. Or trouble. Or both.', moment: { kind: 'turning-point', framing: 'Strangers by a cookfire, a hundred yards off the road. They haven’t seen {N} yet.' } },
  { text: 'The road forked at a rusted sign with both arms shot away. One branch climbed toward the hills, where the going would be slow but quiet. The other ran straight and fast through the ruins of a town. {N} stood at the fork a long time.', moment: { kind: 'task', framing: 'The road forks: slow hills or a fast run through a dead town. Tomorrow’s miles start here.' } },
  { text: 'The storm that had been building all afternoon broke at once, and the road became a river. {N} found the shell of a farmhouse and got inside as the hail started.', moment: { kind: 'turning-point', framing: 'A storm has {N} pinned in a ruined farmhouse, with night coming and the creek rising.' } },
  { text: 'Something moved along the ridgeline to the east — too steady for an animal, too low for a person — pacing {N} for a quarter of a mile before it slid out of sight behind the trees.', moment: { kind: 'turning-point', framing: 'A machine is moving on the ridge, keeping pace. It hasn’t come closer. Yet.' } },
];
const HOOKS_CAMP: Hook[] = [
  { text: 'Nadia dropped down beside {N} at the fire, knees to her chin. \u201cWhat do we actually know about him?\u201d she said quietly. \u201cThe traveller. Really know.\u201d Across the camp, the elders\u2019 tin box sat locked on its shelf, where it had sat all year.', moment: { kind: 'task', framing: 'Nadia wants to know what anyone really knows about the traveller. The elders keep the annex locked away.' } },
  { text: 'A lookout came running down from the ridge just before dark: strangers on the valley road, three of them, with a handcart. They had seen the camp’s smoke. They were coming up.', moment: { kind: 'turning-point', framing: 'Three strangers with a handcart are climbing toward the camp. Every woman is looking at {N}.' } },
  { text: 'The reservoir pump coughed, sputtered, and stopped. Marisol came up from the pumphouse with grease to her elbows and a face that said everything before she spoke: without the part, they had three days of clean water.', moment: { kind: 'turning-point', framing: 'The pump has failed. Three days of clean water left, and a camp that doesn’t know it yet.' } },
  { text: 'When the stores were counted that night, they came up short. Not by much. Enough. Somebody in the camp had been taking a little extra.', moment: { kind: 'task', framing: 'The stores are short and someone in camp is taking extra. It’s {N}’s to handle.' } },
  { text: 'Abe called {N} over to the radio table late, his old face lit green by the dial. “There’s something on the low band,” he said. “Not a voice. Something that answers when you call it.”', moment: { kind: 'turning-point', framing: 'Something is answering on the low band, and Abe won’t meet {N}’s eyes.' } },
];
const FREE_TIME: Record<'road' | 'camp' | 'shared', string[]> = {
  road: [
    '{N} has made camp in the shell of an old chapel. The fire is lit and the road can wait until morning. The evening is {p}.',
    'A quiet stretch: a dry barn, a full canteen, an hour of light left. Nothing needs doing. The time is {N}’s own.',
  ],
  camp: [
    'The work is done for the day. The fire is lit, the watch is set, the women have scattered to their own evenings. The night is {N}’s.',
    'A rest day. Nothing is broken, nobody is hurt, and for once nobody needs {N}. The valley is right there.',
  ],
  shared: [
    'Camp is quiet. The others are asleep or on watch, and the fire has burned low between {N} and {X}. The night is theirs to spend.',
    'A free afternoon in a dead town: nobody hunting, nobody hurt, nothing on fire. {N} and {X} have a few hours to themselves.',
  ],
};
const TASKS: Record<'road' | 'camp' | 'shared', string[]> = {
  road: ['The next leg: twenty miles of broken highway before the river crossing. How {N} takes it is up to {o}.', 'Supplies are thin. There’s a town a mile off the road, and daylight for one of them: miles or a search.'],
  camp: ['The tents won’t last the first real storm. The camp needs a proper shelter, and {N} has to get it built.', 'The valley needs scouting before anyone strays far. {N} has to decide who goes, and where.'],
  shared: ['The group needs to decide where to go. {N} and {X} have the maps spread out between them.', 'The road ahead runs through a dead town. Thirty people need to get through it safely.'],
};

const SHARED_AUTO = [
  'They walked the edge of the camp together in the evening, not saying much. {N} learned more about {X} in that hour than in a day of talk: where {X}\u2019s eyes went first, what {X} checked twice, who {X} stopped to speak to.',
  'There was work, and they did it: a latrine to dig, a fence to mend, a roster that had to change now that there was one more mouth and one more pair of hands. {N} found {X} easy to work beside, which was its own kind of problem.',
  'Late in the day a squabble broke out among the younger women about who was on watch, and {N} watched {X} settle it with a few quiet words. Afterwards their eyes met over the fire and something passed between them that neither of them chose to name.',
  'They argued, once, properly, about the river crossing, and to {N}\u2019s surprise it cleared the air like a storm. By the end of it they had a better plan than either of them had started with, and a grudging respect that neither said out loud.',
  '{X} had a way of speaking softly that made people lean in to hear. {N} noticed it, and noticed {s} was leaning in too, and did not like that at all.',
  'They talked late, the two of them, over a map neither trusted. {N} did not say the half of what {s} was thinking. Neither, {s} suspected, did {X}. It was a start.',
  'In the morning {N} watched {X} move through the camp, watched how people looked when {X} passed, and filed it away the way you file away the lie of the land before a long walk.',
  'There were practical things to settle, and they settled them: where to sleep, what to share, who could be trusted with what. Under it ran something quieter that neither of them named.',
];

const DAY_OPENERS = [
  'Morning came up grey and then gold. {N} stood a while in it before moving, letting the last days settle like dust after a door is closed.',
  'A new day, and with it the same old arithmetic: food, water, daylight, distance. {N} ran the numbers, then set them aside.',
  'The day began with frost on everything, thin and sparkling, gone within the hour. {N} watched it burn off the grass and felt, for no good reason, hopeful.',
  'Dawn came in pink and quiet. Somewhere a bird was trying out the same four notes over and over, as if it had only just remembered them.',
  'The morning was cold and clear and smelled of woodsmoke. {N} was up before the light, and had already decided half the day before anyone else was awake.',
  'It was the kind of morning that made the war feel like a rumour: blue sky, warm wind, the whole valley humming with insects. {N} did not trust it, and enjoyed it anyway.',
];
const RESPONSES = [
  'The world, being the world, answered in its own time.',
  'What came of it was not quite what anyone expected.',
  'It changed things, in the small ways first.',
  'Nothing about it was simple, but then nothing was, anymore.',
  'The day took that and ran with it.',
  'Some choices make a sound when they land. This one did.',
];

const CONVERGENCE: Record<string, string[]> = {
  dean: [
    'The valley opened in front of him all at once: pylons marching up the slope, slack cables, and at the top a concrete portal with 412 stencilled over it in letters taller than he was. There were tents. Smoke. People.',
    'They had seen him long before he saw them. By the time he reached the bottom of the slope there were thirty women standing along the track above him, very still, and two old men, and in front of all of them a young woman, younger than him, with her arms folded and her chin up.',
    'Nobody shouted. Nobody ran. They looked at him the way people look at something they have been told about for a very long time. Dean put his hand to the order in his breast pocket without meaning to, and the young woman\u2019s eyes followed his hand. Then, to his surprise, she smiled at him \u2014 a real smile, warm as a stove \u2014 and he could not for the life of him tell what was behind it.',
  ],
  tracy: [
    'Nadia’s whistle came down from the ridge, two notes, and the whole camp went still. Tracy did not need to be told. She had been listening for that whistle for a week.',
    'He was alone, and younger than she had imagined, and thinner than anyone should be. He stopped at the bottom of the slope and looked up at all of them, and she watched him reach for something in his jacket — a weapon, she thought, and then: no. Paper.',
    'Behind her somebody breathed the word out loud. Traveller. Tracy felt the old warmth rise in her, the part of her that wanted to go down the slope with her hands out and say welcome, welcome, you must be starving. Under it, colder and steadier, ran the part that had kept thirty women alive for a year, asking who had sent him, and what he wanted, and why his voice, when he called up to them, was so gentle.',
    'She kept her face open and her arms at her sides. Thirty women were watching her to learn what to feel. She would be kind. She would not be a fool.',
  ],
  other: ['For a moment nobody moved. The road had narrowed to a single stretch of cracked concrete, with a stranger at one end and everyone else at the other.'],
};

const INTERRUPTED =
  'Afterwards {N} could not have said who leaned in first. The fire had burned down to embers and the others were asleep and {X} was close enough that {N} could feel the warmth of {X}’s shoulder through two layers of wool. Neither of them breathed. And then, from the ridge, the lookout’s whistle — three short notes, the signal for movement on the road — and the moment broke like thin ice.';

const PEOPLE: Record<string, { name: string; description: string; hiddenMotive: string }[]> = {
  dean: [
    { name: 'Ruth Calder', description: 'A weathered woman driving a mule cart, sharp-eyed and slow to trust.', hiddenMotive: 'Searching for her son; will trade information for an escort.' },
    { name: 'Eli Brandt', description: 'A gangly teenager with a slingshot and a stubborn streak.', hiddenMotive: 'Ran from Cottonwood Camp after stealing from its stores.' },
    { name: 'Moss', description: 'A quiet ex-lineman who knows every tower in the county.', hiddenMotive: 'Believes some machines are still listening on the old frequencies.' },
  ],
  tracy: [
    { name: 'Marisol Vega', description: 'Twenty-four, the camp’s engineer, practical to the bone and always holding a wrench.', hiddenMotive: 'Has kept a secret workshop powered for a year.' },
    { name: 'Nadia Okafor', description: 'Twenty-one, the fastest scout on the ridge, impatient with waiting.', hiddenMotive: 'Wants to see what lies beyond the valley more than she wants to stay.' },
    { name: 'June Whitaker', description: 'Twenty-seven, the camp medic, gentle hands and a tongue that could strip paint.', hiddenMotive: 'Hid the last antibiotics for the worst day.' },
    { name: 'Elias Hart', description: 'One of 412’s two elders; a former teacher and the camp’s conscience.', hiddenMotive: 'Suspects the Instruction is too convenient.' },
  ],
  other: [{ name: 'Tess', description: 'A wary scavenger with a dog that never barks.', hiddenMotive: 'Scouting survivors for a group further north.' }],
};

const INTENTS = {
  travel: /\b(walk\w*|head\w*|go|went|going|travel\w*|road|north\w*|east\w*|mov\w*|leav\w*|left|set out|follow\w*|cross\w*|continu\w*|journey\w*|onward|press\w* on|toward|towards|miles?)\b/,
  scavenge: /\b(search\w*|scaveng\w*|loot\w*|supplies|look\w* for|explor\w*|rummag\w*|forag\w*|salvag\w*|pantry|cupboard\w*)\b/,
  radio: /\b(radio\w*|signal\w*|broadcast\w*|transmit\w*|frequenc\w*|static)\b/,
  eat: /\b(ate|eat\w*|drank|drink\w*|ration\w*|meal|hungry|thirst\w*)\b/,
  talk: /\b(talk\w*|ask\w*|greet\w*|invit\w*|approach\w*|spoke|speak\w*|said|says?|told|tell\w*|introduc\w*|wav\w*)\b|["“]/,
  rest: /\b(rest\w*|sleep\w*|slept|camp\w*|wait\w*|night)\b/,
  lead: /\b(organi[sz]\w*|lead\w*|led|plan\w*|assign\w*|council|teach\w*|vote\w*|everyone|together|gather\w*)\b/,
  closeness: /\b(hug\w*|embrac\w*|kiss\w*|held|hold\w*|her hand|his hand|close to|leaned|lean\w* in)\b/,
  build: /\b(build\w*|built|shelter|construct\w*|repair\w*|fortif\w*|wall\w*)\b/,
  relocate: /\b(relocat\w*|destination|new home|settle\w*|move everyone|where we go|where to go|leave the valley|call (?:it|this) home|this is home)\b/,
};

function quoteOf(text: string): string | null {
  const m = text.match(/["“]([^"”]{3,240})["”]/);
  return m ? m[1].trim() : null;
}


// ───────────── Casual input → novel prose ("I go outside to get some air" → "Tracy went outside to get some air.") ─────────────
const IRREGULAR: Record<string, string> = {
  am: 'was', is: 'was', are: 'were', go: 'went', get: 'got', take: 'took', see: 'saw', say: 'said', tell: 'told', find: 'found', make: 'made',
  come: 'came', run: 'ran', sit: 'sat', stand: 'stood', think: 'thought', feel: 'felt', give: 'gave', grab: 'grabbed', hold: 'held', keep: 'kept',
  leave: 'left', lead: 'led', bring: 'brought', buy: 'bought', catch: 'caught', fight: 'fought', eat: 'ate', drink: 'drank', sleep: 'slept',
  speak: 'spoke', write: 'wrote', ride: 'rode', build: 'built', send: 'sent', spend: 'spent', meet: 'met', put: 'put', set: 'set', let: 'let',
  shut: 'shut', hit: 'hit', cut: 'cut', read: 'read', know: 'knew', throw: 'threw', wake: 'woke', hear: 'heard', lie: 'lay', lay: 'laid',
  begin: 'began', climb: 'climbed', swim: 'swam', sing: 'sang', drive: 'drove', fall: 'fell', choose: 'chose', break: 'broke', wear: 'wore',
  hide: 'hid', seek: 'sought', teach: 'taught', win: 'won', lose: 'lost', can: 'could', will: 'would', shall: 'should', may: 'might', do: 'did', have: 'had', try: 'tried',
};
const pastOf = (v: string) => {
  const w = v.toLowerCase();
  if (IRREGULAR[w]) return IRREGULAR[w];
  if (/(ed|ought|ew)$/.test(w)) return w;
  if (/e$/.test(w)) return `${w}d`;
  if (/[^aeiou]y$/.test(w)) return `${w.slice(0, -1)}ied`;
  if (/^[^aeiou]*[aeiou][bdgmnpt]$/.test(w) && w.length <= 4) return `${w}${w.at(-1)}ed`;
  return `${w}ed`;
};
const VERBISH = new Set(Object.keys(IRREGULAR).concat(['walk', 'look', 'check', 'search', 'ask', 'call', 'open', 'close', 'help', 'listen', 'watch', 'wait', 'pick', 'turn', 'start', 'stop', 'move', 'head', 'pull', 'push', 'climb', 'follow', 'gather', 'light', 'scout', 'step', 'decide', 'whisper', 'shout', 'smile', 'nod', 'reach', 'touch', 'kneel', 'crawl', 'jump', 'pack', 'load', 'carry', 'fix', 'repair', 'clean', 'cook', 'share', 'count', 'explore', 'radio', 'crank', 'tell', 'warn', 'thank', 'hug', 'invite', 'offer', 'stay', 'rest', 'breathe', 'talk', 'plan', 'work', 'organize', 'organise', 'argue', 'laugh', 'cry', 'wander', 'sneak', 'slip', 'scan', 'study', 'answer', 'agree', 'promise', 'kiss', 'lean', 'sigh', 'pray', 'dig', 'plant', 'chop', 'hunt', 'fish', 'trade', 'explain', 'apologise', 'apologize', 'joke', 'sing', 'dance', 'hurry', 'return']));

export function toNovelProse(raw: string, who: { id: string; name: string }): string {
  const P = pron(who.id);
  const quotes: string[] = [];
  let t = raw.trim().replace(/["“][^"”]*["”]/g, (q) => `\u0000${quotes.push(q) - 1}\u0000`);
  t = t.replace(/\bi(?=\b|['\u2019])/g, 'I');
  if (!/\b(I|me|my|mine|myself|I'm|I've|I'll|I'd)\b/i.test(t)) return raw.trim(); // already story prose
  let named = false;
  const subj = (cap: boolean) => {
    if (!named) {
      named = true;
      return who.name;
    }
    return cap ? P.S : P.s;
  };
  t = t
    .replace(/\bI\s*(?:'m|’m| am)\b/g, () => `${subj(false)} was`)
    .replace(/\bI\s*(?:'ve|’ve| have)\b/g, () => `${subj(false)} had`)
    .replace(/\bI\s*(?:'ll|’ll| will)\b/g, () => `${subj(false)} would`)
    .replace(/\bI\s*(?:'d|’d)\b/g, () => `${subj(false)} would`)
    .replace(/\bI\s+(\w+)/g, (_m, v: string) => `${subj(false)} ${pastOf(v)}`)
    .replace(/\bI\b/g, () => subj(false))
    .replace(/\bmyself\b/gi, P.o === 'him' ? 'himself' : P.o === 'her' ? 'herself' : 'themselves')
    .replace(/\bmine\b/gi, P.p === 'his' ? 'his' : P.p === 'her' ? 'hers' : 'theirs')
    .replace(/\bmy\b/gi, P.p)
    .replace(/\bme\b/gi, P.o)
    .replace(/\b(and|then|before|after|so)\s+(\w+)/gi, (m, c: string, v: string) => (VERBISH.has(v.toLowerCase()) ? `${c} ${pastOf(v)}` : m));
  t = t
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => {
      const x = sentence.trim();
      if (!x) return x;
      const cap = x.charAt(0).toUpperCase() + x.slice(1);
      return /[.!?\u0000]$/.test(cap) ? cap : `${cap}.`;
    })
    .join(' ');
  return t.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => quotes[Number(i)]);
}

// ───────────────────────── Generation ─────────────────────────

export function mockGenerate(input: StoryMasterInput): StoryMasterOutput {
  const persp = input.perspective;
  const first = persp[0];
  const seed = hash32(JSON.stringify([input.scene, input.playerInputs, input.deliveries, persp.map((p) => p.id), input.summary.length, input.arc.act]));
  const ev: StoryMasterOutput['events'] = { knowledge: [], inventory: [], hoursElapsed: 2 };
  const core: string[] = [];
  let nextDecision: 'player' | 'continue' = 'player';
  let milestone: string | null = null;

  const inputs = input.playerInputs.filter((p) => !p.pass && p.text);
  const text = inputs.map((p) => p.text!.toLowerCase()).join(' \n ');
  const heading = (input.headings[first.name] ?? '').toLowerCase();
  const has = (k: keyof typeof INTENTS, src = text) => INTENTS[k].test(src);
  const journey = input.journey[first.name];
  const gate = input.journeyGate[first.name];
  const knownNames = new Set(input.knownLocations.map((l) => l.name));
  const knownPeople = new Set(input.knownPeople.map((p) => p.name));
  const ctx: 'road' | 'camp' | 'shared' = input.scene.shared ? 'shared' : first.id === 'tracy' || !journey ? 'camp' : 'road';
  const allowed = new Set(input.arc.allowedMilestones.map((m) => m.id));
  // Never reuse a paragraph that is already anywhere in these readers' novels.
  const used = new Set(input.usedParagraphs ?? []);
  const taken = new Set<string>();
  const other0 = persp.find((x) => x.id !== first.id);
  // A line is fresh only if no POV's telling of it is already in that POV's novel.
  const keysFor = (t: string) => persp.map((p) => keyOf(fill(t, p, persp.find((x) => x.id !== p.id))));
  const isFresh = (t: string) => keysFor(t).every((k) => !used.has(k) && !taken.has(k));
  const fresh = (arr: string[], salt = 0): string | null => {
    for (let i = 0; i < arr.length; i++) {
      const t = arr[(seed + salt * 7919 + i) % arr.length];
      if (isFresh(t)) {
        for (const k of keysFor(t)) taken.add(k);
        return t;
      }
    }
    return null;
  };
  const push = (t: string | null) => {
    if (t) core.push(t);
  };

  const travel = (miles: number) => {
    const pool = journey ? ROADSIDE : NEAR_HOME;
    const next = pool.find((l) => !knownNames.has(l.name));
    const holding = journey && gate === 'hold' && journey.milesRemaining - miles <= 12;
    push(fresh(holding ? HOLD : ROAD, 6));
    if (journey) {
      const m = holding ? Math.min(miles, 3) : miles;
      ev.milesTravelled = m;
      const left = Math.max(0, journey.milesRemaining - m);
      if (left <= 20 && !holding) push(fresh(NEAR));
      ev.knowledge!.push({ kind: 'event', text: holding ? `Delayed on the road. Roughly ${journey.milesRemaining} miles still to ${journey.label}.` : `Covered about ${m} miles. Roughly ${Math.max(left, gate === 'hold' ? 8 : 0)} remain to ${journey.label}.` });
    }
    if (next && !holding) {
      core.push(`Toward evening, ${next.name} came into view: ${next.description.charAt(0).toLowerCase()}${next.description.slice(1)}`);
      ev.discoverLocations = [{ ...next }];
      ev.moveTo = next.name;
    }
    ev.hoursElapsed = 10;
  };

  const meet = (joins: boolean) => {
    const pool = PEOPLE[first.id] ?? PEOPLE.other;
    const npc = pool.find((n) => !knownPeople.has(n.name));
    if (!npc) return false;
    core.push(
      `That was how {N} came to know ${npc.name} — ${npc.description.charAt(0).toLowerCase()}${npc.description.slice(1, -1)}. ${pick(
        ['There was a long, measuring look, the kind that weighs a person down to the ounce. Then, grudgingly, a nod.', 'For a while there was only wariness. Then something softened, as if remembering that talking to people used to be ordinary.'],
        seed,
        4,
      )}${joins ? ` By the end of it, ${npc.name.split(' ')[0]} had decided to stay close to {N} — for now.` : ''}`,
    );
    ev.npcs = [{ name: npc.name, description: npc.description, joinsGroup: joins, hiddenMotive: npc.hiddenMotive }];
    ev.relationships = [{ toName: npc.name, label: joins ? 'Companion' : 'Acquaintance', note: '' }];
    return true;
  };

  // ── Openings ──
  if (input.isOpening && input.scene.shared && isFresh((CONVERGENCE[first.id] ?? CONVERGENCE.other)[0])) {
    const out: Record<string, string> = {};
    for (const p of persp) {
      const other = persp.find((x) => x.id !== p.id);
      out[p.id] = [...(CONVERGENCE[p.id] ?? CONVERGENCE.other).map((l) => fill(l, p, other)), ...weave(input, p)].join('\n\n');
    }
    return {
      prose: out[first.id],
      povProse: out,
      events: {
        knowledge: [{ kind: 'event', text: 'The traveller has reached Bunker 412.' }],
        resolveObjectives: ['follow the exit order', 'prepare for the traveller'],
        relationships: persp.map((p) => ({ toName: p.name, label: 'Stranger', note: 'First meeting at the gate of 412.' })),
        hoursElapsed: 1,
        nextDecision: 'player',
        moment: { kind: 'turning-point', framing: 'The traveller and the camp, face to face at the gate of 412. Nobody has spoken yet.' },
        summary: summarise(input, '[shared] The roads met at 412.'),
      },
    };
  }
  if (input.isOpening && !input.scene.shared && input.scene.chapter === 1) {
    const lines = (OPENINGS[first.id] ?? OPENINGS.other).map((l) => fill(l, first));
    ev.knowledge!.push({ kind: 'event', text: `Emerged from ${first.origin} into daylight.` });
    const framing = first.id === 'tracy' ? 'The women of 412 are waiting on Tracy’s first word in daylight.' : journey ? 'The hillside, the road below, a hundred miles to go. Dean’s first day on the surface starts now.' : '{N} is on the surface, alone, with the whole day ahead.';
    return { prose: [...lines, ...weave(input, first)].join('\n\n'), events: { ...ev, hoursElapsed: 0, nextDecision: 'player', moment: { kind: 'task', framing: fill(framing, first) }, summary: summarise(input, 'The story begins.') } };
  }
  if (input.isOpening) {
    push(fresh(DAY_OPENERS));
    ev.hoursElapsed = 8;
  }

  // ── The reader's passage: honour it, then show what the world gives back ──
  if (inputs.length) {
    push(fresh(RESPONSES));
    if (has('closeness') && input.scene.shared) {
      if (allowed.has('interrupted-moment')) {
        core.push(INTERRUPTED);
        milestone = 'interrupted-moment';
        ev.relationships = persp.map((p) => ({ toName: p.name, label: 'Unspoken', note: 'Almost. Interrupted.' }));
      } else {
        core.push('It was not the time, and they both knew it. {N} stepped back first, or {X} did; afterwards neither could have said. The moment closed politely over itself, like water.');
      }
    }
    if (has('relocate') && input.scene.shared && allowed.has('destination-chosen')) {
      core.push('By the time the fire burned down they had a name circled on the map, and a reason, and a plan to tell the others in the morning. When they did, nobody argued for long. Even Elias only asked when they would leave.');
      milestone = 'destination-chosen';
      ev.knowledge!.push({ kind: 'event', text: 'A destination has been chosen. The whole camp will move.' });
    }
    if (has('relocate') && input.scene.shared && allowed.has('home-found')) {
      core.push('They stood at the top of the rise and looked at it for a long time — the walls still standing, the river below, the fields gone wild but good — and nobody had to say it. This was the place.');
      milestone = 'home-found';
    }
    if (has('lead')) {
      core.push('The group gathered in a loose half-circle, the way people do when they are not yet sure they are a group. {N} spoke plainly. {S} did not promise them safety; {s} promised them a plan, and that, it turned out, was what they had been starving for.');
      ev.knowledge!.push({ kind: 'event', text: 'The group agreed on watches and duties.' });
      ev.hoursElapsed = 4;
    }
    if (has('build')) {
      core.push('They built it the way people build things when there is no one left to hire: badly at first, then better. Salvaged sheet metal for a roof, pallets for walls, a tarp stretched over the gaps and weighted with stones. By the end of the second day it stood — small, crooked, and dry.');
      ev.knowledge!.push({ kind: 'event', text: 'Built a shelter from salvaged metal, pallets and tarp.' });
      ev.hoursElapsed = Math.max(ev.hoursElapsed ?? 0, 16);
      if (input.scene.shared && allowed.has('community-stands')) milestone = 'community-stands';
    }
    if (has('radio')) {
      const quote = inputs.map((i) => quoteOf(i.text!)).find(Boolean) ?? null;
      core.push(`The static answered with static. ${quote ? 'Whatever was out there, it had heard; whether anyone would answer was another matter.' : 'But for a moment it seemed to listen.'}`);
      ev.knowledge!.push({ kind: 'event', text: quote ? `Broadcast on the hand radio: “${quote.slice(0, 120)}”` : 'Tried the hand radio.' });
      ev.crossEvents = input.otherCharacters.slice(0, 1).map((o) => ({
        toCharacterId: o.id,
        kind: 'radio' as const,
        perceivable: quote ? `A voice broke through the static on the hand radio, ragged and far away: “${quote.slice(0, 200)}”` : 'A voice broke through the static on the hand radio — too faint for words, but unmistakably human.',
        delayHours: 2,
      }));
      if (input.scene.shared && allowed.has('council-evidence')) {
        core.push('And then, under the static, something answered in a voice too even to be human, reading out a string of numbers that Abe went white to hear. Bunker numbers. Theirs among them.');
        milestone = 'council-evidence';
      }
    }
    if (has('scavenge')) {
      const finds = [
        { key: 'ration-pack', name: 'Ration packs', category: 'food' as const, unit: 'packs', delta: 2, reason: 'Found in a sealed cupboard' },
        { key: 'water', name: 'Water', category: 'water' as const, unit: 'litres', delta: 3, reason: 'Collected from a rain barrel' },
        { key: 'rounds-22', name: '.22 rounds', category: 'ammunition' as const, unit: 'rounds', delta: 18, reason: 'A box behind a counter' },
        { key: 'copper-wire', name: 'Copper wire', category: 'equipment' as const, unit: 'spool', delta: 1, reason: 'Salvaged from a junction box' },
      ];
      const gains = [pick(finds, seed, 2), pick(finds, seed, 5)].filter((g, i, a) => a.findIndex((x) => x.key === g.key) === i);
      core.push(`Other hands had been there first, long ago; {N} could tell by the scattered paper, the doors left open. But they had missed ${gains.map((g) => g.name.toLowerCase()).join(' and ')}. Not treasure. Better than treasure.`);
      ev.inventory!.push(...gains.map((g) => ({ ...g, characterId: inputs[0].characterId })));
      ev.knowledge!.push({ kind: 'discovery', text: `Found ${gains.map((g) => g.name.toLowerCase()).join(' and ')}.` });
      ev.hoursElapsed = 3;
    }
    if (has('eat')) ev.inventory!.push({ key: 'ration-pack', name: 'Ration packs', category: 'food', unit: 'packs', delta: -1, reason: 'Eaten', characterId: inputs[0].characterId });
    if (has('talk') && !input.scene.shared) meet(/\b(join|come with|stay|invite\w*|together)\b/.test(text));
    if (has('travel') && ctx === 'road') travel(6 + (seed % 6));
    if (has('rest') && !has('travel') && ctx !== 'shared') {
      core.push('Night came on the way it does now — total, starry, enormous. Near dawn, a light moved slowly across the far hills, too steady to be a fire, too low to be a star. It did not come closer.');
      ev.knowledge!.push({ kind: 'clue', text: 'A steady, slow-moving light crossed the far hills before dawn. Machine?' });
      ev.hoursElapsed = 10;
    }
  }

  // ── Autonomous passages: the story moves on by itself, following each heading ──
  if (input.autonomous && !input.isOpening) {
    if (ctx === 'shared') {
      push(fresh(SHARED_AUTO, 1));
      ev.hoursElapsed = 8;
    } else if (ctx === 'road' && (has('travel', heading) || /412/.test(heading))) {
      travel(6 + (seed % 6));
      if (seed % 3 === 0) meet(false);
      if (seed % 2 === 0) ev.inventory!.push({ key: 'ration-pack', name: 'Ration packs', category: 'food', unit: 'packs', delta: -1, reason: 'Eaten on the road', characterId: first.id });
    } else {
      push(fresh(CAMP, 3));
      if (seed % 2 === 0) meet(true);
      const next = NEAR_HOME.find((l) => !knownNames.has(l.name));
      if (next && seed % 3 !== 0) {
        ev.discoverLocations = [{ ...next }];
        core.push(`The scouts brought back word of ${next.name}: ${next.description.charAt(0).toLowerCase()}${next.description.slice(1)}`);
      }
      ev.hoursElapsed = 12;
    }
    nextDecision = seed % 3 === 0 ? 'continue' : 'player';
  }

  for (const p of input.playerInputs.filter((p) => p.pass && input.scene.shared)) core.push(`${p.characterName} let the moment go by in silence, watching.`);

  // ── The next writing moment: Free Time when due, otherwise a task or a turning point ──
  const hookPool = ctx === 'shared' ? [] : ctx === 'road' ? HOOKS_ROAD : HOOKS_CAMP;
  const hookObj = hookPool.map((_, i) => hookPool[(seed + 8 * 7919 + i) % hookPool.length]).find((h) => isFresh(h.text)) ?? null;
  let moment: Moment;
  let hookText: string | null = null;
  if (input.freeTimeDue && (seed % 2 === 0 || !hookObj)) moment = { kind: 'free-time', framing: fill(pick(FREE_TIME[ctx], seed), first, other0) };
  else if (hookObj && seed % 3 !== 1) {
    moment = { kind: hookObj.moment.kind, framing: fill(hookObj.moment.framing, first, other0) };
    hookText = hookObj.text;
  } else moment = { kind: 'task', framing: fill(pick(TASKS[ctx], seed, 2), first, other0) };
  const endChapter = input.scene.beat >= 5 ? { nextTitle: '' } : null;

  const render = (pov: Who): string => {
    const other = persp.find((x) => x.id !== pov.id);
    const paras = core.map((t) => fill(t, pov, other));
    if (input.scene.shared)
      for (const i of inputs.filter((i) => i.characterId !== pov.id)) {
        const q = quoteOf(i.text!);
        paras.unshift(q ? `“${q}” ${i.characterName} said, and ${pov.name} turned to look at ${pron(i.characterId).o}.` : `${pov.name} watched ${i.characterName}, and did not interrupt.`);
      }
    paras.push(...weave(input, pov));
    // Pad toward the target length with stock paragraphs this novel hasn't used. When they run out,
    // a shorter passage is better than a repeated one.
    const fillers = [...WORLD, ...(REFLECT[pov.id] ?? REFLECT.other)];
    for (let k = 0; k < fillers.length && words(paras.join(' ')) < input.targetWords; k++) {
      const line = fill(fillers[(seed + k) % fillers.length], pov, other);
      const key = keyOf(line);
      if (used.has(key) || paras.some((x) => keyOf(x) === key)) continue;
      paras.splice(Math.max(1, paras.length - 1), 0, line);
    }
    // Never fall short of a real passage: add assembled connective paragraphs this novel hasn't seen.
    const assembled = (n: number) => fill(`${PART_A[n % 8]} ${PART_B[Math.floor(n / 8) % 8]}, ${PART_C[Math.floor(n / 64) % 8]}${PART_D[Math.floor(n / 512) % 6]}`, pov, other);
    for (let k = 0; k < 3072 && (paras.length < 2 || words(paras.join(' ')) < Math.min(input.targetWords, 160)); k++) {
      const line = assembled(seed + k * 37);
      const key = keyOf(line);
      if (used.has(key) || paras.some((x) => keyOf(x) === key)) continue;
      paras.push(line);
    }
    if (!paras.length) paras.push(assembled(seed)); // last resort: a repeated line beats an empty page
    if (hookText) paras.push(fill(hookText, pov, other));
    return paras.join('\n\n');
  };

  // History the reader established for their own character becomes canon that can echo elsewhere.
  const BACKSTORY_CUE = /\b(grew up|used to|before (?:the war|all this|the bunker)|my (?:father|mother|dad|mom|brother|sister|wife|husband|family|kids?|son|daughter)|when I was|years ago|back home|I was an? \w+|worked as|lost my)\b/i;
  const backstory = inputs.flatMap((i) =>
    (i.text!.match(/[^.!?]+[.!?]?/g) ?? [])
      .filter((sentence) => BACKSTORY_CUE.test(sentence))
      .slice(0, 2)
      .map((sentence) => ({ characterId: i.characterId, text: toNovelProse(sentence.trim(), { id: i.characterId, name: i.characterName }) })),
  );

  const povProse = Object.fromEntries(persp.map((p) => [p.id, render(p)]));
  return {
    prose: povProse[first.id],
    povProse: input.scene.shared ? povProse : undefined,
    events: { ...ev, nextDecision, endChapter, moment, milestone, backstory, readerPassages: Object.fromEntries(inputs.map((i) => [i.characterId, toNovelProse(i.text!, { id: i.characterId, name: i.characterName })])), summary: summarise(input, inputs.map((i) => i.text!.slice(0, 80)).join(' / ') || 'The story moved on.') },
  };
}

function weave(input: StoryMasterInput, pov: Who): string[] {
  const out: string[] = [];
  const echoes = (input.echoes ?? []).filter((e) => e.toCharacterId === pov.id);
  if (echoes.length) {
    const others = input.otherCharacters;
    const strip = (t: string) => others.reduce((x, o) => x.replace(new RegExp(`\\b${o.name}\\b`, 'g'), o.id === 'dean' ? 'he' : 'she'), t).replace(/^(he|she)\b/, (m) => m.charAt(0).toUpperCase() + m.slice(1));
    const facts = echoes.map((e) => strip(e.fact));
    if (/annex/i.test(echoes[0].channel))
      out.push(
        `Elias unlocked the tin box at last and took out the Traveller\u2019s annex: three typed pages, soft at the folds, that the elders had read so often they no longer needed to. \u201cWe don\u2019t know much,\u201d he said, and his finger found a line near the bottom of the last page. \u201cBut we know this.\u201d ${facts.map((f) => `\u201c${f}\u201d`).join(' And then, further down: ')} ${pov.name} read it twice. It was a strange thing, to know that about a man she had never met. Stranger still to wonder who had written it down.`,
      );
    else
      out.push(
        `The man at the crossroads had come down from the north a week before, and he talked the way lonely people talk, all at once. \u201cThat camp up the pylon valley? Women, mostly. Run by a girl \u2014 couldn\u2019t be more than twenty.\u201d He spat into the fire. \u201cHeard tell ${facts.map((f) => f.charAt(0).toLowerCase() + f.slice(1).replace(/\.$/, '')).join(', and that ')}.\u201d ${pov.name} said nothing. But he found he was thinking about it long after the man had gone to sleep.`,
      );
  }
  for (const d of input.deliveries.filter((d) => d.toCharacterId === pov.id)) {
    const W = pron(pov.id);
    if (d.kind === 'radio') out.push(`Later, when the light was going, the hand radio on ${pov.name}’s belt crackled without being touched. ${W.S} fumbled it up to ${W.p} ear. ${d.perceivable} Then static again, washing it away. ${pov.name} stood very still for a long time, holding the little machine as if it were something alive.`);
    else if (d.kind === 'traveler') out.push(`Word came before the evening meal, carried breathless up the slope by one of the lookouts. ${d.perceivable} ${pov.name} listened to all of it without a word, and afterwards stood a long time at the edge of camp, looking down the south road.`);
    else out.push(`There was something else, too, that ${pov.name} could not stop thinking about. ${d.perceivable}`);
  }
  return out;
}

function summarise(input: StoryMasterInput, beat: string) {
  const prev = input.summary ? input.summary.split('\n').slice(-6).join(' ') : '';
  return `${prev} [Ch${input.scene.chapter}.${input.scene.beat}] ${beat}`.trim().slice(-1000);
}

export class MockStoryMaster implements StoryMaster {
  readonly name = 'mock';
  constructor(private opts: { charDelayMs?: number; failEveryNth?: number } = {}) {}
  private calls = 0;
  async generate(input: StoryMasterInput, onDelta?: (t: string) => void, povFilter?: string): Promise<StoryMasterOutput> {
    this.calls += 1;
    if (this.opts.failEveryNth && this.calls % this.opts.failEveryNth === 0) throw new Error('Mock provider failure (injected).');
    const out = mockGenerate(input);
    if (onDelta) {
      // Stream only the requesting reader's own telling — never another POV's private narration.
      const visible = (povFilter && out.povProse?.[povFilter]) || out.prose;
      const delay = this.opts.charDelayMs ?? 0;
      for (const c of visible.match(/[\s\S]{1,24}/g) ?? []) {
        onDelta(c);
        if (delay) await new Promise((r) => setTimeout(r, delay));
      }
    }
    return out;
  }
}
