-- 0010 — Tool field + idea→campaign membership.
--
-- Powers the campaign workflow restructure:
--   1. `tool` (free text) on content_items AND content_ideas — which AI tool a
--      piece is for (ChatGPT/Claude/Gemini/Grok/custom). Inline-editable, saved.
--   2. `campaign_id` on content_ideas so a campaign can hold BOTH ideas and
--      content (content_items already has campaign_id). Ideas stay ideas until
--      promoted; the Campaign builder shows the two together by campaign_id.
--
-- No status migration: the unified status set surfaced in the UI is a subset of
-- the existing content_status enum (content_items) and content_ideas.status is
-- plain text, so nothing to alter there.
--
-- Apply in the Supabase SQL editor (or any service-role/psql connection) — the
-- app's publishable key cannot run DDL. All statements are idempotent.

alter table content_forge.content_items add column if not exists tool text;
alter table content_forge.content_ideas add column if not exists tool text;

alter table content_forge.content_ideas
  add column if not exists campaign_id uuid
  references content_forge.campaigns(id) on delete set null;

create index if not exists idx_content_items_tool    on content_forge.content_items(tool);
create index if not exists idx_content_ideas_tool    on content_forge.content_ideas(tool);
create index if not exists idx_content_ideas_campaign on content_forge.content_ideas(campaign_id);
