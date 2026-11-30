import { storyMasterFromEnv, type ProviderEnv } from '../engine/provider';
import { StoryService } from './service';
import { MemoryStore, type Store } from './store';

export interface ServerEnv extends ProviderEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ALLOW_MEMORY_STORE?: string;
  DATA_DIR?: string;
}

export async function makeStore(env: ServerEnv, opts: { local?: boolean } = {}): Promise<Store> {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    const { SupabaseStore } = await import('./supabaseStore');
    return new SupabaseStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }
  if (opts.local) {
    const { FileStore } = await import('./store');
    return new FileStore(env.DATA_DIR || '.data');
  }
  if (env.ALLOW_MEMORY_STORE === 'true') return new MemoryStore(); // demo only: data vanishes when the function instance recycles
  throw new Error('No database configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or ALLOW_MEMORY_STORE=true for a throwaway demo).');
}

export async function makeService(env: ServerEnv, opts: { local?: boolean } = {}) {
  return new StoryService({ store: await makeStore(env, opts), master: await storyMasterFromEnv(env) });
}
