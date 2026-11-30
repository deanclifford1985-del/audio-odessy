import type { ID, ReadingProgress, StoryState } from '../shared/types';

/** Per-participant data that changes often (presence, reading position). Kept out of the canonical
 *  aggregate so frequent writes never conflict with story commits or bump the story revision. */
export interface SideRecord {
  lastSeenAt?: number;
  progress?: ReadingProgress;
}

export interface Store {
  readonly kind: string;
  get(storyId: ID): Promise<StoryState | null>;
  create(state: StoryState): Promise<void>;
  /** Compare-and-swap: persist `next` only if the stored revision still equals `expectedRevision`. */
  put(next: StoryState, expectedRevision: number): Promise<boolean>;
  findByJoinCode(code: string): Promise<ID | null>;
  getSide(storyId: ID): Promise<Record<ID, SideRecord>>;
  patchSide(storyId: ID, participantId: ID, patch: SideRecord): Promise<void>;
}

export class MemoryStore implements Store {
  readonly kind: string = 'memory';
  protected stories = new Map<ID, string>();
  protected side = new Map<ID, Record<ID, SideRecord>>();

  async get(id: ID) {
    const raw = this.stories.get(id);
    return raw ? (JSON.parse(raw) as StoryState) : null;
  }
  async create(state: StoryState) {
    if (this.stories.has(state.id)) throw new Error('duplicate story id');
    this.stories.set(state.id, JSON.stringify(state));
    await this.flush(state.id);
  }
  async put(next: StoryState, expectedRevision: number) {
    // Single-threaded JS: read-check-write here is atomic within one process.
    const raw = this.stories.get(next.id);
    if (!raw) return false;
    const cur = JSON.parse(raw) as StoryState;
    if (cur.revision !== expectedRevision) return false;
    this.stories.set(next.id, JSON.stringify(next));
    await this.flush(next.id);
    return true;
  }
  async findByJoinCode(code: string) {
    for (const [id, raw] of this.stories) {
      const s = JSON.parse(raw) as StoryState;
      if (s.joinCode && s.joinCode === code) return id;
    }
    return null;
  }
  async getSide(id: ID) {
    return structuredClone(this.side.get(id) ?? {});
  }
  async patchSide(id: ID, pid: ID, patch: SideRecord) {
    const rec = this.side.get(id) ?? {};
    rec[pid] = { ...rec[pid], ...patch };
    this.side.set(id, rec);
    await this.flushSide(id);
  }
  protected async flush(_id: ID) {}
  protected async flushSide(_id: ID) {}
}

/** Local development store: memory plus JSON files under a data directory (survives dev-server restarts). */
export class FileStore extends MemoryStore {
  readonly kind = 'file';
  private ready: Promise<void>;
  constructor(private dir: string) {
    super();
    this.ready = this.load();
  }
  private async fs() {
    const fs = await import('node:fs/promises');
    const path = await import('node:path');
    return { fs, path };
  }
  private async load() {
    const { fs, path } = await this.fs();
    await fs.mkdir(this.dir, { recursive: true });
    for (const f of await fs.readdir(this.dir)) {
      const full = path.join(this.dir, f);
      if (f.endsWith('.story.json')) this.stories.set(f.replace('.story.json', ''), await fs.readFile(full, 'utf8'));
      if (f.endsWith('.side.json')) this.side.set(f.replace('.side.json', ''), JSON.parse(await fs.readFile(full, 'utf8')));
    }
  }
  override async get(id: ID) {
    await this.ready;
    return super.get(id);
  }
  override async findByJoinCode(code: string) {
    await this.ready;
    return super.findByJoinCode(code);
  }
  override async getSide(id: ID) {
    await this.ready;
    return super.getSide(id);
  }
  override async put(next: StoryState, rev: number) {
    await this.ready;
    return super.put(next, rev);
  }
  override async create(s: StoryState) {
    await this.ready;
    return super.create(s);
  }
  protected override async flush(id: ID) {
    const { fs, path } = await this.fs();
    await fs.mkdir(this.dir, { recursive: true });
    // A unique temp file per write: two commits flushing at once must never rename each other's file.
    const tmp = path.join(this.dir, `${id}.story.json.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
    await fs.writeFile(tmp, this.stories.get(id)!);
    await fs.rename(tmp, path.join(this.dir, `${id}.story.json`));
  }
  protected override async flushSide(id: ID) {
    const { fs, path } = await this.fs();
    await fs.mkdir(this.dir, { recursive: true });
    const tmp = path.join(this.dir, `${id}.side.json.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
    await fs.writeFile(tmp, JSON.stringify(this.side.get(id) ?? {}));
    await fs.rename(tmp, path.join(this.dir, `${id}.side.json`));
  }
}
