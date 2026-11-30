-- Audio Odessy — initial schema
-- v1 persists each story as one authoritative JSONB aggregate guarded by a revision number
-- (atomic compare-and-swap on UPDATE ... WHERE revision = $expected). The aggregate contains
-- participants, characters, scenes, passages, contributions, world_events, character_knowledge,
-- locations, inventory_items, inventory_events, npcs, relationships and generation_jobs, each with
-- stable IDs, so it can be normalised into separate tables later without changing the API.
-- Frequently-written per-reader data (presence, reading position) lives in participant_side so it
-- never conflicts with story commits.

create table if not exists public.stories (
  id           text primary key,
  join_code    text unique,
  status       text not null check (status in ('lobby','active','completed')),
  revision     integer not null default 0,
  state        jsonb not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists stories_join_code_idx on public.stories (join_code) where join_code is not null;
create index if not exists stories_updated_idx on public.stories (updated_at desc);

create table if not exists public.participant_side (
  story_id       text not null references public.stories(id) on delete cascade,
  participant_id text not null,
  last_seen_at   bigint,
  progress       jsonb,
  primary key (story_id, participant_id)
);

-- Row-level security: ON, with no policies. The anon/authenticated roles therefore cannot read or
-- write any row. Only the Netlify function (service-role key, server env only) can access data, and
-- it checks story membership via hashed guest session tokens on every request.
alter table public.stories enable row level security;
alter table public.participant_side enable row level security;
revoke all on public.stories from anon, authenticated;
revoke all on public.participant_side from anon, authenticated;
