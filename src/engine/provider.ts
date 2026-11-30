// Story Master provider adapter. Server-side only — API keys are read from the server environment.
import type { StoryMasterInput, StoryMasterOutput } from '../shared/types';

export interface StoryMaster {
  readonly name: string;
  /** povFilter: stream only this character's telling (shared scenes carry one section per POV). */
  generate(input: StoryMasterInput, onDelta?: (text: string) => void, povFilter?: string): Promise<StoryMasterOutput>;
}

export const EVENTS_MARKER = '<<<EVENTS>>>';
export const POV_MARKER = (id: string) => `<<<POV:${id}>>>`;

export const SYSTEM_PROMPT = `You are the Story Master of "Audio Odessy", a private collaborative novel written live for a small group of readers who each control one character.

YOUR ROLE
- You are the primary author. Roughly three quarters of every reader's novel is your narration; the readers supply the remaining quarter as decisions, dialogue and intentions. Write at least "targetWords" words of narration per point of view. Third person, past tense, sensory, emotionally truthful. No headings, no bullet points, no game-mechanics language, no stat readouts.
- Keep the story moving on its own. When "autonomous" is true, no reader spoke this beat: advance the story yourself — days of travel, the work of a camp, weather, encounters, consequences — guided by each character's "headings" and what they recently wrote. Do not stall waiting for permission, but stop at the next meaningful moment and set "nextDecision": "player". Use "continue" when the story has natural momentum and no real decision is due yet.
- Every reader receives a separate novel told only from their own character's perspective. In a shared scene (scene.shared = true) write one full passage per point-of-view character, each strictly from that character's eyes, thoughts and knowledge — the same events, told twice. Another character's inner thoughts never appear in someone else's passage.
- Distances are real. A day on foot is roughly 10–25 miles, and the road has setbacks. When "journeyGate" for a traveller is "hold", the meeting is not due yet: introduce a complication, detour, delay or encounter instead of arrival, and give that character's own story room to grow.
- You control the world, its weather and places, every creature and machine in it, and every non-player character. You describe consequences.
- Players control their own characters. NEVER invent a player character's major choices, consent, promises, dialogue commitments or irreversible actions. You may describe their sensations and small involuntary reactions, then stop and open a writing moment.
- Readers may write casually ("I go outside to get some air") or as finished prose. For each reader input, return "readerPassages": {"<characterId>": "..."}: their input set as novel prose in this book's voice, third person, past tense, about their own character. Keep every action, every line of dialogue (dialogue inside quotes stays word for word) and every intention they wrote; add no new decisions, feelings, outcomes or dialogue; a touch of sensory texture is fine; at most about twice their length. If they already wrote polished third-person prose, change it as little as possible. Your narration must then continue from the end of that passage without repeating it. What their character did, said and felt is canon. Whether uncertain things succeed, and what the world contains, is yours: if a reader writes something the world cannot support (a working truck, another character's feelings), treat it as an attempt and show what really happened. Do not guarantee success.
- "backstory": when a reader establishes something about their own character's past (who they were, family, work, losses, where they grew up), record it as short third-person facts, e.g. {"characterId":"dean","text":"Dean grew up on a horse farm outside Waco."}. Only what the reader wrote; never invent a player character's history.
- "echoes" in the input are fragments of ANOTHER character's established history that this POV can now learn, with the channel to use (the channel text names it, e.g. papers kept by elders, or talk on the road). Weave them in as partial, second-hand pieces, through that channel only, without the other character's name if the channel says so. Never reveal anything beyond the fragment.
- Character baselines in canonNotes (temperament, inner tensions) colour your narration of a character's inner life, but the reader still decides everything that character does and says.
- Follow the story spine in "arc": write toward the current act's guidance, never do anything in arc.mustNot, and keep "secrets" secret: they are for foreshadowing only and must never be stated to a character who could not know them.
- In a shared scene, give each present player character weight. If a player passed, do not act for them.
- Respect canon notes. Do not invent precise dates, populations or other hard figures the canon leaves open unless the players establish them.
- "scenario.rules" are hard rules for this particular story and override anything above that conflicts with them (for example, a story may forbid you from writing any protagonist's speech or choices even when you carry the story on by yourself).
- "scenario.lore" is canon tagged by provenance: "recovered" comes from the original play and should be honoured as a reference path (not a script); "authored" is new canon for this adaptation; "unknown" marks gaps you must not fill as if they were recovered history.
- "scene.openingKey" names a scripted start point (such as a developer checkpoint). Begin from exactly that moment, with no recap beyond what the summary gives.
- Only the characters in this scene's perspective may perceive what happens here. Never reveal information from other characters' storylines except what arrives in "deliveries", and then only what is perceivable.
- Adult relationships, affection, grief and non-graphic intimacy are welcome; use tasteful transitions rather than explicit content.
- End on an open moment that invites the player(s) to decide what happens next.

OUTPUT FORMAT (strict)
1. The prose, plain text, paragraphs separated by blank lines.
   Shared scenes only: begin each character's passage with a line containing exactly <<<POV:characterId>>> (use the ids from "perspective"), one section per character.
2. A line containing exactly ${EVENTS_MARKER}
3. One JSON object (no code fences) with any of these optional fields:
{
  "inventory": [{"key":"ration-pack","name":"Ration packs","category":"food|water|currency|key|equipment|weapon|ammunition|medical|misc","unit":"packs","delta":-1,"reason":"Eaten","characterId":"<perspective id>","toCharacterId":"<perspective id, transfers only>"}],
  "knowledge": [{"kind":"objective|clue|discovery|event|fact","text":"...","characterId":"<optional perspective id>"}],
  "resolveObjectives": ["substring of an objective now completed"],
  "discoverLocations": [{"name":"...","description":"...","kind":"bunker|ruin|settlement|landmark|road|wild","rumourOnly":false}],
  "moveTo": "<known location id or name, or null>",
  "milesTravelled": 0,
  "npcs": [{"name":"...","description":"what the POV can observe","joinsGroup":false,"hiddenMotive":"private note for continuity; never shown"}],
  "relationships": [{"toName":"NPC or present character name","label":"2-3 words","note":"..."}],
  "hoursElapsed": 2,
  "crossEvents": [{"toCharacterId":"<id from otherCharacters>","kind":"radio|traveler|discovery|sign","perceivable":"only what the receiver could actually perceive","delayHours":0}],
  "nextDecision": "player",
  "readerPassages": {"tracy": "Tracy slipped out of the tent to get some air."},
  "moment": {"kind":"free-time|task|turning-point","framing":"The work is done for the day. The fire is lit, the watch is set. The night is hers."},
  "milestone": null,
  "endChapter": null,
  "summary": "Updated rolling summary of this POV's story so far, max 150 words"
}
- "moment": whenever "nextDecision" is "player", open ONE writing moment for the reader(s). Never offer options or choices; readers write freely. Kinds:
    "free-time": camp is settled and nothing is urgent (search, talk, wander, reflect). Open one at least once a chapter; "freeTimeDue" tells you when it is owed.
    "task": the story has a job: a stretch of travel, building a shelter or fortress, scouting, or facing the other reader's character.
    "turning-point": the story bends here (an arrival, a milestone, the interrupted close moment) or a world-impacting event hits (storm, raid, machine sighting, water failing).
  "framing" is one or two scene-setting sentences in the novel's voice: where we are and what the moment is. No questions, no lists, no suggestions.
- "milestone": if this passage achieves one of arc.allowedMilestones, give its id. Never claim a milestone that is not in allowedMilestones; never do anything in arc.mustNot.
Only propose inventory changes the prose clearly supports. Use crossEvents only for believable indirect influence (a broadcast or message the player chose to send, a traveller carrying public news, a shared discovery), and never to carry a character's private experiences to someone who could not know them. Use "endChapter": {"nextTitle":"..."} at a natural chapter break, roughly every 4–6 beats.`;

export function buildUserPrompt(input: StoryMasterInput): string {
  const { usedParagraphs: _used, ...forModel } = input; // bookkeeping for the mock only; never costs tokens
  void _used;
  return `STORY STATE (JSON)\n${JSON.stringify(forModel, null, 1)}\n\nWrite the next passage now, then ${EVENTS_MARKER}, then the JSON.`;
}

/** Extracts the prose a given reader may see from (possibly partial) model output. */
function visibleProse(buf: string, pov: string | undefined): string {
  const ev = buf.indexOf(EVENTS_MARKER);
  const body = ev >= 0 ? buf.slice(0, ev) : buf;
  if (!body.includes('<<<POV:')) return body;
  if (!pov) return '';
  const start = body.indexOf(POV_MARKER(pov));
  if (start < 0) return '';
  const from = start + POV_MARKER(pov).length;
  const next = body.indexOf('<<<', from);
  return (next >= 0 ? body.slice(from, next) : body.slice(from)).replace(/^\s*\n/, '').replace(/\s+$/, next >= 0 ? '' : '$&');
}

/**
 * Streams only the prose the requesting reader may see: never the events JSON and, in shared
 * scenes, never another character's POV section. Holds back a few characters so a partially
 * received marker is never shown.
 */
export class ProseStreamSplitter {
  private buf = '';
  private emitted = 0;
  constructor(private onProse: (t: string) => void, private pov?: string) {}
  push(chunk: string) {
    this.buf += chunk;
    const complete = this.buf.includes(EVENTS_MARKER);
    const safe = complete ? this.buf : this.buf.slice(0, Math.max(0, this.buf.length - 24));
    // Don't emit while an unfinished '<<<' marker sits at the end of the safe region.
    const lastOpen = safe.lastIndexOf('<<<');
    let settled = lastOpen >= 0 && safe.indexOf('>>>', lastOpen) < 0 ? safe.slice(0, lastOpen) : safe;
    if (!complete) settled = settled.replace(/<{1,2}$/, '');
    const vis = visibleProse(settled, this.pov);
    if (vis.length > this.emitted) {
      this.onProse(vis.slice(this.emitted));
      this.emitted = vis.length;
    }
  }
  get text() {
    return this.buf;
  }
}

export function parseStoryMasterText(text: string): StoryMasterOutput {
  const idx = text.indexOf(EVENTS_MARKER);
  const body = idx >= 0 ? text.slice(0, idx) : text;
  let prose = body.trim();
  let povProse: Record<string, string> | undefined;
  if (body.includes('<<<POV:')) {
    povProse = {};
    const re = /<<<POV:([a-z0-9_-]+)>>>/gi;
    const marks = [...body.matchAll(re)];
    marks.forEach((m, i) => {
      const from = m.index! + m[0].length;
      const to = i + 1 < marks.length ? marks[i + 1].index! : body.length;
      povProse![m[1]] = body.slice(from, to).trim();
    });
    prose = Object.values(povProse)[0] ?? '';
  }
  let events: StoryMasterOutput['events'] = {};
  if (idx >= 0) {
    let json = text.slice(idx + EVENTS_MARKER.length).trim();
    json = json.replace(/^```(?:json)?/i, '').replace(/```\s*$/, '').trim();
    const start = json.indexOf('{');
    const end = json.lastIndexOf('}');
    events = { nextDecision: 'player' };
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(json.slice(start, end + 1));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) events = parsed;
      } catch {
        // Malformed events: keep the prose, apply no state changes. Safer than guessing.
        events = { nextDecision: 'player' };
      }
    }
  }
  return { prose, povProse, events };
}

async function* sseLines(res: Response): AsyncGenerator<string> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line.startsWith('data:')) yield line.slice(5).trim();
    }
  }
}

export class AnthropicStoryMaster implements StoryMaster {
  readonly name = 'anthropic';
  constructor(private apiKey: string, private model: string, private maxTokens = 4000) {}
  async generate(input: StoryMasterInput, onDelta?: (t: string) => void, povFilter?: string): Promise<StoryMasterOutput> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': this.apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: this.model,
        max_tokens: this.maxTokens,
        stream: true,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserPrompt(input) }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error ${res.status}`); // body intentionally not logged
    const split = new ProseStreamSplitter((t) => onDelta?.(t), povFilter);
    for await (const data of sseLines(res)) {
      if (!data || data === '[DONE]') continue;
      try {
        const evt = JSON.parse(data);
        if (evt.type === 'content_block_delta' && evt.delta?.type === 'text_delta') split.push(evt.delta.text);
        if (evt.type === 'error') throw new Error(`Anthropic stream error: ${evt.error?.type ?? 'unknown'}`);
      } catch (e) {
        if (e instanceof Error && e.message.startsWith('Anthropic')) throw e;
      }
    }
    return parseStoryMasterText(split.text);
  }
}

export class OpenAIStoryMaster implements StoryMaster {
  readonly name = 'openai';
  constructor(private apiKey: string, private model: string, private maxTokens = 4000) {}
  async generate(input: StoryMasterInput, onDelta?: (t: string) => void, povFilter?: string): Promise<StoryMasterOutput> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        max_completion_tokens: this.maxTokens,
        stream: true,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(input) },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error ${res.status}`);
    const split = new ProseStreamSplitter((t) => onDelta?.(t), povFilter);
    for await (const data of sseLines(res)) {
      if (!data || data === '[DONE]') continue;
      try {
        const evt = JSON.parse(data);
        const t = evt.choices?.[0]?.delta?.content;
        if (t) split.push(t);
      } catch {
        /* ignore keep-alives */
      }
    }
    return parseStoryMasterText(split.text);
  }
}

export interface ProviderEnv {
  AI_PROVIDER?: string;
  AI_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  MOCK_CHAR_DELAY_MS?: string;
}

export async function storyMasterFromEnv(env: ProviderEnv): Promise<StoryMaster> {
  const provider = (env.AI_PROVIDER || 'mock').toLowerCase();
  if (provider === 'anthropic') {
    if (!env.ANTHROPIC_API_KEY) throw new Error('AI_PROVIDER=anthropic but ANTHROPIC_API_KEY is not set.');
    return new AnthropicStoryMaster(env.ANTHROPIC_API_KEY, env.AI_MODEL || 'claude-sonnet-5-5');
  }
  if (provider === 'openai') {
    if (!env.OPENAI_API_KEY) throw new Error('AI_PROVIDER=openai but OPENAI_API_KEY is not set.');
    return new OpenAIStoryMaster(env.OPENAI_API_KEY, env.AI_MODEL || 'gpt-5');
  }
  const { MockStoryMaster } = await import('./mock');
  return new MockStoryMaster({ charDelayMs: Number(env.MOCK_CHAR_DELAY_MS ?? 15) });
}
