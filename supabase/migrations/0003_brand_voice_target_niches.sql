-- Add target_niches to brand_voice_settings so a workspace can mark which
-- audience niches it serves, and target a specific niche in the Mashup Builder.
alter table content_forge.brand_voice_settings
  add column if not exists target_niches text[] not null default '{}';
