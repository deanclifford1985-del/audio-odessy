import type { ClientStoryView, StorySummary } from '../shared/types';

export type ViewResult = ClientStoryView | { unchanged: true; revision: number };
export interface RunResult {
  committed: boolean;
  view: ClientStoryView;
}
export class ApiError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

export interface Api {
  readonly mode: 'http' | 'local';
  create(body: { title: string; scenarioId: string; seats: number; name: string; checkpointId?: string }): Promise<{ storyId: string; token: string; view: ClientStoryView }>;
  join(body: { code: string; name: string }): Promise<{ storyId: string; token: string; view: ClientStoryView }>;
  claim(storyId: string, token: string, characterId: string): Promise<ClientStoryView>;
  start(storyId: string, token: string): Promise<ClientStoryView>;
  view(storyId: string, token: string, knownRevision?: number, novel?: string): Promise<ViewResult>;
  setHeading(storyId: string, token: string, heading: string): Promise<ClientStoryView>;
  contribute(
    storyId: string,
    token: string,
    body: { idempotencyKey: string; text?: string; pass?: boolean; expectedSceneId?: string },
  ): Promise<{ contributionId: string; jobId: string | null; duplicate: boolean; view: ClientStoryView }>;
  run(storyId: string, token: string, jobId: string, onDelta: (t: string) => void): Promise<RunResult>;
  progress(storyId: string, token: string, passageId: string | null, paragraph: number): Promise<unknown>;
  complete(storyId: string, token: string): Promise<ClientStoryView>;
  summaries(list: { storyId: string; token: string }[]): Promise<(StorySummary | null)[]>;
}

class HttpApi implements Api {
  readonly mode = 'http' as const;
  constructor(private base = '/api') {}
  private async post<T>(action: string, body: unknown, token?: string): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.base}/${action}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ApiError('offline', 'Can’t reach the library right now. Check your connection.', 0);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(data?.error?.code ?? 'error', data?.error?.message ?? 'Something went wrong.', res.status);
    return data as T;
  }
  create(body: Parameters<Api['create']>[0]) {
    return this.post<Awaited<ReturnType<Api['create']>>>('create', body);
  }
  join(body: Parameters<Api['join']>[0]) {
    return this.post<Awaited<ReturnType<Api['join']>>>('join', body);
  }
  claim(storyId: string, token: string, characterId: string) {
    return this.post<ClientStoryView>('claim', { storyId, characterId }, token);
  }
  start(storyId: string, token: string) {
    return this.post<ClientStoryView>('start', { storyId }, token);
  }
  view(storyId: string, token: string, knownRevision?: number, novel?: string) {
    return this.post<ViewResult>('view', { storyId, knownRevision, novel }, token);
  }
  setHeading(storyId: string, token: string, heading: string) {
    return this.post<ClientStoryView>('heading', { storyId, heading }, token);
  }
  contribute(storyId: string, token: string, body: Parameters<Api['contribute']>[2]) {
    return this.post<Awaited<ReturnType<Api['contribute']>>>('contribute', { storyId, ...body }, token);
  }
  progress(storyId: string, token: string, passageId: string | null, paragraph: number) {
    return this.post('progress', { storyId, passageId, paragraph }, token);
  }
  complete(storyId: string, token: string) {
    return this.post<ClientStoryView>('complete', { storyId }, token);
  }
  summaries(list: { storyId: string; token: string }[]) {
    return this.post<(StorySummary | null)[]>('summaries', { stories: list });
  }
  async run(storyId: string, token: string, jobId: string, onDelta: (t: string) => void): Promise<RunResult> {
    if (import.meta.env.VITE_GENERATION_MODE === 'background') return this.runInBackground(storyId, token, jobId);
    let res: Response;
    try {
      res = await fetch(`${this.base}/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ storyId, jobId }),
      });
    } catch {
      throw new ApiError('offline', 'Lost the connection while the page was being written.', 0);
    }
    if (!res.ok || !res.body) {
      const data = await res.json().catch(() => null);
      throw new ApiError(data?.error?.code ?? 'error', data?.error?.message ?? 'Something went wrong.', res.status);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let result: RunResult | null = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1);
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.t === 'delta') onDelta(msg.text);
        else if (msg.t === 'done') result = { committed: msg.committed, view: msg.view };
        else if (msg.t === 'error') throw new ApiError(msg.error.code, msg.error.message, msg.error.status);
      }
    }
    // Stream ended early (e.g. platform timeout). The job may still commit; the caller polls.
    if (!result) throw new ApiError('stream_cut', 'The connection closed before the page was finished.', 0);
    return result;
  }

  /** Durable mode: kick off a Netlify background function, then poll until the job commits or fails. */
  private async runInBackground(storyId: string, token: string, jobId: string): Promise<RunResult> {
    const res = await fetch('/.netlify/functions/generate-background', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ storyId, jobId }),
    }).catch(() => null);
    if (!res || (res.status !== 202 && !res.ok)) throw new ApiError('offline', 'Couldn\u2019t reach the Story Master. Try again.', 0);
    const started = Date.now();
    await new Promise((r) => setTimeout(r, 1500));
    while (Date.now() - started < 15 * 60_000) {
      const v = await this.view(storyId, token).catch(() => null);
      if (v && !('unchanged' in v)) {
        if (!v.job || v.job.id !== jobId) return { committed: true, view: v };
        if (v.job.status === 'failed') throw new ApiError('generation_failed', v.job.error ?? 'The Story Master could not finish this page.', 502);
        if (v.job.status === 'queued' && Date.now() - started > 25_000) throw new ApiError('stream_cut', 'The page has not started yet.', 0);
      }
      await new Promise((r) => setTimeout(r, 1800));
    }
    throw new ApiError('stream_cut', 'Still writing\u2026', 0);
  }
}

let instance: Promise<Api> | null = null;
export function getApi(): Promise<Api> {
  instance ??= (async () => {
    if (import.meta.env.VITE_API_MODE === 'local') {
      const { LocalApi } = await import('./localApi');
      return new LocalApi();
    }
    return new HttpApi();
  })();
  return instance;
}

// ───────────── Seat keys kept on this device ─────────────

export interface SeatRecord {
  storyId: string;
  token: string;
  title: string;
  lastOpened: number;
}
const SEATS_KEY = 'ao.seats.v1';

export function loadSeats(): SeatRecord[] {
  try {
    const raw = localStorage.getItem(SEATS_KEY);
    const list = raw ? (JSON.parse(raw) as SeatRecord[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
export function saveSeat(rec: SeatRecord) {
  const list = loadSeats().filter((s) => s.storyId !== rec.storyId);
  list.unshift(rec);
  try {
    localStorage.setItem(SEATS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    /* storage unavailable: seat lives for this session only */
  }
}
export function touchSeat(storyId: string, title?: string) {
  const s = loadSeats().find((x) => x.storyId === storyId);
  if (s) saveSeat({ ...s, title: title ?? s.title, lastOpened: Date.now() });
}

/** A portable seat key lets a reader move to another device: storyId + token. */
export function encodeSeatKey(s: SeatRecord) {
  return `AO1.${s.storyId}.${s.token}`;
}
export function decodeSeatKey(k: string): { storyId: string; token: string } | null {
  const m = k.trim().match(/^AO1\.(sto_[a-z0-9]{16})\.([0-9a-f]{64})$/);
  return m ? { storyId: m[1], token: m[2] } : null;
}

export function newIdempotencyKey() {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return 'ik_' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
