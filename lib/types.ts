import type {
  ContentStatus,
  Platform,
  PlatformFormat,
  Priority,
  TrendStatus,
  IntegrityStatus,
  HookType,
  EmotionalDriver,
  VisualFrameworkType,
  SwipeType,
  CampaignStatus,
  SeriesStatus,
  FunnelStatus,
} from "./constants";

/** Shared columns present on every Content Forge record. */
export interface BaseRecord {
  id: string;
  workspace_id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  deleted_at: string | null;
}

export interface ContentPlatformLink {
  platform: Platform;
  format?: PlatformFormat | null;
  scheduled_at?: string | null;
  posted_at?: string | null;
  post_url?: string | null;
  status?: ContentStatus | null;
}

export interface ContentItem extends BaseRecord {
  title: string;
  slug: string | null;
  summary: string | null;
  status: ContentStatus;
  priority: Priority;
  scheduled_at: string | null;
  posted_at: string | null;
  day_number: number | null;
  content_type: string | null;
  primary_platform: Platform | null;
  format: PlatformFormat | null;
  platforms: ContentPlatformLink[];
  pillar_id: string | null;
  topic_id: string | null;
  hook_id: string | null;
  trend_id: string | null;
  creator_id: string | null;
  campaign_id: string | null;
  series_id: string | null;
  visual_framework_id: string | null;
  offer_id: string | null;
  cta_id: string | null;
  hook_text: string | null;
  script: string | null;
  on_screen_text: string | null;
  caption: string | null;
  hashtags: string | null;
  cta_text: string | null;
  /** Funnel registry: the single comment keyword + the freebie it delivers. */
  cta_keyword?: string | null;
  freebie_title?: string | null;
  freebie_url?: string | null;
  funnel_status?: FunnelStatus;
  notes: string | null;
  quality_score: number | null;
  integrity_status: IntegrityStatus;
  integrity_notes: string | null;
  source_urls: string[];
  thumbnail_url: string | null;
  tags: string[];
  /** Which AI tool this piece is about (ChatGPT/Claude/Gemini/Grok/custom). Free text. */
  tool: string | null;
  metadata: Record<string, unknown>;
}

export interface Hook extends BaseRecord {
  title: string;
  hook_type: HookType;
  description: string | null;
  emotional_driver: EmotionalDriver | null;
  platform_fit: Platform[];
  examples: string[];
  variations: string[];
  notes: string | null;
  performance_score: number | null;
  usage_count: number;
  favorite: boolean;
  pillar_id: string | null;
  tags: string[];
  /** Studied-creator tagging (Copycat). null = hand-authored curated hook. */
  creator_id: string | null;
  /** 'curated' (hand-authored) | 'creator_import' (a studied creator's real hook). */
  source: string;
  /** The creator's paired CTA / caption for this hook, when imported. */
  example_cta: string | null;
  example_caption: string | null;
  source_url: string | null;
}

export interface Pillar extends BaseRecord {
  name: string;
  description: string | null;
  color: string | null;
  health_score: number | null;
  goal: string | null;
  tags: string[];
  /** Weighted-planner dial (top-level bias, e.g. more Technology than Islam). */
  weight: number;
}

export interface Topic extends BaseRecord {
  pillar_id: string | null;
  name: string;
  description: string | null;
  status: "active" | "exploring" | "paused";
  priority: Priority;
  content_count: number;
  /** Weighted-planner dial (per-subtopic bias). */
  weight: number;
  /** Whether this topic participates in the randomizer pool. */
  randomizer_enabled: boolean;
}

/** A lightweight content idea in the idea library; promoting one creates a draft. */
export interface ContentIdea extends BaseRecord {
  pillar_id: string | null;
  topic_id: string | null;
  creator_id: string | null;
  title: string;
  angle: string | null;
  talking_points: string | null;
  season: string | null;
  sequence: number | null;
  episode_code: string | null;
  series_lane: string | null;
  subtopic_type: string | null;
  quran_anchors: string | null;
  hadith_anchors: string | null;
  source_priority: string | null;
  authenticity_note: string | null;
  suggested_format: string | null;
  /** Shared pipeline with content_items — see UNIFIED_STATUSES. */
  status: ContentStatus;
  hook_id: string | null;
  /** Which AI tool this idea is about (ChatGPT/Claude/Gemini/Grok/custom). Free text. */
  tool: string | null;
  /** Campaign membership — an idea can be planned into a campaign before promotion. */
  campaign_id: string | null;
  tags: string[];
  source: string;
  metadata: Record<string, unknown>;
}

export interface PainPoint extends BaseRecord {
  pillar_id: string | null;
  title: string;
  description: string | null;
  audience: string | null;
  intensity: Priority;
  tags: string[];
}

export interface Objection extends BaseRecord {
  title: string;
  response: string | null;
  pillar_id: string | null;
}

export interface Offer extends BaseRecord {
  name: string;
  description: string | null;
  price: string | null;
  url: string | null;
  active: boolean;
}

export interface Cta extends BaseRecord {
  text: string;
  type: string | null;
  url: string | null;
}

export interface SwipeItem extends BaseRecord {
  title: string;
  swipe_type: SwipeType;
  url: string | null;
  domain: string | null;
  platform: Platform | null;
  creator_name: string | null;
  thumbnail_url: string | null;
  description: string | null;
  notes: string | null;
  why_it_works: string | null;
  tags: string[];
  favorite: boolean;
  color: string | null;
}

export interface CreatorPlatformLink {
  platform: Platform;
  handle?: string | null;
  url?: string | null;
  followers?: number | null;
  /** Resolved YouTube channel id (UC…), cached so Radar ingestion skips HTML lookup. */
  channel_id?: string | null;
}

export interface Creator extends BaseRecord {
  name: string;
  handle: string | null;
  avatar_url: string | null;
  bio: string | null;
  niche: string | null;
  status: "watching" | "favorite" | "high_priority" | "archived";
  /** Actively modeling this creator's style vs general inspiration (orthogonal to `status`). */
  modeling_status: "modeling" | "inspiration";
  priority: Priority;
  platforms: CreatorPlatformLink[];
  primary_platform: Platform | null;
  followers: number | null;
  avg_views: number | null;
  engagement_rate: number | null;
  common_hooks: string[];
  common_formats: string[];
  visual_patterns: string[];
  content_pillars: string[];
  related_ideas: string[];
  notes: string | null;
  tags: string[];
}

export interface CreatorPost extends BaseRecord {
  creator_id: string;
  title: string;
  url: string | null;
  thumbnail_url: string | null;
  platform: Platform | null;
  views: number | null;
  likes: number | null;
  hook_text: string | null;
  /** Classified hook family (e.g. question_proof, loss_cancel). */
  hook_category: string | null;
  /** Full spoken call-to-action (distinct from the short cta_keyword). */
  cta_text: string | null;
  notes: string | null;
  /** Real publish time (feed ordering); created_at is insert time. */
  published_at: string | null;
  /** Stable per-source id (e.g. YouTube video id, IG shortcode) for idempotent re-ingest. */
  external_id: string | null;
  /** Origin of the row: 'manual' | 'youtube_rss' | 'ig_apify' | 'ig_local' | 'copycat_import'. */
  source: string | null;
  /** Full caption (extraction pipeline). */
  caption: string | null;
  /** Spoken-word transcript (Apify / Whisper) — fuels playbook analysis + guardrail. */
  transcript: string | null;
  /** Deterministic derivations (lib/pipeline/parse.ts). */
  cta_keyword: string | null;
  hashtags: string | null;
  comments: number | null;
  series_day: number | null;
}

/** A derived style playbook for one creator (Copycat analyze pipeline). */
export interface Playbook extends BaseRecord {
  creator_id: string;
  title: string;
  content_md: string;
  /** Model that generated it; null = imported from prior research. */
  model: string | null;
  /** Corpus size it was derived from. */
  post_count: number | null;
  source: "generated" | "imported";
}

export type StrategyDocType =
  | "brand_strategy"
  | "success_plan"
  | "creator_findings"
  | "overlay"
  | "best_practices"
  | "note";

/** Long-form strategy markdown: brand strategy, creator success plans, overlays. */
export interface StrategyDoc extends BaseRecord {
  /** null = workspace-level doc; set = attached to that creator's page. */
  creator_id: string | null;
  title: string;
  doc_type: StrategyDocType;
  content_md: string;
  position: number;
  pinned: boolean;
}

export interface Trend extends BaseRecord {
  title: string;
  category: string | null;
  source: string | null;
  url: string | null;
  platform: Platform | null;
  status: TrendStatus;
  summary: string | null;
  notes: string | null;
  impact: Priority;
  momentum: number | null;
  relevance_score: number | null;
  detected_at: string | null;
  tags: string[];
  content_opportunities: string[];
}

export interface VisualFramework extends BaseRecord {
  name: string;
  framework_type: VisualFrameworkType;
  description: string | null;
  thumbnail_url: string | null;
  difficulty: "easy" | "medium" | "hard";
  effort: Priority;
  best_for: string | null;
  steps: string[];
  example_urls: string[];
  platform_fit: Platform[];
  performance_score: number | null;
  usage_count: number;
  tags: string[];
}

export interface Campaign extends BaseRecord {
  name: string;
  goal: string | null;
  offer_id: string | null;
  pillar_id: string | null;
  topic_id: string | null;
  visual_framework_id: string | null;
  status: CampaignStatus;
  start_date: string | null;
  end_date: string | null;
  description: string | null;
  thumbnail_url: string | null;
  platforms: Platform[];
  target_posts: number | null;
  target_leads: number | null;
  notes: string | null;
  tags: string[];
}

export interface CampaignPost extends BaseRecord {
  campaign_id: string;
  content_item_id: string | null;
  title: string;
  position: number;
  status: ContentStatus;
  platform: Platform | null;
  format: PlatformFormat | null;
  scheduled_at: string | null;
  hook_text: string | null;
  notes: string | null;
}

export interface Series extends BaseRecord {
  name: string;
  description: string | null;
  status: SeriesStatus;
  thumbnail_url: string | null;
  platform: Platform | null;
  cadence: string | null;
  total_parts: number | null;
  start_date: string | null;
  pillar_id: string | null;
  notes: string | null;
  tags: string[];
}

export interface SeriesPost extends BaseRecord {
  series_id: string;
  content_item_id: string | null;
  part_number: number;
  title: string;
  status: ContentStatus;
  scheduled_at: string | null;
  hook_text: string | null;
  notes: string | null;
}

export interface PerformanceMetric extends BaseRecord {
  content_item_id: string | null;
  title: string;
  platform: Platform | null;
  format: PlatformFormat | null;
  hook_id: string | null;
  hook_text: string | null;
  pillar_id: string | null;
  posted_at: string | null;
  post_url: string | null;
  thumbnail_url: string | null;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  leads: number;
  dms: number;
  followers_gained: number;
  watch_time_seconds: number | null;
  engagement_rate: number | null;
}

export interface BrandVoiceSettings extends BaseRecord {
  summary: string | null;
  audience: string | null;
  target_niches: string[];
  audience_pains: string[];
  audience_desires: string[];
  tone_words: string[];
  values: string[];
  voice_dos: string[];
  voice_donts: string[];
  banned_words: string[];
  ethical_boundaries: string[];
  offers: string[];
  ctas: string[];
  default_platforms: Platform[];
  content_preferences: string[];
  language: string | null;
  reading_level: string | null;
}

export interface ActivityLogEntry {
  id: string;
  workspace_id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_label: string | null;
  created_at: string;
}

export type EntityKey =
  | "content_items"
  | "content_ideas"
  | "hooks"
  | "pillars"
  | "topics"
  | "pain_points"
  | "objections"
  | "offers"
  | "ctas"
  | "swipe_items"
  | "creators"
  | "creator_posts"
  | "trends"
  | "visual_frameworks"
  | "campaigns"
  | "campaign_posts"
  | "series"
  | "series_posts"
  | "performance_metrics"
  | "brand_voice_settings"
  | "playbooks"
  | "strategy_docs"
  | "activity_log";

/** Full shape of the local/dev data store and seed dataset. */
export interface ForgeDataset {
  content_items: ContentItem[];
  content_ideas: ContentIdea[];
  hooks: Hook[];
  pillars: Pillar[];
  topics: Topic[];
  pain_points: PainPoint[];
  objections: Objection[];
  offers: Offer[];
  ctas: Cta[];
  swipe_items: SwipeItem[];
  creators: Creator[];
  creator_posts: CreatorPost[];
  trends: Trend[];
  visual_frameworks: VisualFramework[];
  campaigns: Campaign[];
  campaign_posts: CampaignPost[];
  series: Series[];
  series_posts: SeriesPost[];
  performance_metrics: PerformanceMetric[];
  brand_voice_settings: BrandVoiceSettings[];
  playbooks: Playbook[];
  strategy_docs: StrategyDoc[];
  activity_log: ActivityLogEntry[];
}

export type SaveState = "idle" | "unsaved" | "saving" | "saved" | "error";
