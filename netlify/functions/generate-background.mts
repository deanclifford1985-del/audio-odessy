// Durable generation: Netlify background functions return 202 immediately and may run for up to
// 15 minutes, so a slow Story Master never hits the 10 s synchronous/streaming limit. The job's
// lease + revision check make this safe to call more than once; the client polls for the commit.
import type { Context } from '@netlify/functions';
import { GameError } from '../../src/engine/state';
import { getService } from '../lib/service';

export default async (req: Request, _context: Context) => {
  try {
    const auth = req.headers.get('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const body = (await req.json().catch(() => ({}))) as { storyId?: string; jobId?: string };
    const service = await getService();
    await service.runJob(String(body.storyId ?? ''), token, String(body.jobId ?? ''));
  } catch (e) {
    // Failures are recorded on the job itself (status 'failed'); readers see a retry button.
    if (!(e instanceof GameError)) console.error('[audio-odessy] background generation failed:', e instanceof Error ? e.message : 'unknown');
  }
};
