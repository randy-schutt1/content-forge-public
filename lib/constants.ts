/* ────────────────────────────────────────────────────────────
   Central enums, labels, and color mappings for Content Forge.
   Mirrors content_forge Postgres enums (see supabase/migrations).
   ──────────────────────────────────────────────────────────── */

export const CONTENT_STATUSES = [
  "backlog",
  "idea",
  "not_started",
  "drafting",
  "scripted",
  "ready_to_record",
  "recorded",
  "editing",
  "ready_to_schedule",
  "scheduled",
  "posted",
  "reviewed",
  "repurposed",
  "canceled",
  "archived",
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** Tone classes map to badge styles defined in components/ui/StatusPill. */
export const CONTENT_STATUS_META: Record<
  ContentStatus,
  { label: string; tone: BadgeTone; dot: string }
> = {
  backlog: { label: "Backlog", tone: "neutral", dot: "#71717a" },
  idea: { label: "Idea", tone: "neutral", dot: "#9a9ab0" },
  not_started: { label: "Not Started", tone: "neutral", dot: "#64748b" },
  drafting: { label: "Drafting", tone: "violet", dot: "#a78bfa" },
  scripted: { label: "Scripted", tone: "violet", dot: "#818cf8" },
  ready_to_record: { label: "Ready to Record", tone: "amber", dot: "#fbbf24" },
  recorded: { label: "Recorded", tone: "amber", dot: "#fb923c" },
  editing: { label: "Editing", tone: "cyan", dot: "#22d3ee" },
  ready_to_schedule: { label: "Ready to Schedule", tone: "blue", dot: "#60a5fa" },
  scheduled: { label: "Scheduled", tone: "blue", dot: "#3b82f6" },
  posted: { label: "Posted", tone: "green", dot: "#34d399" },
  reviewed: { label: "Reviewed", tone: "green", dot: "#10b981" },
  repurposed: { label: "Repurposed", tone: "teal", dot: "#2dd4bf" },
  canceled: { label: "Canceled", tone: "red", dot: "#f87171" },
  archived: { label: "Archived", tone: "neutral", dot: "#52525b" },
};

/** Statuses shown as the active production pipeline (Kanban-ish) on dashboard. */
export const PIPELINE_STATUSES: ContentStatus[] = [
  "idea",
  "drafting",
  "scripted",
  "ready_to_record",
  "editing",
  "ready_to_schedule",
  "scheduled",
];

/**
 * The single shared status pipeline surfaced in the UI for BOTH content_items
 * and content_ideas — the two libraries now "match". A curated subset of the
 * content_status enum, so every value is already a valid enum member and no DB
 * migration is required. Labels + tones come from CONTENT_STATUS_META.
 * (Dropped from the UI vs. the full enum: not_started, ready_to_schedule,
 * reviewed, repurposed, canceled — legacy values still render if encountered.)
 */
export const UNIFIED_STATUSES: ContentStatus[] = [
  "backlog",
  "idea",
  "drafting",
  "scripted",
  "ready_to_record",
  "recorded",
  "editing",
  "scheduled",
  "posted",
  "archived",
];

export const PLATFORMS = [
  "instagram",
  "tiktok",
  "linkedin",
  "facebook",
  "youtube",
  "substack",
  "x",
  "website",
  "other",
] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_META: Record<Platform, { label: string; color: string; short: string }> = {
  instagram: { label: "Instagram", color: "#e1306c", short: "IG" },
  tiktok: { label: "TikTok", color: "#25f4ee", short: "TT" },
  linkedin: { label: "LinkedIn", color: "#0a66c2", short: "IN" },
  facebook: { label: "Facebook", color: "#1877f2", short: "FB" },
  youtube: { label: "YouTube", color: "#ff0000", short: "YT" },
  substack: { label: "Substack", color: "#ff6719", short: "SS" },
  x: { label: "X", color: "#e7e9ea", short: "X" },
  website: { label: "Website", color: "#34d399", short: "WB" },
  other: { label: "Other", color: "#9a9ab0", short: "··" },
};

export const PLATFORM_FORMATS = [
  "instagram_reel",
  "instagram_story",
  "instagram_feed",
  "tiktok_video",
  "linkedin_post",
  "linkedin_carousel",
  "facebook_post",
  "youtube_short",
  "youtube_video",
  "substack_article",
  "x_post",
  "carousel",
  "short_form_video",
  "long_form_video",
  "image_post",
  "text_post",
  "newsletter",
  "other",
] as const;
export type PlatformFormat = (typeof PLATFORM_FORMATS)[number];

export const PRIORITY_LEVELS = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITY_LEVELS)[number];
export const PRIORITY_META: Record<Priority, { label: string; tone: BadgeTone }> = {
  low: { label: "Low", tone: "neutral" },
  medium: { label: "Medium", tone: "amber" },
  high: { label: "High", tone: "red" },
};

export const TREND_STATUSES = [
  "new",
  "reviewing",
  "relevant",
  "create_content",
  "saved_for_later",
  "not_relevant",
  "archived",
] as const;
export type TrendStatus = (typeof TREND_STATUSES)[number];
export const TREND_STATUS_META: Record<TrendStatus, { label: string; tone: BadgeTone }> = {
  new: { label: "New", tone: "violet" },
  reviewing: { label: "Reviewing", tone: "amber" },
  relevant: { label: "Relevant", tone: "blue" },
  create_content: { label: "Create Content", tone: "green" },
  saved_for_later: { label: "Saved for Later", tone: "neutral" },
  not_relevant: { label: "Not Relevant", tone: "neutral" },
  archived: { label: "Archived", tone: "neutral" },
};

export const INTEGRITY_STATUSES = [
  "not_reviewed",
  "clear",
  "needs_source",
  "too_exaggerated",
  "misleading",
  "weak_evidence",
  "not_aligned",
  "ready_to_post",
] as const;
export type IntegrityStatus = (typeof INTEGRITY_STATUSES)[number];
export const INTEGRITY_STATUS_META: Record<IntegrityStatus, { label: string; tone: BadgeTone }> = {
  not_reviewed: { label: "Not Reviewed", tone: "neutral" },
  clear: { label: "Clear", tone: "green" },
  needs_source: { label: "Needs Source", tone: "amber" },
  too_exaggerated: { label: "Too Exaggerated", tone: "red" },
  misleading: { label: "Misleading", tone: "red" },
  weak_evidence: { label: "Weak Evidence", tone: "amber" },
  not_aligned: { label: "Not Aligned", tone: "amber" },
  ready_to_post: { label: "Ready to Post", tone: "green" },
};

export const HOOK_TYPES = [
  "contrarian",
  "curiosity",
  "pain_point",
  "mistake_based",
  "myth_busting",
  "warning",
  "transformation",
  "nobody_tells_you",
  "wish_i_knew",
  "comparison",
  "before_after",
  "framework",
  "story_driven",
  "direct_question",
  "hot_take",
  "data_driven",
  "beginner_friendly",
  "authority_based",
  "other",
] as const;
export type HookType = (typeof HOOK_TYPES)[number];

export const EMOTIONAL_DRIVERS = [
  "curiosity",
  "fear",
  "desire",
  "surprise",
  "anger",
  "hope",
  "belonging",
  "status",
  "relief",
  "validation",
] as const;
export type EmotionalDriver = (typeof EMOTIONAL_DRIVERS)[number];

/**
 * Maps a studied creator's classified hook family (Copycat
 * hook_classification.csv `model_category`) onto the app's HookType enum.
 * Unknown categories fall back to "other".
 */
export const HOOK_CATEGORY_TO_TYPE: Record<string, HookType> = {
  question_proof: "direct_question",
  question_explainer: "direct_question",
  loss_cancel: "pain_point",
  loss_money: "pain_point",
  surprising_capability: "curiosity",
  hidden_feature: "nobody_tells_you",
  authority_borrow: "authority_based",
  secret_of_winners: "authority_based",
  contrarian: "contrarian",
  contrarian_wakeup: "contrarian",
  personal_stunt: "story_driven",
  personal_confession: "story_driven",
  meta_proof: "data_driven",
  curation_filter: "framework",
  audience_callout: "beginner_friendly",
  myth_bust: "myth_busting",
  urgency_deadline: "warning",
  fear_error: "warning",
};
export const hookTypeForCategory = (category: string | null | undefined): HookType =>
  (category && HOOK_CATEGORY_TO_TYPE[category]) || "other";

/** Idea-library statuses (mirror the curriculum sheet's Status column). */
export const IDEA_STATUSES = [
  "backlog",
  "scripting",
  "recorded",
  "published",
  "archived",
] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];
export const IDEA_STATUS_META: Record<IdeaStatus, { label: string; tone: BadgeTone }> = {
  backlog: { label: "Backlog", tone: "neutral" },
  scripting: { label: "Scripting", tone: "violet" },
  recorded: { label: "Recorded", tone: "amber" },
  published: { label: "Published", tone: "green" },
  archived: { label: "Archived", tone: "neutral" },
};

/** Funnel stage for a content item's keyword → freebie → delivery loop. */
export const FUNNEL_STATUSES = ["none", "freebie_ready", "automation_wired", "live"] as const;
export type FunnelStatus = (typeof FUNNEL_STATUSES)[number];
export const FUNNEL_STATUS_META: Record<FunnelStatus, { label: string; tone: BadgeTone }> = {
  none: { label: "No funnel yet", tone: "neutral" },
  freebie_ready: { label: "Freebie ready", tone: "amber" },
  automation_wired: { label: "Automation wired", tone: "blue" },
  live: { label: "Live & delivering", tone: "green" },
};

/**
 * Curriculum "Series Lane" labels (the chronological Islamic idea library).
 * Freeform text is allowed on content_ideas.series_lane; these are the known
 * canonical lanes surfaced as filter options.
 */
export const SERIES_LANES = [
  "Aqeedah",
  "Unseen",
  "Revelation",
  "Prophets",
  "Seerah",
  "Akhirah",
] as const;
export type SeriesLane = (typeof SERIES_LANES)[number];

export const VISUAL_FRAMEWORK_TYPES = [
  "talking_head",
  "green_screen",
  "screen_recording",
  "carousel",
  "tutorial",
  "news_reaction",
  "b_roll_voiceover",
  "split_screen",
  "text_overlay",
  "interview",
  "other",
] as const;
export type VisualFrameworkType = (typeof VISUAL_FRAMEWORK_TYPES)[number];

export const SWIPE_TYPES = ["hook", "caption", "layout", "screenshot", "example", "thread", "ad", "other"] as const;
export type SwipeType = (typeof SWIPE_TYPES)[number];

/**
 * Canonical creator content-STYLE labels (stored in Creator.visual_patterns).
 * Used to power the Style filter on the creator tracker. `visual_patterns`
 * may also hold freeform visual notes; only these canonical values surface
 * as filter options.
 */
export const CREATOR_STYLES = [
  "Talking Head",
  "Split Screen",
  "Demonstration",
  "Green Screen",
  "Carousel",
  "Screen Recording",
  "B-Roll Voiceover",
  "Text Overlay",
  "AI Avatar",
] as const;

/**
 * Canonical creator CONTENT-TYPE labels (stored in Creator.content_pillars).
 * Powers the Content Type filter. content_pillars may also hold bespoke
 * pillar names; only these canonical values surface as filter options.
 */
export const CREATOR_CONTENT_TYPES = [
  "AI News",
  "Tech News",
  "AI Tools",
  "AI Automation",
  "How-To / Tutorial",
  "Explainer",
  "Things You Didn't Know",
  "Make Money Online",
  "AI Video / Editing",
  "ChatGPT Tips",
  "SEO",
] as const;

/** Actively modeling a creator's style vs general inspiration (creators.modeling_status). */
export const MODELING_STATUSES = ["modeling", "inspiration"] as const;
export type ModelingStatus = (typeof MODELING_STATUSES)[number];
export const MODELING_STATUS_META: Record<ModelingStatus, { label: string; tone: BadgeTone }> = {
  modeling: { label: "Modeling", tone: "green" },
  inspiration: { label: "Inspiration", tone: "neutral" },
};

export const CAMPAIGN_STATUSES = ["planning", "active", "paused", "completed", "archived"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const SERIES_STATUSES = ["planning", "active", "completed", "archived"] as const;
export type SeriesStatus = (typeof SERIES_STATUSES)[number];

/** Generic tone vocabulary used by Badge / StatusPill components. */
export type BadgeTone =
  | "neutral"
  | "violet"
  | "blue"
  | "cyan"
  | "green"
  | "teal"
  | "amber"
  | "red"
  | "pink";

/**
 * Preset "tool this content is for" quick-picks. Stored as free text on
 * content_items.tool / content_ideas.tool, so custom values (anything the user
 * types) are also valid — these are just the presets surfaced in the dropdown.
 * TOOL_TONE drives the badge color; unknown tools fall back to "neutral".
 */
export const KNOWN_TOOLS = ["ChatGPT", "Claude", "Gemini", "Grok"] as const;
export type KnownTool = (typeof KNOWN_TOOLS)[number];
export const TOOL_TONE: Record<string, BadgeTone> = {
  ChatGPT: "green",
  Claude: "amber",
  Gemini: "blue",
  Grok: "neutral",
};
export const toolTone = (tool: string | null | undefined): BadgeTone =>
  (tool && TOOL_TONE[tool]) || "violet";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

/**
 * Audience niches — specific business types you can target content to.
 * Used in Brand Voice (which niches you serve) and the Mashup Builder
 * (pick a niche to "talk to someone specifically").
 */
export type Niche = { id: string; label: string; category: string };

export const NICHES: Niche[] = [
  // Health & Wellness
  { id: "niche_dentist", label: "Dentist", category: "Health & Wellness" },
  { id: "niche_med_spa", label: "Med Spa", category: "Health & Wellness" },
  { id: "niche_chiropractor", label: "Chiropractor", category: "Health & Wellness" },
  { id: "niche_veterinary", label: "Veterinary", category: "Health & Wellness" },
  { id: "niche_gym", label: "Gyms", category: "Health & Wellness" },
  { id: "niche_nail_salon", label: "Nail Salon", category: "Health & Wellness" },
  { id: "niche_barbershop", label: "Barbershops", category: "Health & Wellness" },
  // Home & Trade Services
  { id: "niche_roofer", label: "Roofer", category: "Home & Trade Services" },
  { id: "niche_hvac", label: "HVAC", category: "Home & Trade Services" },
  { id: "niche_plumber", label: "Plumber", category: "Home & Trade Services" },
  { id: "niche_electrician", label: "Electrician", category: "Home & Trade Services" },
  { id: "niche_auto_body", label: "Auto Body Shops", category: "Home & Trade Services" },
  { id: "niche_solar", label: "Solar", category: "Home & Trade Services" },
  { id: "niche_landscaper", label: "Landscapers", category: "Home & Trade Services" },
  { id: "niche_commercial_cleaning", label: "Commercial Cleaning", category: "Home & Trade Services" },
  // Professional Services
  { id: "niche_lawyer", label: "Lawyer", category: "Professional Services" },
  { id: "niche_financial_planner", label: "Financial Planner", category: "Professional Services" },
  { id: "niche_recruitment", label: "Recruitment Agencies", category: "Professional Services" },
  { id: "niche_it_firm", label: "IT Firms", category: "Professional Services" },
  { id: "niche_marketing_firm", label: "Marketing Firms", category: "Professional Services" },
  { id: "niche_consultant", label: "Management Consultants", category: "Professional Services" },
  { id: "niche_architecture", label: "Architecture Firms", category: "Professional Services" },
  // Real Estate & Property
  { id: "niche_real_estate", label: "Real Estate", category: "Real Estate & Property" },
  { id: "niche_property_mgmt", label: "Property Management", category: "Real Estate & Property" },
  // Business & Tech
  { id: "niche_ecommerce", label: "E-commerce", category: "Business & Tech" },
  { id: "niche_saas", label: "SaaS Companies", category: "Business & Tech" },
  { id: "niche_coaching", label: "Coaching", category: "Business & Tech" },
  { id: "niche_podcaster", label: "Podcaster", category: "Business & Tech" },
  // Events & Education
  { id: "niche_event_planner", label: "Event Planner", category: "Events & Education" },
  { id: "niche_private_school", label: "Private Schools", category: "Events & Education" },
];

export const NICHE_CATEGORIES = [
  "Health & Wellness",
  "Home & Trade Services",
  "Professional Services",
  "Real Estate & Property",
  "Business & Tech",
  "Events & Education",
] as const;

/** Look up a niche label by its id. */
export const nicheLabel = (id: string): string | undefined =>
  NICHES.find((n) => n.id === id)?.label;
