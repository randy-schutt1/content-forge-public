-- Creator Radar feed: extend creator_posts so observed posts can be auto-ingested
-- (YouTube RSS) and ordered/deduped reliably.
--   published_at — the real publish time, for feed ordering (created_at = insert time,
--                  and the repo layer lets Postgres own created_at).
--   external_id  — stable per-source id (e.g. YouTube video id), for idempotent re-ingest.
--   source       — where the row came from: 'manual' (paste/add) or 'youtube_rss'.
alter table content_forge.creator_posts
  add column if not exists published_at timestamptz,
  add column if not exists external_id text,
  add column if not exists source text not null default 'manual';

-- Feed query is "recent posts across all creators" — order by published_at.
create index if not exists creator_posts_published_idx
  on content_forge.creator_posts (creator_id, published_at desc);

-- Make ingestion idempotent: a given external post can exist at most once per
-- workspace, so overlapping/re-run refreshes can never duplicate (the insert
-- simply fails and is skipped). Partial so manual posts (null external_id) are
-- unconstrained.
create unique index if not exists creator_posts_external_uidx
  on content_forge.creator_posts (workspace_id, external_id)
  where external_id is not null;
