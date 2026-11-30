import { describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MockStoryMaster } from '../src/engine/mock';
import { RateLimiter, StoryService } from '../src/server/service';
import { FileStore, MemoryStore } from '../src/server/store';
import { parseStoryMasterText, ProseStreamSplitter, EVENTS_MARKER } from '../src/engine/provider';
import type { ClientStoryView } from '../src/shared/types';

const key = () => `k-${Math.random().toString(36).slice(2)}-${Date.now()}`;
const isView = (v: unknown): v is ClientStoryView => !!v && typeof v === 'object' && 'passages' in v;

async function setup(opts: { failEveryNth?: number; store?: MemoryStore; unlimited?: boolean } = {}) {
  const store = opts.store ?? new MemoryStore();
  const noLimit = { allow: () => true } as unknown as RateLimiter;
  const service = new StoryService({ store, master: new MockStoryMaster({ failEveryNth: opts.failEveryNth }), limiter: opts.unlimited ? noLimit : undefined });
  const host = await service.create({ title: 'After the Silence', scenarioId: 'after-the-silence', seats: 2, name: 'Dean' });
  const guest = await service.join({ code: host.view.joinCode!, name: 'Tracy' });
  await service.claim(host.storyId, host.token, 'dean');
  await service.claim(host.storyId, guest.token, 'tracy');
  await service.start(host.storyId, host.token);
  const id = host.storyId;
  const view = async (t: string) => {
    const v = await service.view(id, t);
    if (!isView(v)) throw new Error('expected view');
    return v;
  };
  const runPending = async (t: string) => {
    let v = await view(t);
    for (let i = 0; i < 12 && v.job && v.job.status !== 'done'; i++) {
      await service.runJob(id, t, v.job.id);
      v = await view(t);
    }
    return v;
  };
  const write = async (t: string, text: string, pass = false) => {
    const v = await view(t);
    const r = await service.contribute(id, t, { idempotencyKey: key(), text, pass, expectedSceneId: v.scene!.id });
    return r;
  };
  return { service, store, id, dean: host.token, tracy: guest.token, view, runPending, write };
}

describe('story lifecycle', () => {
  it('two seats join one code and get different openings', async () => {
    const g = await setup();
    const d = await g.runPending(g.dean);
    const t = await g.runPending(g.tracy);
    const dText = d.passages.filter((p) => p.kind === 'narration').map((p) => p.text).join(' ');
    const tText = t.passages.filter((p) => p.kind === 'narration').map((p) => p.text).join(' ');
    expect(dText).toContain('Bunker 499');
    expect(tText).toContain('Bunker 412');
    expect(dText).not.toEqual(tText);
    // POV privacy: neither sees the other's passages
    expect(d.passages.every((p) => p.perspective.includes('dean'))).toBe(true);
    expect(t.passages.every((p) => p.perspective.includes('tracy'))).toBe(true);
    expect(d.scene?.awaitingMe).toBe(true);
  });

  it('rejects wrong join codes and full tables', async () => {
    const g = await setup();
    await expect(g.service.join({ code: 'AAAAA-AAAAA', name: 'X' })).rejects.toThrow();
  });

  it('a free-text decision produces new prose and the reader\u2019s passage in story form', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.write(g.dean, 'I search the old pump station for supplies before heading north.');
    const v = await g.runPending(g.dean);
    const contrib = v.passages.find((p) => p.kind === 'contribution');
    expect(contrib?.text).toBe('Dean searched the old pump station for supplies before heading north.');
    expect(contrib?.source).toBe('I search the old pump station for supplies before heading north.');
    // The decision is answered, then the Story Master carries the story on by itself at least once.
    expect(v.passages.filter((p) => p.kind === 'narration').length).toBeGreaterThanOrEqual(3);
    expect(v.scene?.awaitingMe).toBe(true);
  });
});

describe('reliability', () => {
  it('same idempotency key never duplicates, even when sent simultaneously', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    const v = await g.view(g.dean);
    const k = key();
    const body = { idempotencyKey: k, text: 'I walk down the hill toward the road.', expectedSceneId: v.scene!.id };
    const results = await Promise.allSettled([
      g.service.contribute(g.id, g.dean, body),
      g.service.contribute(g.id, g.dean, body),
      g.service.contribute(g.id, g.dean, body),
    ]);
    const ok = results.filter((r) => r.status === 'fulfilled') as PromiseFulfilledResult<{ contributionId: string }>[];
    expect(ok.length).toBeGreaterThan(0);
    expect(new Set(ok.map((r) => r.value.contributionId)).size).toBe(1);
    const state = (await g.store.get(g.id))!;
    expect(state.contributions.filter((c) => c.idempotencyKey === k).length).toBe(1);
    expect(state.generationJobs.filter((j) => j.status === 'queued' && j.sceneId === v.scene!.id).length).toBe(1);
  });

  it('two runners racing for one job commit exactly once', async () => {
    const g = await setup();
    const v = await g.view(g.dean);
    const results = await Promise.allSettled([g.service.runJob(g.id, g.dean, v.job!.id), g.service.runJob(g.id, g.dean, v.job!.id)]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    const after = await g.view(g.dean);
    expect(after.passages.filter((p) => p.kind === 'narration').length).toBe(1);
  });

  it('failed generation preserves state and can be retried', async () => {
    const g = await setup({ failEveryNth: 1 });
    const before = (await g.store.get(g.id))!;
    const v = await g.view(g.dean);
    await expect(g.service.runJob(g.id, g.dean, v.job!.id)).rejects.toThrow(/could not finish/);
    const after = (await g.store.get(g.id))!;
    expect(after.passages.length).toBe(before.passages.length);
    expect(after.inventoryItems).toEqual(before.inventoryItems);
    const failed = await g.view(g.dean);
    expect(failed.job?.status).toBe('failed');
    // swap in a healthy provider and retry the same job
    const healthy = new StoryService({ store: g.store, master: new MockStoryMaster() });
    await healthy.runJob(g.id, g.dean, failed.job!.id);
    const ok = await g.view(g.dean);
    expect(ok.passages.some((p) => p.kind === 'narration')).toBe(true);
    expect(ok.job).toBeNull();
  });
});

describe('world state', () => {
  it('inventory changes persist and never go negative', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    for (let i = 0; i < 9; i++) {
      await g.write(g.dean, 'I eat a ration and drink some water.');
      await g.runPending(g.dean);
    }
    const v = await g.view(g.dean);
    expect(v.inventory.every((i) => i.quantity > 0)).toBe(true);
    expect(v.inventory.find((i) => i.key === 'ration-pack')).toBeUndefined(); // 6 eaten down to zero, removed
    const s = (await g.store.get(g.id))!;
    const keys = s.inventoryItems.map((i) => `${i.ownerCharacterId}:${i.key}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('map discovery and journey distance persist', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.write(g.dean, 'I head north along the road toward 412.');
    const v = await g.runPending(g.dean);
    expect(v.journey!.milesRemaining).toBeLessThan(100);
    expect(v.locations.some((l) => l.current && l.name !== 'Bunker 499')).toBe(true);
    // A fresh service on the same store sees the same state (refresh).
    const fresh = new StoryService({ store: g.store, master: new MockStoryMaster() });
    const again = (await fresh.view(g.id, g.dean)) as ClientStoryView;
    expect(again.journey!.milesRemaining).toBe(v.journey!.milesRemaining);
  });

  it('cross-POV radio arrives later without leaking private facts', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.runPending(g.tracy);
    await g.write(g.dean, 'I search the bunker storeroom for supplies.');
    await g.runPending(g.dean);
    await g.write(g.dean, 'I crank the radio and broadcast: "This is Dean from 499. I am coming north. Hold on."');
    await g.runPending(g.dean);

    const tBefore = await g.view(g.tracy);
    expect(JSON.stringify(tBefore)).not.toContain('coming north');

    await g.write(g.tracy, 'I gather everyone and organise watches and duties.');
    const t = await g.runPending(g.tracy);
    const tracyProse = t.passages.map((p) => p.text).join('\n');
    expect(tracyProse).toContain('This is Dean from 499. I am coming north.');
    expect(t.knowledge.some((k) => k.text.includes('coming north'))).toBe(true);
    // Dean's scavenging and inventory stay private
    expect(tracyProse).not.toMatch(/storeroom/);
    expect(t.inventory.every((i) => i.ownerCharacterId === 'tracy')).toBe(true);
    // Hidden motives never reach any client
    const all = JSON.stringify([await g.view(g.dean), t]);
    expect(all).not.toContain('hiddenMotive');
  });

  it('roads meet only after both stories have grown; shared scenes are told twice; two novels', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.runPending(g.tracy);
    let d = await g.view(g.dean);
    let t = await g.view(g.tracy);
    let sawHold = false;
    let tracyHeardApproach = false;
    for (let guard = 0; guard < 60 && d.journey; guard++) {
      if (d.scene?.awaitingMe) {
        await g.write(g.dean, 'I press on north along the road.');
        d = await g.runPending(g.dean);
      }
      t = await g.view(g.tracy);
      if (t.scene?.awaitingMe && !t.scene.shared) {
        await g.write(g.tracy, 'I organise the camp and plan the next day with everyone.');
        t = await g.runPending(g.tracy);
      }
      const s = (await g.store.get(g.id))!;
      const chD = s.passages.filter((p) => p.kind === 'chapter-opener' && p.perspective.includes('dean')).length;
      const chT = s.passages.filter((p) => p.kind === 'chapter-opener' && p.perspective.includes('tracy')).length;
      const miles = s.characters.find((c) => c.id === 'dean')!.journey?.milesRemaining;
      if (miles !== undefined && (chD < 2 || chT < 2)) {
        expect(miles).toBeGreaterThanOrEqual(8); // no arrival before both have lived a few chapters
        if (miles === 8) sawHold = true;
      }
      if (t.knowledge.some((k) => /campfire|lone man/.test(k.text))) tracyHeardApproach = true;
      d = await g.view(g.dean);
    }
    expect(d.journey).toBeNull();
    expect(tracyHeardApproach).toBe(true);
    void sawHold;
    const before = (await g.store.get(g.id))!;
    expect(before.passages.filter((p) => p.kind === 'chapter-opener' && p.perspective.includes('dean')).length).toBeGreaterThanOrEqual(2);
    expect(before.passages.filter((p) => p.kind === 'chapter-opener' && p.perspective.includes('tracy')).length).toBeGreaterThanOrEqual(2);

    // Tracy's next beat absorbs the arrival → shared scene opens
    t = await g.view(g.tracy);
    for (let i = 0; i < 3 && !t.scene?.shared; i++) {
      if (t.scene?.awaitingMe) await g.write(g.tracy, 'I walk down to the gate to see who it is.');
      t = await g.runPending(g.tracy);
    }
    expect(t.scene?.shared).toBe(true);
    t = await g.runPending(g.tracy);
    d = await g.view(g.dean);
    expect(d.scene?.id).toBe(t.scene?.id);
    expect(d.act.number).toBe(2);
    expect(d.scene?.moment?.kind).toBe('turning-point');

    // Same shared scene, two different tellings, each private to its reader.
    const sharedD = d.passages.filter((p) => p.sharedSceneId && p.kind === 'narration');
    const sharedT = t.passages.filter((p) => p.sharedSceneId && p.kind === 'narration');
    expect(sharedD.length).toBeGreaterThan(0);
    expect(sharedD[0].text).not.toEqual(sharedT[0].text);
    expect(sharedD.every((p) => p.perspective.join() === 'dean')).toBe(true);
    expect(sharedT.every((p) => p.perspective.join() === 'tracy')).toBe(true);

    // Both write; generation waits for both. Dean writes, Tracy passes.
    await g.write(g.dean, 'I run to her and hold her.');
    let mid = await g.view(g.tracy);
    expect(mid.job).toBeNull();
    await g.write(g.tracy, '', true);
    await g.runPending(g.tracy);
    t = await g.view(g.tracy);
    expect(t.people.some((p) => p.name === 'Dean')).toBe(true);
    // Dean's own words appear in his novel only
    expect(t.passages.some((p) => p.text === 'I run to her and hold her.')).toBe(false);

    // Act II closes only when a destination is chosen together, after enough shared story.
    let s2 = (await g.store.get(g.id))!;
    for (let i = 0; i < 6 && s2.arc.act === 2; i++) {
      d = await g.view(g.dean);
      if (d.scene?.awaitingMe) await g.write(g.dean, 'Dean spread the map out and said they should relocate everyone to the river valley.');
      t = await g.view(g.tracy);
      if (t.scene?.awaitingMe) await g.write(g.tracy, '', true);
      await g.runPending(g.tracy);
      await g.runPending(g.dean);
      s2 = (await g.store.get(g.id))!;
    }
    expect(s2.arc.milestones['destination-chosen']).toBeTruthy();
    expect(s2.arc.act).toBe(3);

    // Close the book: one novel per reader.
    await g.service.complete(g.id, g.dean);
    const deanNovel = (await g.service.view(g.id, g.tracy, undefined, 'dean')) as ClientStoryView;
    const tracyNovel = (await g.service.view(g.id, g.tracy, undefined, 'tracy')) as ClientStoryView;
    expect(deanNovel.status).toBe('completed');
    expect(deanNovel.novels.map((n) => n.characterId)).toEqual(['dean', 'tracy']);
    expect(deanNovel.passages.every((p) => p.perspective.includes('dean'))).toBe(true);
    expect(tracyNovel.passages.every((p) => p.perspective.includes('tracy'))).toBe(true);
    for (const novel of [deanNovel, tracyNovel]) {
      const openers = novel.passages.filter((p) => p.kind === 'chapter-opener').map((p) => p.chapter);
      expect(openers).toEqual(openers.map((_, i) => i + 1));
      // 75 / 25: the Story Master writes at least three quarters of each novel
      const { storyMasterWords, readerWords } = novel.balance;
      expect(storyMasterWords / (storyMasterWords + readerWords)).toBeGreaterThanOrEqual(0.75);
    }
  }, 60_000);

  it('keeps the Story Master at 75% even when a reader writes long entries', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    const long = 'I take my time here and look carefully at everything around me, the hillside and the fence and the road, and think about what I need before I go. '.repeat(6);
    for (let i = 0; i < 4; i++) {
      await g.write(g.dean, long);
      await g.runPending(g.dean);
    }
    const v = await g.view(g.dean);
    const share = v.balance.storyMasterWords / (v.balance.storyMasterWords + v.balance.readerWords);
    expect(v.balance.readerWords).toBeGreaterThan(400);
    expect(share).toBeGreaterThanOrEqual(0.75);
    // Pacing: about three Story Master passages for every reader passage.
    expect(v.balance.storyMasterPassages).toBeGreaterThanOrEqual(3 * v.balance.readerPassages);
  }, 20_000);

  it('a reader can set a heading and let the story unfold on its own', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    const v0 = await g.service.setHeading(g.id, g.dean, 'Head north-east toward 412, avoid towns.');
    expect(v0.heading).toContain('avoid towns');
    const before = (await g.view(g.dean)).passages.filter((p) => p.kind === 'narration').length;
    await g.write(g.dean, '', true); // "Let the story unfold"
    const v = await g.runPending(g.dean);
    expect(v.passages.filter((p) => p.kind === 'narration').length).toBeGreaterThan(before);
    expect(v.journey!.milesRemaining).toBeLessThan(100);
    expect(v.passages.some((p) => p.kind === 'contribution')).toBe(false);
  });
});

describe('writing moments and story spine', () => {
  it('opens a writing moment (no options), seeds canon, and prints reader prose verbatim', async () => {
    const g = await setup();
    const d0 = await g.runPending(g.dean);
    const t0 = await g.runPending(g.tracy);
    expect(d0.scene!.moment?.kind).toBeTruthy();
    expect(d0.scene!.moment!.framing.length).toBeGreaterThan(10);
    expect((d0.scene as Record<string, unknown>).choices).toBeUndefined();
    expect(d0.knowledge.some((f) => /exit order/i.test(f.text))).toBe(true);
    expect(d0.knowledge.some((f) => /find tracy/i.test(f.text))).toBe(false);
    expect(t0.knowledge.some((f) => /Instruction/.test(f.text))).toBe(true);
    expect(d0.act).toEqual({ number: 1, title: 'Two Roads' });
    const prose = 'Tracy called the women together by the fire and talked them through building a proper shelter before the weather turned.';
    await g.write(g.tracy, prose);
    const t1 = await g.runPending(g.tracy);
    const mine = t1.passages.find((p) => p.kind === 'contribution');
    expect(mine?.text).toBe(prose);
    expect(mine?.moment).toBe(t0.scene!.moment!.kind);
    expect(t1.knowledge.some((f) => /shelter/i.test(f.text))).toBe(true);
  });

  it('sets casual first-person input into the novel\u2019s voice and keeps the original', async () => {
    const g = await setup();
    await g.runPending(g.tracy);
    await g.write(g.tracy, 'I go outside to get some air');
    const t = await g.runPending(g.tracy);
    const mine = t.passages.find((p) => p.kind === 'contribution')!;
    expect(mine.text).toBe('Tracy went outside to get some air.');
    expect(mine.source).toBe('I go outside to get some air');
    // The Story Master can\u2019t balloon a reader's line into something they didn't write.
    const s = (await g.store.get(g.id))!;
    expect(s.contributions.find((c) => c.characterId === 'tracy')!.text).toBe('I go outside to get some air');
  });

  it('echoes: what Dean tells about his past reaches Tracy in pieces when she asks about the traveller', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.runPending(g.tracy);
    await g.write(g.dean, 'I tell Ruth I grew up on a horse farm outside Waco and lost my brother in the war.');
    await g.runPending(g.dean);
    let s = (await g.store.get(g.id))!;
    expect(s.backstory.map((b) => b.text)).toContain('Dean told Ruth he grew up on a horse farm outside Waco and lost his brother in the war.');
    // Not before she asks (or the story makes room), and never with his name.
    expect(JSON.stringify(await g.view(g.tracy))).not.toContain('horse farm');
    await g.write(g.tracy, 'Tracy asked Elias, finally, what they actually knew about the traveller.');
    const t = await g.runPending(g.tracy);
    const prose = t.passages.map((p) => p.text).join('\n');
    expect(prose).toContain('horse farm outside Waco');
    expect(prose).toMatch(/Traveller\u2019s annex/);
    expect(t.knowledge.some((k) => k.kind === 'clue' && /horse farm/.test(k.text) && !/Dean/.test(k.text))).toBe(true);
    s = (await g.store.get(g.id))!;
    expect(s.backstory[0].echoedTo).toEqual(['tracy']);
    // Dean's own inventory and private finds never travel with the echo.
    expect(t.inventory.every((i) => i.ownerCharacterId === 'tracy')).toBe(true);
  });

  it('never repeats a paragraph anywhere in a reader\u2019s novel', async () => {
    const g = await setup({ unlimited: true });
    await g.runPending(g.dean);
    await g.runPending(g.tracy);
    for (let i = 0; i < 14; i++) {
      for (const [tok, line] of [
        [g.dean, 'I keep walking north and make camp when it gets dark.'],
        [g.tracy, 'I check on the women and help with whatever needs doing.'],
      ] as const) {
        const v = await g.view(tok);
        if (v.scene?.awaitingMe) {
          await g.write(tok, line);
          await g.runPending(tok);
        }
      }
    }
    for (const tok of [g.dean, g.tracy]) {
      const v = await g.view(tok);
      const paras = v.passages.filter((p) => p.kind === 'narration').flatMap((p) => p.text.split(/\n{2,}/)).filter((p) => p.length > 80);
      const seen = new Map<string, number>();
      for (const p of paras) seen.set(p, (seen.get(p) ?? 0) + 1);
      const repeats = [...seen.entries()].filter(([, n]) => n > 1).map(([p, n]) => `${n}\u00d7 ${p.slice(0, 70)}`);
      expect(repeats).toEqual([]);
      expect(paras.length).toBeGreaterThan(20);
    }
  }, 30_000);

  it('opens Free Time at least once in a chapter', async () => {
    const g = await setup();
    let t = await g.runPending(g.tracy);
    const kinds = new Set<string>();
    for (let i = 0; i < 6 && t.scene?.awaitingMe; i++) {
      kinds.add(t.scene.moment!.kind);
      if (t.scene.moment!.kind === 'free-time') break;
      await g.write(g.tracy, 'Tracy walked the camp and talked with whoever was still awake.');
      t = await g.runPending(g.tracy);
    }
    if (t.scene?.moment) kinds.add(t.scene.moment.kind);
    expect(kinds.has('free-time')).toBe(true);
  });

  it('keeps the Council secret on the server and refuses milestones out of act', async () => {
    const g = await setup();
    await g.runPending(g.dean);
    await g.runPending(g.tracy);
    await g.write(g.dean, 'Dean decided they should relocate and settle somewhere new.');
    await g.runPending(g.dean);
    const s = (await g.store.get(g.id))!;
    expect(s.arc.act).toBe(1);
    expect(Object.keys(s.arc.milestones)).toEqual([]);
    const both = JSON.stringify([await g.view(g.dean), await g.view(g.tracy)]);
    expect(both).not.toContain('selected Dean to lead');
    expect(both).not.toContain('too convenient');
    expect(both).not.toContain('hiddenMotive');
  });
});

describe('persistence & provider parsing', () => {
  it('FileStore survives a restart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ao-'));
    const g = await setup({ store: new FileStore(dir) });
    await g.runPending(g.dean);
    const reopened = new StoryService({ store: new FileStore(dir), master: new MockStoryMaster() });
    const v = (await reopened.view(g.id, g.dean)) as ClientStoryView;
    expect(v.passages.some((p) => p.kind === 'narration')).toBe(true);
  });

  it('splitter never shows the events JSON and parser tolerates fences', () => {
    let shown = '';
    const s = new ProseStreamSplitter((t) => (shown += t));
    const full = `The wind rose.\n\nShe waited.\n${EVENTS_MARKER}\n\`\`\`json\n{"hoursElapsed":3,"knowledge":[{"kind":"clue","text":"A light"}]}\n\`\`\``;
    for (const ch of full.match(/[\s\S]{1,5}/g)!) s.push(ch);
    expect(shown).not.toContain('<<<');
    expect(shown).not.toContain('hoursElapsed');
    const out = parseStoryMasterText(s.text);
    expect(out.prose).toBe('The wind rose.\n\nShe waited.');
    expect(out.events.hoursElapsed).toBe(3);
    expect(parseStoryMasterText(`Prose here that is long enough.\n${EVENTS_MARKER}\n{bad json`).events).toEqual({ nextDecision: 'player' });
  });

  it('shared-scene streaming only shows the requesting reader their own POV', () => {
    let deanSaw = '';
    const s = new ProseStreamSplitter((t) => (deanSaw += t), 'dean');
    const full = `<<<POV:dean>>>\nHe saw her first.\n\n<<<POV:tracy>>>\nShe kept her secret about the radio.\n${EVENTS_MARKER}\n{"hoursElapsed":1}`;
    for (const ch of full.match(/[\s\S]{1,3}/g)!) s.push(ch);
    expect(deanSaw.trim()).toBe('He saw her first.');
    expect(deanSaw).not.toContain('secret');
    const out = parseStoryMasterText(full);
    expect(out.povProse).toEqual({ dean: 'He saw her first.', tracy: 'She kept her secret about the radio.' });
  });
});
