import { makeService } from '../../src/server/factory';
import type { StoryService } from '../../src/server/service';

let service: Promise<StoryService> | null = null;

function env(name: string): string | undefined {
  // Netlify.env is available in the Functions runtime; fall back to process.env for `netlify dev`.
  const g = globalThis as unknown as { Netlify?: { env: { get(k: string): string | undefined } } };
  return g.Netlify?.env.get(name) ?? process.env[name];
}

export function getService(): Promise<StoryService> {
  service ??= makeService({
    AI_PROVIDER: env('AI_PROVIDER'),
    AI_MODEL: env('AI_MODEL'),
    ANTHROPIC_API_KEY: env('ANTHROPIC_API_KEY'),
    OPENAI_API_KEY: env('OPENAI_API_KEY'),
    MOCK_CHAR_DELAY_MS: env('MOCK_CHAR_DELAY_MS') ?? '0',
    SUPABASE_URL: env('SUPABASE_URL'),
    SUPABASE_SERVICE_ROLE_KEY: env('SUPABASE_SERVICE_ROLE_KEY'),
    ALLOW_MEMORY_STORE: env('ALLOW_MEMORY_STORE'),
    // Without Supabase, stories live in Netlify Blobs: shared by the API and background functions, durable, zero setup.
    USE_NETLIFY_BLOBS: env('USE_NETLIFY_BLOBS') ?? 'true',
    ALLOW_DEV_CHECKPOINTS: env('ALLOW_DEV_CHECKPOINTS'),
  }).catch((e) => {
    service = null;
    throw e;
  });
  return service;
}

export const configError = () =>
  new Response(JSON.stringify({ error: { code: 'config', message: 'The server is not configured yet. See README → Deployment.' } }), {
    status: 503,
    headers: { 'content-type': 'application/json' },
  });
