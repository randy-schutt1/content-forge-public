-- Content idea library, creator-tagged hooks, and weighted planner support.
-- Append-only inside the content_forge schema (shared DB — never touch the
-- PostgREST exposed-schemas list; content_forge is already exposed).

-- ── Content ideas: the large idea library (e.g. the chronological curriculum) ──
-- Lightweight seeds that feed the video editor. Promoting an idea creates a
-- content_items draft; the idea keeps its own status so used ones stay visible.
create table if not exists content_forge.content_ideas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  topic_id uuid references content_forge.topics(id) on delete set null,
  creator_id uuid references content_forge.creators(id) on delete set null,
  title text not null,
  angle text,                              -- Description / Angle
  talking_points text,                     -- Key Talking Points
  season text,                             -- curriculum season / grouping
  sequence integer,                        -- order within a season
  episode_code text,                       -- stable id (idempotent re-import)
  series_lane text,                        -- Aqeedah | Unseen | Revelation | ...
  subtopic_type text,
  quran_anchors text,
  hadith_anchors text,
  source_priority text,
  authenticity_note text,                  -- Authenticity / Caution
  suggested_format text,
  status text not null default 'backlog',  -- backlog | scripting | recorded | published | archived
  hook_id uuid references content_forge.hooks(id) on delete set null,
  tags text[] not null default '{}',
  source text not null default 'manual',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create index if not exists idx_content_ideas_user on content_forge.content_ideas(user_id);
create index if not exists idx_content_ideas_pillar on content_forge.content_ideas(pillar_id);
create index if not exists idx_content_ideas_season on content_forge.content_ideas(season);
-- idempotent re-import: one row per episode code per workspace
create unique index if not exists uq_content_ideas_episode
  on content_forge.content_ideas(workspace_id, episode_code)
  where episode_code is not null;

-- ── Creator-tagged hooks + example CTA/caption on the hooks library ──
-- source: 'curated' (hand-authored) | 'creator_import' (a studied creator's hook).
alter table content_forge.hooks
  add column if not exists creator_id uuid references content_forge.creators(id) on delete set null,
  add column if not exists source text not null default 'curated',
  add column if not exists example_cta text,
  add column if not exists example_caption text,
  add column if not exists source_url text;

create index if not exists idx_hooks_creator on content_forge.hooks(creator_id);

-- ── Enrichment on creator_posts: hook category + full spoken CTA close ──
-- hook_category = classified hook family (e.g. question_proof, loss_cancel).
-- cta_text = the full spoken call-to-action (distinct from the cta_keyword).
alter table content_forge.creator_posts
  add column if not exists hook_category text,
  add column if not exists cta_text text;

-- ── Weighted planner: weight dials on pillars + topics ──
-- Effective per-topic weight = pillar.weight * topic.weight over enabled topics.
alter table content_forge.pillars
  add column if not exists weight integer not null default 1;

alter table content_forge.topics
  add column if not exists weight integer not null default 1,
  add column if not exists randomizer_enabled boolean not null default true;

-- ── updated_at trigger + owner-only RLS for the new table (pattern from 0001/0006) ──
do $$
declare t text;
begin
  foreach t in array array['content_ideas']
  loop
    execute format(
      'drop trigger if exists set_updated_at on content_forge.%I;
       create trigger set_updated_at before update on content_forge.%I
       for each row execute function content_forge.set_updated_at();', t, t);
    execute format('alter table content_forge.%I enable row level security;', t);
    execute format('drop policy if exists owner_all on content_forge.%I;', t);
    execute format($p$create policy owner_all on content_forge.%I
      for all using (user_id = auth.uid()) with check (user_id = auth.uid());$p$, t);
  end loop;
end $$;
