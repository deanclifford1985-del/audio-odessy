import { newSessionToken, normaliseJoinCode, sha256Hex } from '../shared/ids';
import type { ClientStoryView, ID, StoryState, StorySummary } from '../shared/types';
import { applyOutput, buildMasterInput, claimJob, failJob, submitContribution } from '../engine/loop';
import type { StoryMaster } from '../engine/provider';
import {
  GameError,
  buildSummary,
  buildView,
  claimCharacter,
  completeStory,
  createStory,
  findParticipant,
  joinStory,
  saveProgress,
  setHeading,
  startStory,
} from '../engine/state';
import type { Store } from './store';

export class RateLimiter {
  private hits = new Map<string, number[]>();
  /** Best effort: in serverless this is per-instance. Pair with platform rate limiting in production. */
  allow(key: string, limit: number, windowMs: number, now = Date.now()) {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= limit) {
      this.hits.set(key, list);
      return false;
    }
    list.push(now);
    this.hits.set(key, list);
    if (this.hits.size > 5000) for (const k of [...this.hits.keys()].slice(0, 1000)) this.hits.delete(k);
    return true;
  }
}

export interface ServiceOptions {
  store: Store;
  master: StoryMaster;
  now?: () => number;
  limiter?: RateLimiter;
  /** Allow developer checkpoints (never on by default in production). */
  devCheckpoints?: boolean;
}

export class StoryService {
  private store: Store;
  private master: StoryMaster;
  private now: () => number;
  private limiter: RateLimiter;
  readonly devCheckpoints: boolean;

  constructor(opts: ServiceOptions) {
    this.devCheckpoints = !!opts.devCheckpoints;
    this.store = opts.store;
    this.master = opts.master;
    this.now = opts.now ?? Date.now;
    this.limiter = opts.limiter ?? new RateLimiter();
  }

  get providerName() {
    return this.master.name;
  }

  private limit(key: string, limit: number, windowMs: number) {
    if (!this.limiter.allow(key, limit, windowMs, this.now())) throw new GameError('rate_limited', 'Too many attempts. Please wait a moment.', 429);
  }

  private async load(storyId: ID): Promise<StoryState> {
    if (typeof storyId !== 'string' || !/^sto_[a-z0-9]{16}$/.test(storyId)) throw new GameError('not_found', 'Story not found.', 404);
    const s = await this.store.get(storyId);
    if (!s) throw new GameError('not_found', 'Story not found.', 404);
    // Stories saved before the story spine existed start in Act I (or II if their roads already met).
    s.arc ??= { act: s.scenes.some((x) => x.shared) ? 2 : 1, milestones: {}, actBeats: 0 };
    s.backstory ??= [];
    return s;
  }

  private async auth(state: StoryState, token: string): Promise<ID> {
    if (typeof token !== 'string' || token.length !== 64) throw new GameError('unauthorised', 'Your seat key is missing.', 401);
    const h = await sha256Hex(token);
    const p = state.participants.find((x) => x.sessionTokenHash === h);
    if (!p) throw new GameError('not_member', 'You are not part of this story.', 403);
    return p.id;
  }

  /** Optimistic transaction: re-reads and re-applies on revision conflict. */
  private async mutate<T>(storyId: ID, token: string | null, fn: (s: StoryState, participantId: ID | null, now: number) => T): Promise<{ state: StoryState; result: T; participantId: ID | null }> {
    for (let attempt = 0; attempt < 8; attempt++) {
      const s = await this.load(storyId);
      const pid = token ? await this.auth(s, token) : null;
      const before = s.revision;
      const now = this.now();
      const result = fn(s, pid, now);
      s.revision = before + 1;
      s.updatedAt = now;
      if (await this.store.put(s, before)) return { state: s, result, participantId: pid };
      await new Promise((r) => setTimeout(r, 15 + Math.random() * 40 * (attempt + 1)));
    }
    throw new GameError('conflict', 'The story was busy. Please try again.', 409);
  }

  private async viewFor(state: StoryState, pid: ID, novel?: string): Promise<ClientStoryView> {
    const side = await this.store.getSide(state.id);
    const merged = structuredClone(state);
    for (const p of merged.participants) p.lastSeenAt = Math.max(p.lastSeenAt, side[p.id]?.lastSeenAt ?? 0);
    for (const [id, rec] of Object.entries(side)) if (rec.progress) merged.readingProgress[id] = rec.progress;
    return buildView(merged, pid, this.now(), { novel });
  }

  // ───────────── Public operations ─────────────

  async create(body: { title?: string; scenarioId?: string; seats?: number; name?: string; checkpointId?: string }, ip = 'local') {
    this.limit(`create:${ip}`, 10, 3600_000);
    const checkpointId = body.checkpointId ? String(body.checkpointId) : undefined;
    if (checkpointId && !this.devCheckpoints) throw new GameError('checkpoints_off', 'Developer checkpoints are not enabled on this server.', 403);
    const token = newSessionToken();
    const { state, participantId } = createStory({
      title: String(body.title ?? ''),
      scenarioId: String(body.scenarioId ?? 'after-the-silence'),
      seats: Number(body.seats ?? 2),
      hostName: String(body.name ?? ''),
      tokenHash: await sha256Hex(token),
      now: this.now(),
      checkpointId,
    });
    await this.store.create(state);
    return { storyId: state.id, token, view: await this.viewFor(state, participantId) };
  }

  async join(body: { code?: string; name?: string }, ip = 'local') {
    this.limit(`join:${ip}`, 12, 10 * 60_000);
    const code = normaliseJoinCode(String(body.code ?? ''));
    if (!code) throw new GameError('bad_code', 'That access code doesn’t look right.');
    const storyId = await this.store.findByJoinCode(code);
    if (!storyId) throw new GameError('bad_code', 'No story is waiting with that access code.', 404);
    const token = newSessionToken();
    const tokenHash = await sha256Hex(token);
    const { state, result: pid } = await this.mutate(storyId, null, (s, _p, now) => {
      if (s.joinCode !== code) throw new GameError('bad_code', 'No story is waiting with that access code.', 404);
      return joinStory(s, { name: String(body.name ?? ''), tokenHash, now });
    });
    return { storyId, token, view: await this.viewFor(state, pid) };
  }

  async claim(storyId: ID, token: string, characterId: string) {
    const { state, participantId } = await this.mutate(storyId, token, (s, pid) => claimCharacter(s, pid!, String(characterId)));
    return this.viewFor(state, participantId!);
  }

  async start(storyId: ID, token: string) {
    const { state, participantId } = await this.mutate(storyId, token, (s, pid, now) => startStory(s, pid!, now));
    return this.viewFor(state, participantId!);
  }

  async view(storyId: ID, token: string, knownRevision?: number, novel?: string): Promise<ClientStoryView | { unchanged: true; revision: number }> {
    const s = await this.load(storyId);
    const pid = await this.auth(s, token);
    const now = this.now();
    const side = await this.store.getSide(storyId);
    if ((side[pid]?.lastSeenAt ?? 0) < now - 10_000) await this.store.patchSide(storyId, pid, { lastSeenAt: now });
    if (knownRevision === s.revision && s.status !== 'lobby' && !s.generationJobs.some((j) => j.status === 'running')) {
      // Presence changes still matter in the lobby and while jobs run; otherwise skip the payload.
      return { unchanged: true, revision: s.revision };
    }
    return this.viewFor(s, pid, novel);
  }

  async setHeading(storyId: ID, token: string, heading: string) {
    const { state, participantId } = await this.mutate(storyId, token, (s, pid) => setHeading(s, pid!, String(heading ?? '')));
    return this.viewFor(state, participantId!);
  }

  async contribute(storyId: ID, token: string, body: { idempotencyKey?: string; text?: string; pass?: boolean; expectedSceneId?: string; expectedBeat?: number }) {
    this.limit(`contribute:${token.slice(0, 16)}`, 20, 60_000);
    const { state, result, participantId } = await this.mutate(storyId, token, (s, pid, now) =>
      submitContribution(
        s,
        pid!,
        {
          idempotencyKey: String(body.idempotencyKey ?? ''),
          text: typeof body.text === 'string' ? body.text : '',
          pass: !!body.pass,
          expectedSceneId: typeof body.expectedSceneId === 'string' ? body.expectedSceneId : undefined,
          expectedBeat: typeof body.expectedBeat === 'number' ? body.expectedBeat : undefined,
        },
        now,
      ),
    );
    return { ...result, view: await this.viewFor(state, participantId!) };
  }

  /**
   * Runs a queued (or failed / lease-expired) generation job. Prose is streamed through onDelta and is
   * PROVISIONAL until the commit succeeds; nothing in the canonical state changes until then.
   */
  async runJob(storyId: ID, token: string, jobId: ID, onDelta?: (t: string) => void) {
    this.limit(`run:${token.slice(0, 16)}`, 30, 60_000);
    const claimed = await this.mutate(storyId, token, (s, pid, now) => {
      const job = claimJob(s, String(jobId), pid!, now);
      return { attempt: job.attempts, input: buildMasterInput(s, job), pov: s.participants.find((p) => p.id === pid)?.characterId ?? undefined };
    });
    const { attempt, input, pov } = claimed.result;
    let output;
    try {
      output = await this.master.generate(input, onDelta, pov);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      await this.mutate(storyId, token, (s, _p, now) => failJob(s, jobId, attempt, `The Story Master paused: ${msg}`, now)).catch(() => {});
      throw new GameError('generation_failed', 'The Story Master could not finish this page. Your words are safe — try again.', 502);
    }
    try {
      const { state, result: committed, participantId } = await this.mutate(storyId, token, (s, _p, now) => applyOutput(s, jobId, attempt, output, now));
      return { committed, view: await this.viewFor(state, participantId!) };
    } catch (e) {
      if (e instanceof GameError && e.code === 'bad_output') {
        await this.mutate(storyId, token, (s, _p, now) => failJob(s, jobId, attempt, e.message, now)).catch(() => {});
      }
      throw e;
    }
  }

  async progress(storyId: ID, token: string, passageId: string | null, paragraph: number) {
    const s = await this.load(storyId);
    const pid = await this.auth(s, token);
    const tmp = structuredClone(s);
    saveProgress(tmp, pid, passageId, paragraph, this.now()); // validates
    await this.store.patchSide(storyId, pid, { progress: tmp.readingProgress[pid], lastSeenAt: this.now() });
    return { ok: true };
  }

  async complete(storyId: ID, token: string) {
    const { state, participantId } = await this.mutate(storyId, token, (s, pid, now) => completeStory(s, pid!, now));
    return this.viewFor(state, participantId!);
  }

  async summaries(list: { storyId: string; token: string }[]): Promise<(StorySummary | null)[]> {
    return Promise.all(
      (Array.isArray(list) ? list.slice(0, 50) : []).map(async ({ storyId, token }) => {
        try {
          const s = await this.load(storyId);
          const pid = await this.auth(s, token);
          findParticipant(s, pid);
          return buildSummary(s, pid);
        } catch {
          return null;
        }
      }),
    );
  }
}
