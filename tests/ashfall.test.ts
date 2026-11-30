// Ashfall: The Forgotten Lineage — the campaign brief's acceptance scenarios (section 09).
import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MockStoryMaster } from '../src/engine/mock';
import { buildMasterInput } from '../src/engine/loop';
import { RateLimiter, StoryService } from '../src/server/service';
import { FileStore, MemoryStore, type Store } from '../src/server/store';
import type { ClientStoryView } from '../src/shared/types';

const ASHFALL = 'ashfall-forgotten-lineage';
const key = () => `k-${Math.random().toString(36).slice(2)}-${Date.now()}`;
const noLimit = { allow: () => true } as unknown as RateLimiter;
const narration = (v: ClientStoryView) => v.passages.filter((p) => p.kind === 'narration').map((p) => p.text).join('\n\n');

async function setup(opts: { store?: Store; checkpointId?: string; devCheckpoints?: boolean } = {}) {
  const store = opts.store ?? new MemoryStore();
  const service = new StoryService({ store, master: new MockStoryMaster(), limiter: noLimit, devCheckpoints: opts.devCheckpoints });
  const host = await service.create({ title: 'Ashfall', scenarioId: ASHFALL, seats: 4, name: 'Dean', checkpointId: opts.checkpointId });
  const guest = await service.join({ code: host.view.joinCode!, name: 'Tracy' });
  await service.claim(host.storyId, host.token, 'dean');
  await service.claim(host.storyId, guest.token, 'tracy');
  await service.start(host.storyId, host.token);
  const id = host.storyId;
  const view = async (t: string) => (await service.view(id, t)) as ClientStoryView;
  const runPending = async (t: string) => {
    let v = await view(t);
    for (let i = 0; i < 12 && v.job && v.job.status !== 'done'; i++) {
      await service.runJob(id, t, v.job.id);
      v = await view(t);
    }
    return v;
  };
  const write = async (t: string, text: string, pass = false, k = key()) => {
    const v = await view(t);
    return service.contribute(id, t, { idempotencyKey: k, text, pass, expectedSceneId: v.scene!.id });
  };
  return { service, store, id, host, dean: host.token, tracy: guest.token, view, runPending, write };
}
type G = Awaited<ReturnType<typeof setup>>;

/** Plays both separate stories until the roads meet at the Academy gates. */
async function toTheGates(g: G, opts: { deanLine?: string; tracyLine?: string; deanFirst?: string[]; tracyFirst?: string[] } = {}) {
  await g.runPending(g.dean);
  await g.runPending(g.tracy);
  const deanQueue = [...(opts.deanFirst ?? [])];
  const tracyQueue = [...(opts.tracyFirst ?? [])];
  let d = await g.view(g.dean);
  for (let guard = 0; guard < 80 && d.journey; guard++) {
    if (d.scene?.awaitingMe) {
      await g.write(g.dean, deanQueue.shift() ?? opts.deanLine ?? 'I press on along the road toward the Academy.');
      await g.runPending(g.dean);
    }
    const t = await g.view(g.tracy);
    if (t.scene?.awaitingMe && !t.scene.shared) {
      await g.write(g.tracy, tracyQueue.shift() ?? opts.tracyLine ?? 'I check the register and settle the day’s arrivals.');
      await g.runPending(g.tracy);
    }
    d = await g.view(g.dean);
  }
  expect(d.journey).toBeNull();
  let t = await g.view(g.tracy);
  for (let i = 0; i < 4 && !t.scene?.shared; i++) {
    if (t.scene?.awaitingMe) await g.write(g.tracy, tracyQueue.shift() ?? opts.tracyLine ?? 'I go down to meet whoever is at the gate.');
    t = await g.runPending(g.tracy);
  }
  expect(t.scene?.shared).toBe(true);
  t = await g.runPending(g.tracy);
  d = await g.view(g.dean);
  return { d, t };
}

describe('Ashfall: The Forgotten Lineage', () => {
  it('1 · two browsers join one access code and choose different characters (two fixed slots)', async () => {
    const g = await setup();
    const s = (await g.store.get(g.id))!;
    expect(s.scenarioId).toBe(ASHFALL);
    expect(s.characters.map((c) => c.id)).toEqual(['dean', 'tracy']); // seats are capped at the story's two slots
    const d = await g.view(g.dean);
    const t = await g.view(g.tracy);
    expect(d.me.characterId).toBe('dean');
    expect(t.me.characterId).toBe('tracy');
    expect(d.scenarioId).toBe(ASHFALL);
    expect(d.characters.find((c) => c.id === 'tracy')?.art).toBe('ashfall-academy');
    await expect(g.service.claim(g.id, g.tracy, 'dean')).rejects.toThrow();
  });

  it('2 · Tracy begins established at the Academy; Dean begins before the summons', async () => {
    const g = await setup();
    const d = await g.runPending(g.dean);
    const t = await g.runPending(g.tracy);
    expect(d.passages[0].opener?.title).toBe('The Summons');
    expect(t.passages[0].opener?.title).toBe('Three Days Before');
    expect(narration(d)).toMatch(/rider came/);
    expect(narration(d)).toContain('Come alone. Do not be followed.');
    expect(d.journey?.targetLocationId).toBe('academy');
    expect(d.locations.find((l) => l.current)?.id).toBe('deans-home');
    expect(t.journey).toBeNull();
    expect(t.locations.find((l) => l.current)?.id).toBe('academy');
    expect(narration(t)).toMatch(/reserved/i);
    expect(t.knowledge.some((k) => /Arrival Steward/.test(k.text))).toBe(true);
    expect(t.people.map((p) => p.name).sort()).toEqual(['Aldren', 'Corvin', 'Evelyn']);
    expect(d.people).toEqual([]);
    expect(d.scene?.moment?.framing).toMatch(/ten days/);
  });

  it('3 · Dean’s road decisions and discoveries never reach Tracy', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.runPending(g.tracy);
    await g.write(g.dean, 'I wrap the summons in oilcloth and hide my spare knife under a cairn marked with a fox skull.');
    await g.runPending(g.dean);
    // Walk to the pump station, then go below it.
    let d = await g.view(g.dean);
    for (let i = 0; i < 12 && !d.locations.some((l) => l.name === 'The pump station' && !l.rumoured); i++) {
      if (d.scene?.awaitingMe) await g.write(g.dean, 'I keep walking toward the Academy.');
      d = await g.runPending(g.dean);
    }
    await g.write(g.dean, 'I climb down beneath the pump station to find where the air is coming from.');
    d = await g.runPending(g.dean);
    expect(d.knowledge.some((k) => /living staff/.test(k.text))).toBe(true);
    expect(narration(d)).toMatch(/three leaves/);

    const t = await g.runPending(g.tracy);
    const tracyEverything = JSON.stringify(t);
    expect(tracyEverything).not.toMatch(/fox skull|living staff|pump station/i);
    expect(t.locations.some((l) => l.id === 'the-chamber')).toBe(false);
    const s = (await g.store.get(g.id))!;
    expect(s.pendingDeliveries.filter((x) => x.toCharacterId === 'tracy').every((x) => !/fox|staff|chamber/i.test(x.perceivable))).toBe(true);
  });

  it('4 · Tracy’s preparations change the shared welcome', async () => {
    const prepared = await setup();
    const { d: dPrepared, t: tPrepared } = await toTheGates(prepared, {
      tracyFirst: ['I air out the reserved room at the end of the east passage, light the lamp and set out fresh bread and a warm blanket.'],
    });
    const plain = await setup();
    const { d: dPlain } = await toTheGates(plain, { tracyLine: 'I spend the day reading in the public rooms.' });

    const welcome = (v: ClientStoryView) => v.passages.filter((p) => p.sharedSceneId && p.kind === 'narration').map((p) => p.text).join(' ');
    expect(welcome(dPrepared)).toMatch(/made ready for him/);
    expect(welcome(dPrepared)).toMatch(/bread|blanket|lamp|room/);
    expect(welcome(tPrepared)).toMatch(/readied/);
    expect(welcome(dPlain)).not.toMatch(/made ready for him/);
    expect(dPrepared.passages.find((p) => p.kind === 'chapter-opener' && p.sharedSceneId)?.opener?.title).toBe('At the Academy Gates');
  }, 60_000);

  it('5 · Mara Vell stays a separate NPC on Dean’s road and is welcomed home by Aldren', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.write(g.dean, 'I call across the ravine and talk to the woman in the grey coat.');
    const d = await g.runPending(g.dean);
    expect(d.people.some((p) => p.name === 'Mara Vell')).toBe(true);
    const t = await g.runPending(g.tracy);
    expect(t.people.some((p) => p.name === 'Mara Vell')).toBe(false);
    const s = (await g.store.get(g.id))!;
    expect(s.characters.map((c) => c.name)).toEqual(['Dean', 'Tracy']);
    expect(s.npcs.filter((n) => n.name === 'Mara Vell')).toHaveLength(1);
    // Her secret stays on the server.
    expect(JSON.stringify(d)).not.toContain('never attended');
    const { d: atGates } = await toTheGates(g);
    expect(narration(atGates)).toMatch(/Mara.{0,10} said Aldren\. “Welcome home\.”/);
  }, 60_000);

  it('6 & 7 · both readers speak freely during the tour, and a faster reader cannot skip the other’s turn', async () => {
    const g = await setup();
    await toTheGates(g);
    await g.write(g.tracy, '“Welcome to the Academy. Come, I’ll show you the courtyard first.”');
    // Tracy has written; the Story Master waits for Dean.
    expect((await g.view(g.tracy)).job).toBeNull();
    await expect(g.write(g.tracy, 'I walk off on my own.')).rejects.toThrow(/already written/);
    await g.write(g.dean, '“Thank you. I’d like that.”');
    const t = await g.runPending(g.tracy);
    const d = await g.view(g.dean);
    expect(narration(d)).toContain('“Welcome to the Academy. Come, I’ll show you the courtyard first.” Tracy said');
    expect(narration(t)).toContain('“Thank you. I’d like that.” Dean said');
    const s = (await g.store.get(g.id))!;
    expect(s.arc.act).toBe(2);
  }, 60_000);

  it('8 & 9 · refresh restores exact state, and repeated requests never duplicate events or items', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ashfall-'));
    const g = await setup({ store: new FileStore(dir) });
    await g.runPending(g.dean);
    const k = key();
    const a = await g.write(g.dean, 'I search the empty farmhouse by the road for supplies.', false, k);
    const b = await g.write(g.dean, 'I search the empty farmhouse by the road for supplies.', false, k).catch(() => null);
    expect(b === null || b.duplicate).toBe(true);
    await g.runPending(g.dean);
    const before = await g.view(g.dean);
    const s = (await g.store.get(g.id))!;
    expect(s.contributions.filter((c) => c.idempotencyKey === k)).toHaveLength(1);
    void a;

    const reopened = new StoryService({ store: new FileStore(dir), master: new MockStoryMaster(), limiter: noLimit });
    const after = (await reopened.view(g.id, g.dean)) as ClientStoryView;
    expect(after.revision).toBe(before.revision);
    expect(after.passages.map((p) => p.id)).toEqual(before.passages.map((p) => p.id));
    expect(after.inventory).toEqual(before.inventory);
  });

  it('10 · the Hall and Valley stay consistent across both journals (developer checkpoint before Rowan)', async () => {
    await expect(setup({ checkpointId: 'valley-before-rowan' })).rejects.toThrow(/checkpoints are not enabled/);
    const g = await setup({ checkpointId: 'valley-before-rowan', devCheckpoints: true });
    let d = await g.runPending(g.dean);
    let t = await g.view(g.tracy);
    expect(d.scene?.shared).toBe(true);
    expect(d.scene?.id).toBe(t.scene?.id);
    expect(d.act).toEqual({ number: 3, title: 'The Hall of Callings' });
    expect(narration(d)).toMatch(/Valley of Becoming/);
    expect(narration(d)).not.toEqual(narration(t));
    expect(d.people.some((p) => p.name === 'Rowan')).toBe(false); // not met yet: the checkpoint stops just before him
    for (const v of [d, t]) expect(v.knowledge.some((k) => /missing/.test(k.text) && /chair/.test(k.text))).toBe(true);

    await g.write(g.dean, 'I laugh to ease the tension and walk down into the valley toward the oak.');
    await g.write(g.tracy, 'I follow him down the path.');
    d = await g.runPending(g.dean);
    t = await g.view(g.tracy);
    const s = (await g.store.get(g.id))!;
    expect(s.arc.milestones['valley-of-becoming']).toBeTruthy();
    for (const v of [d, t]) {
      expect(v.people.some((p) => p.name === 'Rowan')).toBe(true);
      expect(v.knowledge.some((k) => /great oak/.test(k.text))).toBe(true);
    }
    // The campaign does not end at the Valley.
    expect(s.status).toBe('active');
    expect(d.scene).not.toBeNull();
  });

  it('11 · After the Silence still works, and the Story Master gets Ashfall’s rules and provenance but readers never see secrets', async () => {
    const old = new StoryService({ store: new MemoryStore(), master: new MockStoryMaster(), limiter: noLimit });
    const h = await old.create({ title: 'Old', scenarioId: 'after-the-silence', seats: 2, name: 'Dean' });
    const j = await old.join({ code: h.view.joinCode!, name: 'Tracy' });
    await old.claim(h.storyId, h.token, 'dean');
    await old.claim(h.storyId, j.token, 'tracy');
    await old.start(h.storyId, h.token);
    let v = (await old.view(h.storyId, h.token)) as ClientStoryView;
    await old.runJob(h.storyId, h.token, v.job!.id);
    v = (await old.view(h.storyId, h.token)) as ClientStoryView;
    expect(v.passages[0].opener?.title).toBe('After the Silence');
    expect(narration(v)).toContain('Bunker 499');

    const g = await setup();
    const s = (await g.store.get(g.id))!;
    const job = s.generationJobs.find((x) => x.status === 'queued')!;
    const input = buildMasterInput(s, job);
    expect(input.scenario.id).toBe(ASHFALL);
    expect(input.scenario.rules?.some((r) => /Never write Dean’s or Tracy’s spoken words/.test(r))).toBe(true);
    expect(input.scenario.lore?.some((l) => l.provenance === 'authored')).toBe(true);
    expect(input.secrets.some((x) => /Keeper/.test(x))).toBe(true);
    for (const t of [g.dean, g.tracy]) {
      const view = JSON.stringify(await g.runPending(t));
      expect(view).not.toMatch(/Keeper\) lineage|never attended|Never make him the antagonist/);
    }
  });
});
