-- ╔══════════════════════════════════════════════════════════════════╗
-- ║ Content Forge — dedicated schema, enums, tables, RLS, triggers     ║
-- ║ Apply with: supabase db push  (or paste into the SQL editor)       ║
-- ╚══════════════════════════════════════════════════════════════════╝

create schema if not exists content_forge;
create extension if not exists pgcrypto;

-- ── Enums ────────────────────────────────────────────────────────────
do $$ begin
  create type content_forge.content_status as enum (
    'idea','not_started','drafting','scripted','ready_to_record','recorded',
    'editing','ready_to_schedule','scheduled','posted','reviewed','repurposed',
    'canceled','archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type content_forge.platform_type as enum (
    'instagram','tiktok','linkedin','facebook','youtube','substack','x','website','other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type content_forge.priority_level as enum ('low','medium','high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type content_forge.trend_status as enum (
    'new','reviewing','relevant','create_content','saved_for_later','not_relevant','archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type content_forge.integrity_status as enum (
    'not_reviewed','clear','needs_source','too_exaggerated','misleading',
    'weak_evidence','not_aligned','ready_to_post');
exception when duplicate_object then null; end $$;

do $$ begin
  create type content_forge.hook_type as enum (
    'contrarian','curiosity','pain_point','mistake_based','myth_busting','warning',
    'transformation','nobody_tells_you','wish_i_knew','comparison','before_after',
    'framework','story_driven','direct_question','hot_take','data_driven',
    'beginner_friendly','authority_based','other');
exception when duplicate_object then null; end $$;

-- ── Reusable updated_at trigger ──────────────────────────────────────
create or replace function content_forge.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ── Identity: profiles, workspaces, members ──────────────────────────
create table if not exists content_forge.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists content_forge.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'My Workspace',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists content_forge.workspace_members (
  workspace_id uuid not null references content_forge.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- ── Helper: shared columns macro is inlined per table for clarity ────
-- All entity tables carry: id, workspace_id, user_id, timestamps, archived_at, deleted_at.

create table if not exists content_forge.pillars (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  name text not null,
  description text,
  color text,
  health_score int,
  goal text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.topics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  name text not null,
  description text,
  status text not null default 'active',
  priority content_forge.priority_level not null default 'medium',
  content_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.pain_points (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  title text not null,
  description text,
  audience text,
  intensity content_forge.priority_level not null default 'medium',
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.objections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  title text not null,
  response text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.offers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  name text not null, description text, price text, url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.ctas (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  text text not null, type text, url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.hooks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  title text not null,
  hook_type content_forge.hook_type not null default 'other',
  description text,
  emotional_driver text,
  platform_fit text[] not null default '{}',
  examples text[] not null default '{}',
  variations text[] not null default '{}',
  notes text,
  performance_score int,
  usage_count int not null default 0,
  favorite boolean not null default false,
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.visual_frameworks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  name text not null,
  framework_type text not null default 'other',
  description text,
  thumbnail_url text,
  difficulty text not null default 'medium',
  effort content_forge.priority_level not null default 'medium',
  best_for text,
  steps text[] not null default '{}',
  example_urls text[] not null default '{}',
  platform_fit text[] not null default '{}',
  performance_score int,
  usage_count int not null default 0,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.creators (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  name text not null,
  handle text,
  avatar_url text,
  bio text,
  niche text,
  status text not null default 'watching',
  priority content_forge.priority_level not null default 'medium',
  platforms jsonb not null default '[]',
  primary_platform content_forge.platform_type,
  followers bigint,
  avg_views bigint,
  engagement_rate numeric,
  common_hooks text[] not null default '{}',
  common_formats text[] not null default '{}',
  visual_patterns text[] not null default '{}',
  content_pillars text[] not null default '{}',
  related_ideas text[] not null default '{}',
  notes text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.creator_posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  creator_id uuid not null references content_forge.creators(id) on delete cascade,
  title text not null, url text, thumbnail_url text,
  platform content_forge.platform_type,
  views bigint, likes bigint, hook_text text, notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.trends (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  title text not null,
  category text, source text, url text,
  platform content_forge.platform_type,
  status content_forge.trend_status not null default 'new',
  summary text, notes text,
  impact content_forge.priority_level not null default 'medium',
  momentum int, relevance_score int,
  detected_at timestamptz,
  tags text[] not null default '{}',
  content_opportunities text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  name text not null, goal text,
  offer_id uuid references content_forge.offers(id) on delete set null,
  status text not null default 'planning',
  start_date date, end_date date,
  description text, thumbnail_url text,
  platforms text[] not null default '{}',
  target_posts int, target_leads int, notes text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.series (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  name text not null, description text,
  status text not null default 'planning',
  thumbnail_url text,
  platform content_forge.platform_type,
  cadence text, total_parts int, start_date date,
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  notes text, tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.content_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  title text not null,
  slug text, summary text,
  status content_forge.content_status not null default 'idea',
  priority content_forge.priority_level not null default 'medium',
  scheduled_at timestamptz, posted_at timestamptz, day_number int,
  content_type text,
  primary_platform content_forge.platform_type,
  format text,
  platforms jsonb not null default '[]',
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  topic_id uuid references content_forge.topics(id) on delete set null,
  hook_id uuid references content_forge.hooks(id) on delete set null,
  trend_id uuid references content_forge.trends(id) on delete set null,
  creator_id uuid references content_forge.creators(id) on delete set null,
  campaign_id uuid references content_forge.campaigns(id) on delete set null,
  series_id uuid references content_forge.series(id) on delete set null,
  visual_framework_id uuid references content_forge.visual_frameworks(id) on delete set null,
  offer_id uuid references content_forge.offers(id) on delete set null,
  cta_id uuid references content_forge.ctas(id) on delete set null,
  hook_text text, script text, on_screen_text text, caption text,
  hashtags text, cta_text text, notes text,
  quality_score int,
  integrity_status content_forge.integrity_status not null default 'not_reviewed',
  integrity_notes text, integrity_reviewed_at timestamptz,
  source_urls text[] not null default '{}',
  thumbnail_url text,
  tags text[] not null default '{}',
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.campaign_posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  campaign_id uuid not null references content_forge.campaigns(id) on delete cascade,
  content_item_id uuid references content_forge.content_items(id) on delete set null,
  title text not null,
  position int not null default 0,
  status content_forge.content_status not null default 'idea',
  platform content_forge.platform_type, format text,
  scheduled_at timestamptz, hook_text text, notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.series_posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  series_id uuid not null references content_forge.series(id) on delete cascade,
  content_item_id uuid references content_forge.content_items(id) on delete set null,
  part_number int not null default 1,
  title text not null,
  status content_forge.content_status not null default 'idea',
  scheduled_at timestamptz, hook_text text, notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.swipe_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  title text not null,
  swipe_type text not null default 'example',
  url text, domain text,
  platform content_forge.platform_type,
  creator_name text, thumbnail_url text,
  description text, notes text, why_it_works text,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.performance_metrics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  content_item_id uuid references content_forge.content_items(id) on delete set null,
  title text not null,
  platform content_forge.platform_type, format text,
  hook_id uuid references content_forge.hooks(id) on delete set null,
  hook_text text,
  pillar_id uuid references content_forge.pillars(id) on delete set null,
  posted_at timestamptz, post_url text, thumbnail_url text,
  views bigint not null default 0, likes bigint not null default 0,
  comments bigint not null default 0, shares bigint not null default 0,
  saves bigint not null default 0, clicks bigint not null default 0,
  leads bigint not null default 0, dms bigint not null default 0,
  followers_gained bigint not null default 0,
  watch_time_seconds int, engagement_rate numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.brand_voice_settings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  summary text, audience text,
  target_niches text[] not null default '{}',
  audience_pains text[] not null default '{}',
  audience_desires text[] not null default '{}',
  tone_words text[] not null default '{}',
  values text[] not null default '{}',
  voice_dos text[] not null default '{}',
  voice_donts text[] not null default '{}',
  banned_words text[] not null default '{}',
  ethical_boundaries text[] not null default '{}',
  offers text[] not null default '{}',
  ctas text[] not null default '{}',
  default_platforms text[] not null default '{}',
  content_preferences text[] not null default '{}',
  language text, reading_level text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz, deleted_at timestamptz
);

create table if not exists content_forge.ai_generations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  module text not null,
  input_context jsonb, output jsonb,
  model_provider text, model_name text,
  created_at timestamptz not null default now()
);

create table if not exists content_forge.activity_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  user_id uuid not null references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  entity_label text,
  created_at timestamptz not null default now()
);

-- ── updated_at triggers on all mutable tables ───────────────────────
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','workspaces','pillars','topics','pain_points','objections','offers','ctas',
    'hooks','visual_frameworks','creators','creator_posts','trends','campaigns','series',
    'content_items','campaign_posts','series_posts','swipe_items','performance_metrics',
    'brand_voice_settings']
  loop
    execute format(
      'drop trigger if exists set_updated_at on content_forge.%I;
       create trigger set_updated_at before update on content_forge.%I
       for each row execute function content_forge.set_updated_at();', t, t);
  end loop;
end $$;

-- ── Indexes ─────────────────────────────────────────────────────────
create index if not exists idx_ci_workspace on content_forge.content_items(workspace_id);
create index if not exists idx_ci_user on content_forge.content_items(user_id);
create index if not exists idx_ci_status on content_forge.content_items(status);
create index if not exists idx_ci_scheduled on content_forge.content_items(scheduled_at);
create index if not exists idx_ci_pillar on content_forge.content_items(pillar_id);
create index if not exists idx_ci_campaign on content_forge.content_items(campaign_id);
create index if not exists idx_ci_series on content_forge.content_items(series_id);
create index if not exists idx_hooks_user on content_forge.hooks(user_id);
create index if not exists idx_creators_user on content_forge.creators(user_id);
create index if not exists idx_trends_status on content_forge.trends(status);
create index if not exists idx_perf_user on content_forge.performance_metrics(user_id);

-- ── Row Level Security: owner-only access on every user table ────────
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','workspaces','workspace_members','pillars','topics','pain_points','objections',
    'offers','ctas','hooks','visual_frameworks','creators','creator_posts','trends','campaigns',
    'series','content_items','campaign_posts','series_posts','swipe_items','performance_metrics',
    'brand_voice_settings','ai_generations','activity_log']
  loop
    execute format('alter table content_forge.%I enable row level security;', t);
  end loop;
end $$;

-- Generic owner policy (user_id = auth.uid()) for entity tables.
do $$
declare t text;
begin
  foreach t in array array[
    'pillars','topics','pain_points','objections','offers','ctas','hooks','visual_frameworks',
    'creators','creator_posts','trends','campaigns','series','content_items','campaign_posts',
    'series_posts','swipe_items','performance_metrics','brand_voice_settings','ai_generations',
    'activity_log']
  loop
    execute format('drop policy if exists owner_all on content_forge.%I;', t);
    execute format($p$create policy owner_all on content_forge.%I
      for all using (user_id = auth.uid()) with check (user_id = auth.uid());$p$, t);
  end loop;
end $$;

-- Profiles / workspaces self-access.
drop policy if exists self_profile on content_forge.profiles;
create policy self_profile on content_forge.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists owner_workspace on content_forge.workspaces;
create policy owner_workspace on content_forge.workspaces
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists member_self on content_forge.workspace_members;
create policy member_self on content_forge.workspace_members
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── Auto-provision profile + default workspace on signup ────────────
create or replace function content_forge.handle_new_user()
returns trigger as $$
declare ws_id uuid;
begin
  insert into content_forge.profiles(id, full_name)
    values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email))
    on conflict (id) do nothing;
  insert into content_forge.workspaces(owner_id, name)
    values (new.id, 'My Workspace') returning id into ws_id;
  insert into content_forge.workspace_members(workspace_id, user_id, role)
    values (ws_id, new.id, 'owner');
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function content_forge.handle_new_user();

-- Expose schema to API roles.
grant usage on schema content_forge to anon, authenticated, service_role;
grant all on all tables in schema content_forge to authenticated, service_role;
alter default privileges in schema content_forge grant all on tables to authenticated, service_role;
