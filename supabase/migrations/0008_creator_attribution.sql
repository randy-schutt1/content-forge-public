-- 0008: Creator attribution
-- Adds a first-class "actively modeling" vs "inspiration" distinction on
-- creators (orthogonal to `status`, which encodes watch-priority), and an
-- index for filtering content by the creator it was modeled after.

alter table content_forge.creators
  add column if not exists modeling_status text not null default 'inspiration';
  -- modeling | inspiration

-- Backfill the prior soft conventions: seed data tags the actively modeled
-- creators "copycat-study"; live imported rows are matched by handle
-- (Cooper Simson, Mariah Brunner).
update content_forge.creators
  set modeling_status = 'modeling'
  where 'copycat-study' = any(tags)
     or replace(lower(handle), '@', '') in ('cooper.simson', 'itsmariahbrunner');

create index if not exists idx_content_items_creator
  on content_forge.content_items(creator_id);
