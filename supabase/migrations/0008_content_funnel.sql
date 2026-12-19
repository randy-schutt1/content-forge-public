-- Funnel registry on content_items: the keyword → freebie → delivery loop lives
-- on each video so it never falls out of your head (DMs never 404).
-- Append-only inside content_forge (shared DB — never touch exposed-schemas).

alter table content_forge.content_items
  add column if not exists cta_keyword text,        -- the single comment word (e.g. "AGENT")
  add column if not exists freebie_title text,       -- the resource you deliver
  add column if not exists freebie_url text,          -- link the auto-DM / GHL sends
  add column if not exists funnel_status text not null default 'none';
  -- funnel_status: none | freebie_ready | automation_wired | live
