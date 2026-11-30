// The Netlify Blobs store, against Netlify's own local Blobs server. Two StoryService instances stand in for
// the two Netlify functions (the API and the background generator), which share no memory.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BlobsServer } from '@netlify/blobs/server';
import { setEnvironmentContext } from '@netlify/blobs';
import { MockStoryMaster } from '../src/engine/mock';
import { RateLimiter, StoryService } from '../src/server/service';
import { BlobsStore } from '../src/server/blobsStore';
import type { ClientStoryView } from '../src/shared/types';

const noLimit = { allow: () => true } as unknown as RateLimiter;
let server: BlobsServer;

beforeAll(async () => {
  server = new BlobsServer({ directory: mkdtempSync(join(tmpdir(), 'blobs-')), token: 'test-token', port: 0 });
  const { port } = await server.start();
  setEnvironmentContext({ siteID: 'site-1', token: 'test-token', edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}` });
});
afterAll(async () => {
  await server?.stop();
});

describe('Netlify Blobs store', () => {
  it('the API and the background function share stories, and commits are compare-and-swap', async () => {
    const api = new StoryService({ store: new BlobsStore('test-a'), master: new MockStoryMaster(), limiter: noLimit });
    const background = new StoryService({ store: new BlobsStore('test-a'), master: new MockStoryMaster(), limiter: noLimit });
    const host = await api.create({ title: 'Ashfall', scenarioId: 'ashfall-forgotten-lineage', seats: 2, name: 'Dean' });
    const guest = await api.join({ code: host.view.joinCode!, name: 'Tracy' });
    await api.claim(host.storyId, host.token, 'dean');
    await api.claim(host.storyId, guest.token, 'tracy');
    await api.start(host.storyId, host.token);
    let v = (await api.view(host.storyId, host.token)) as ClientStoryView;
    expect(v.job?.status).toBe('queued');
    // A different instance (the background function) writes the page.
    await background.runJob(host.storyId, host.token, v.job!.id);
    v = (await api.view(host.storyId, host.token)) as ClientStoryView;
    expect(v.job).toBeNull();
    expect(v.passages.some((p) => p.kind === 'narration' && /summons/.test(p.text))).toBe(true);
    // The join code is spent once the book opens.
    await expect(api.join({ code: host.view.joinCode!, name: 'X' })).rejects.toThrow();

    const store = new BlobsStore('test-a');
    const s = (await store.get(host.storyId))!;
    expect(await store.put({ ...s, revision: s.revision + 1 }, s.revision - 1)).toBe(false); // stale writer loses
    expect(await store.put({ ...s, revision: s.revision + 1 }, s.revision)).toBe(true);
    await store.patchSide(host.storyId, 'p1', { lastSeenAt: 5 });
    await store.patchSide(host.storyId, 'p2', { lastSeenAt: 6 });
    expect(Object.keys(await store.getSide(host.storyId))).toEqual(expect.arrayContaining(['p1', 'p2']));
  });
});
