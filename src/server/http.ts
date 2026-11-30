import { GameError } from '../engine/state';
import type { StoryService } from './service';

const MAX_BODY = 32_000;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

function errorResponse(e: unknown) {
  if (e instanceof GameError) return json({ error: { code: e.code, message: e.message } }, e.status);
  // Never echo internals or secrets; log only the error name/message server-side.
  console.error('[audio-odessy] unexpected error:', e instanceof Error ? e.message : 'unknown');
  return json({ error: { code: 'server_error', message: 'Something went wrong on the server.' } }, 500);
}

export async function handleApi(req: Request, service: StoryService, ip: string): Promise<Response> {
  try {
    if (req.method !== 'POST') return json({ error: { code: 'method', message: 'POST only' } }, 405);
    const url = new URL(req.url);
    const action = url.pathname.replace(/^.*\/api\//, '').replace(/\/$/, '');
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: { code: 'too_large', message: 'Request too large.' } }, 413);
    let body: Record<string, any> = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return json({ error: { code: 'bad_json', message: 'Invalid JSON.' } }, 400);
    }
    const auth = req.headers.get('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const storyId = String(body.storyId ?? '');

    switch (action) {
      case 'health':
        return json({ ok: true, provider: service.providerName, devCheckpoints: service.devCheckpoints });
      case 'create':
        return json(await service.create(body, ip));
      case 'join':
        return json(await service.join(body, ip));
      case 'claim':
        return json(await service.claim(storyId, token, body.characterId));
      case 'start':
        return json(await service.start(storyId, token));
      case 'view':
        return json(await service.view(storyId, token, typeof body.knownRevision === 'number' ? body.knownRevision : undefined, typeof body.novel === 'string' ? body.novel : undefined));
      case 'heading':
        return json(await service.setHeading(storyId, token, body.heading));
      case 'contribute':
        return json(await service.contribute(storyId, token, body));
      case 'progress':
        return json(await service.progress(storyId, token, body.passageId ?? null, Number(body.paragraph ?? 0)));
      case 'complete':
        return json(await service.complete(storyId, token));
      case 'summaries':
        return json(await service.summaries(body.stories));
      case 'run':
        return streamRun(service, storyId, token, String(body.jobId ?? ''));
      default:
        return json({ error: { code: 'not_found', message: 'Unknown action.' } }, 404);
    }
  } catch (e) {
    return errorResponse(e);
  }
}

/** NDJSON stream: {"t":"delta","text":...}* then {"t":"done","committed":bool,"view":...} or {"t":"error",...}. */
function streamRun(service: StoryService, storyId: string, token: string, jobId: string): Response {
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (o: unknown) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(o) + '\n'));
        } catch {
          /* client went away — generation still commits server-side */
        }
      };
      try {
        const res = await service.runJob(storyId, token, jobId, (text) => send({ t: 'delta', text }));
        send({ t: 'done', committed: res.committed, view: res.view });
      } catch (e) {
        const err = e instanceof GameError ? { code: e.code, message: e.message, status: e.status } : { code: 'server_error', message: 'Something went wrong on the server.', status: 500 };
        if (!(e instanceof GameError)) console.error('[audio-odessy] run failed:', e instanceof Error ? e.message : 'unknown');
        send({ t: 'error', error: err });
      } finally {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  });
}
