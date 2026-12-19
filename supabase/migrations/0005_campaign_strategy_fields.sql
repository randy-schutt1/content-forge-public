-- Campaign strategy fields: tie a campaign to a content pillar, a topic, and a
-- visual framework so the planned push is anchored to the strategy + a reminder
-- of which framework to film/produce with.
alter table content_forge.campaigns
  add column if not exists pillar_id uuid references content_forge.pillars(id) on delete set null,
  add column if not exists topic_id uuid references content_forge.topics(id) on delete set null,
  add column if not exists visual_framework_id uuid references content_forge.visual_frameworks(id) on delete set null;

create index if not exists idx_campaigns_pillar_id on content_forge.campaigns(pillar_id);
create index if not exists idx_campaigns_topic_id on content_forge.campaigns(topic_id);
create index if not exists idx_campaigns_visual_framework_id on content_forge.campaigns(visual_framework_id);
