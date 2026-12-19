-- Copycat consolidation: per-creator playbooks + strategy docs, and the
-- extraction fields the ported pipeline writes onto creator_posts.
-- Append-only inside the content_forge schema (shared DB — never touch the
-- PostgREST exposed-schemas list; content_forge is already exposed).

-- ── Playbooks: a derived style playbook for one creator ─────────────
-- Built by the analyze pipeline from that creator's post corpus (or imported
-- from prior research). content_md is the full markdown document.
create table if not exists content_forge.playbooks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  creator_id uuid not null references content_forge.creators(id) on delete cascade,
  title text not null default 'Playbook',
  content_md text not null,
  model text,                                -- model that generated it; null/'' = imported
  post_count integer,                        -- corpus size it was derived from
  source text not null default 'generated',  -- 'generated' | 'imported'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

-- ── Strategy docs: brand strategy, success plans, overlays, best practices ──
-- creator_id null = workspace-level doc (brand strategy, best practices);
-- set = a plan attached to that creator's page.
create table if not exists content_forge.strategy_docs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  creator_id uuid references content_forge.creators(id) on delete set null,
  title text not null,
  doc_type text not null default 'note',  -- 'brand_strategy'|'success_plan'|'creator_findings'|'overlay'|'best_practices'|'note'
  content_md text not null,
  position integer not null default 0,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

-- ── Extraction fields on creator_posts ──────────────────────────────
-- The ported extract pipeline stores full captions + transcripts and the
-- deterministic derivations (Copycat lib/parse.ts): CTA keyword, hashtags,
-- "day N" series marker. comments matches the bigint counters already here.
alter table content_forge.creator_posts
  add column if not exists caption text,
  add column if not exists transcript text,
  add column if not exists cta_keyword text,
  add column if not exists hashtags text,
  add column if not exists comments bigint,
  add column if not exists series_day integer;

create index if not exists idx_playbooks_creator on content_forge.playbooks(creator_id);
create index if not exists idx_playbooks_user on content_forge.playbooks(user_id);
create index if not exists idx_strategy_docs_creator on content_forge.strategy_docs(creator_id);
create index if not exists idx_strategy_docs_user on content_forge.strategy_docs(user_id);

-- ── updated_at triggers + owner-only RLS (same pattern as 0001) ─────
do $$
declare t text;
begin
  foreach t in array array['playbooks','strategy_docs']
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
