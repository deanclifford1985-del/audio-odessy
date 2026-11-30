// In-browser backend for the standalone preview build: the same StoryService and engine,
// persisted to localStorage, with the deterministic mock Story Master. Two tabs of the same
// browser share storage, so you can take Dean's seat in one tab and Tracy's in another.
import { MockStoryMaster } from '../engine/mock';
import { GameError } from '../engine/state';
import { StoryService } from '../server/service';
import type { SideRecord, Store } from '../server/store';
import type { ID, StoryState } from '../shared/types';
import { ApiError, type Api, type RunResult } from './api';

class LocalStorageStore implements Store {
  readonly kind = 'localStorage';
  private k = (id: string) => `ao.local.story.${id}`;
  private s = (id: string) => `ao.local.side.${id}`;
  async get(id: ID) {
    const raw = localStorage.getItem(this.k(id));
    return raw ? (JSON.parse(raw) as StoryState) : null;
  }
  async create(state: StoryState) {
    localStorage.setItem(this.k(state.id), JSON.stringify(state));
    const idx = JSON.parse(localStorage.getItem('ao.local.index') ?? '[]') as string[];
    localStorage.setItem('ao.local.index', JSON.stringify([...idx, state.id]));
  }
  async put(next: StoryState, expected: number) {
    const cur = await this.get(next.id);
    if (!cur || cur.revision !== expected) return false;
    localStorage.setItem(this.k(next.id), JSON.stringify(next));
    return true;
  }
  async findByJoinCode(code: string) {
    const idx = JSON.parse(localStorage.getItem('ao.local.index') ?? '[]') as string[];
    for (const id of idx) {
      const s = await this.get(id);
      if (s?.joinCode === code) return id;
    }
    return null;
  }
  async getSide(id: ID) {
    return JSON.parse(localStorage.getItem(this.s(id)) ?? '{}') as Record<ID, SideRecord>;
  }
  async patchSide(id: ID, pid: ID, patch: SideRecord) {
    const all = await this.getSide(id);
    all[pid] = { ...all[pid], ...patch };
    localStorage.setItem(this.s(id), JSON.stringify(all));
  }
}

const wrap = async <T,>(p: Promise<T>): Promise<T> => {
  try {
    return await p;
  } catch (e) {
    if (e instanceof GameError) throw new ApiError(e.code, e.message, e.status);
    throw e;
  }
};

export class LocalApi implements Api {
  readonly mode = 'local' as const;
  private svc = new StoryService({ devCheckpoints: true, store: new LocalStorageStore(), master: new MockStoryMaster({ charDelayMs: 14 }) });
  create(b: Parameters<Api['create']>[0]) {
    return wrap(this.svc.create(b));
  }
  join(b: Parameters<Api['join']>[0]) {
    return wrap(this.svc.join(b));
  }
  claim(id: string, t: string, c: string) {
    return wrap(this.svc.claim(id, t, c));
  }
  start(id: string, t: string) {
    return wrap(this.svc.start(id, t));
  }
  view(id: string, t: string, r?: number, novel?: string) {
    return wrap(this.svc.view(id, t, r, novel));
  }
  setHeading(id: string, t: string, h: string) {
    return wrap(this.svc.setHeading(id, t, h));
  }
  contribute(id: string, t: string, b: Parameters<Api['contribute']>[2]) {
    return wrap(this.svc.contribute(id, t, b));
  }
  run(id: string, t: string, j: string, onDelta: (s: string) => void): Promise<RunResult> {
    return wrap(this.svc.runJob(id, t, j, onDelta));
  }
  progress(id: string, t: string, p: string | null, n: number) {
    return wrap(this.svc.progress(id, t, p, n));
  }
  complete(id: string, t: string) {
    return wrap(this.svc.complete(id, t));
  }
  summaries(list: { storyId: string; token: string }[]) {
    return wrap(this.svc.summaries(list));
  }
}
