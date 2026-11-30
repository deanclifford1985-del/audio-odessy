// Netlify Blobs store: durable, shared by every function instance on the site (the API function and the
// background generator see the same stories), with no database to set up. Writes are compare-and-swap on
// the blob's ETag, so two readers committing at once can never overwrite each other.
import { getStore, type Store as BlobStore } from '@netlify/blobs';
import type { ID, StoryState } from '../shared/types';
import type { SideRecord, Store } from './store';

const storyKey = (id: ID) => `story/${id}`;
const codeKey = (code: string) => `code/${code}`;
const sideKey = (id: ID) => `side/${id}`;

export class BlobsStore implements Store {
  readonly kind = 'netlify-blobs';
  private blobs: BlobStore;

  constructor(name = 'audio-odessy') {
    this.blobs = getStore({ name, consistency: 'strong' });
  }

  async get(id: ID) {
    return ((await this.blobs.get(storyKey(id), { type: 'json' })) as StoryState | null) ?? null;
  }

  async create(state: StoryState) {
    const r = await this.blobs.setJSON(storyKey(state.id), state, { onlyIfNew: true });
    if (!r.modified) throw new Error('duplicate story id');
    if (state.joinCode) await this.blobs.setJSON(codeKey(state.joinCode), { id: state.id });
  }

  async put(next: StoryState, expectedRevision: number) {
    const cur = await this.blobs.getWithMetadata(storyKey(next.id), { type: 'json' });
    if (!cur || !cur.etag || (cur.data as StoryState).revision !== expectedRevision) return false;
    const r = await this.blobs.setJSON(storyKey(next.id), next, { onlyIfMatch: cur.etag });
    if (!r.modified) return false;
    const prevCode = (cur.data as StoryState).joinCode;
    if (prevCode && prevCode !== next.joinCode) await this.blobs.delete(codeKey(prevCode)).catch(() => undefined);
    return true;
  }

  async findByJoinCode(code: string) {
    const hit = (await this.blobs.get(codeKey(code), { type: 'json' })) as { id: ID } | null;
    if (!hit) return null;
    const s = await this.get(hit.id);
    return s && s.joinCode === code && s.status === 'lobby' ? hit.id : null;
  }

  async getSide(id: ID) {
    return ((await this.blobs.get(sideKey(id), { type: 'json' })) as Record<ID, SideRecord> | null) ?? {};
  }

  async patchSide(id: ID, pid: ID, patch: SideRecord) {
    // Presence and reading position: retry a few times on a concurrent write, then give up quietly.
    for (let attempt = 0; attempt < 4; attempt++) {
      const cur = await this.blobs.getWithMetadata(sideKey(id), { type: 'json' });
      const rec = ((cur?.data as Record<ID, SideRecord> | undefined) ?? {}) as Record<ID, SideRecord>;
      rec[pid] = { ...rec[pid], ...patch };
      const r = cur?.etag ? await this.blobs.setJSON(sideKey(id), rec, { onlyIfMatch: cur.etag }) : await this.blobs.setJSON(sideKey(id), rec, { onlyIfNew: true });
      if (r.modified) return;
    }
  }
}
