// Supabase/Postgres store. Uses the service-role key from server env only; tables have RLS enabled
// with no client policies, so browsers can never read story rows directly — every access goes through
// the Netlify function, which checks membership on each request.
// NOTE: written against supabase-js v2; not yet verified against a live project (no credentials provided).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ID, StoryState } from '../shared/types';
import type { SideRecord, Store } from './store';

export class SupabaseStore implements Store {
  readonly kind = 'supabase';
  private db: SupabaseClient;
  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async get(id: ID) {
    const { data, error } = await this.db.from('stories').select('state').eq('id', id).maybeSingle();
    if (error) throw new Error(`store.get failed: ${error.code}`);
    return (data?.state as StoryState) ?? null;
  }

  async create(state: StoryState) {
    const { error } = await this.db.from('stories').insert({
      id: state.id,
      join_code: state.joinCode || null,
      revision: state.revision,
      status: state.status,
      state,
      updated_at: new Date(state.updatedAt).toISOString(),
    });
    if (error) throw new Error(`store.create failed: ${error.code}`);
  }

  async put(next: StoryState, expectedRevision: number) {
    // Atomic compare-and-swap: the UPDATE only matches if nobody committed since we read.
    const { data, error } = await this.db
      .from('stories')
      .update({
        state: next,
        revision: next.revision,
        status: next.status,
        join_code: next.joinCode || null,
        updated_at: new Date(next.updatedAt).toISOString(),
      })
      .eq('id', next.id)
      .eq('revision', expectedRevision)
      .select('id');
    if (error) throw new Error(`store.put failed: ${error.code}`);
    return (data?.length ?? 0) === 1;
  }

  async findByJoinCode(code: string) {
    const { data, error } = await this.db.from('stories').select('id').eq('join_code', code).eq('status', 'lobby').maybeSingle();
    if (error) throw new Error(`store.findByJoinCode failed: ${error.code}`);
    return (data?.id as string) ?? null;
  }

  async getSide(storyId: ID) {
    const { data, error } = await this.db.from('participant_side').select('participant_id, last_seen_at, progress').eq('story_id', storyId);
    if (error) throw new Error(`store.getSide failed: ${error.code}`);
    const out: Record<ID, SideRecord> = {};
    for (const r of data ?? []) out[r.participant_id] = { lastSeenAt: r.last_seen_at ?? undefined, progress: r.progress ?? undefined };
    return out;
  }

  async patchSide(storyId: ID, participantId: ID, patch: SideRecord) {
    const row: Record<string, unknown> = { story_id: storyId, participant_id: participantId };
    if (patch.lastSeenAt !== undefined) row.last_seen_at = patch.lastSeenAt;
    if (patch.progress !== undefined) row.progress = patch.progress;
    const { error } = await this.db.from('participant_side').upsert(row, { onConflict: 'story_id,participant_id' });
    if (error) throw new Error(`store.patchSide failed: ${error.code}`);
  }
}
