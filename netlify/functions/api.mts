import type { Config, Context } from '@netlify/functions';
import { handleApi } from '../../src/server/http';
import { configError, getService } from '../lib/service';

export default async (req: Request, context: Context) => {
  let service;
  try {
    service = await getService();
  } catch (e) {
    console.error('[audio-odessy] configuration error:', e instanceof Error ? e.message : 'unknown');
    return configError();
  }
  return handleApi(req, service, context.ip ?? 'unknown');
};

export const config: Config = { path: '/api/*' };
