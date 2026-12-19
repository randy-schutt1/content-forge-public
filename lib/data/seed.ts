import { DEMO_USER_ID, DEMO_WORKSPACE_ID } from "./ids";
import type {
  ForgeDataset,
  ContentItem,
  ContentIdea,
  Hook,
  Pillar,
  Topic,
  PainPoint,
  Offer,
  Cta,
  SwipeItem,
  Creator,
  CreatorPost,
  Trend,
  VisualFramework,
  Campaign,
  CampaignPost,
  Series,
  SeriesPost,
  PerformanceMetric,
  BrandVoiceSettings,
  Objection,
} from "../types";

/* Deterministic-ish relative dates anchored to "now". */
const NOW = new Date();
function dayOffset(days: number, hour = 9): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}
const now = NOW.toISOString();

function base(id: string, overrides: Partial<{ archived: boolean; created: number }> = {}) {
  return {
    id,
    workspace_id: DEMO_WORKSPACE_ID,
    user_id: DEMO_USER_ID,
    created_at: dayOffset(overrides.created ?? -30),
    updated_at: now,
    archived_at: overrides.archived ? dayOffset(-2) : null,
    deleted_at: null,
  };
}

/* ── Pillars ─────────────────────────────────────────────── */
const pillarRows: Array<Omit<Pillar, "weight">> = [
  { ...base("pil_ai"), name: "AI Automation & Productivity", description: "Helping business owners reclaim time with practical AI workflows.", color: "#7c5cff", health_score: 67, goal: "Position as the go-to practical AI guide", tags: ["evergreen", "core"] },
  { ...base("pil_brand"), name: "Personal Brand & Authority", description: "Building a trusted personal brand that compounds.", color: "#ec4899", health_score: 81, goal: "Authority building", tags: ["core"] },
  { ...base("pil_create"), name: "Content Creation & Distribution", description: "Systems for creating and distributing content at scale.", color: "#38bdf8", health_score: 74, goal: "Teach repeatable systems", tags: ["systems"] },
  { ...base("pil_offer"), name: "Offers & Sales Generation", description: "Turning audience into revenue ethically.", color: "#34d399", health_score: 58, goal: "Drive qualified leads", tags: ["revenue"] },
  { ...base("pil_mindset"), name: "Mindset & Performance", description: "Discipline, focus, and the operator mindset.", color: "#fbbf24", health_score: 63, goal: "Build trust through depth", tags: [] },
  { ...base("pil_tools"), name: "Tools & Reviews", description: "Honest reviews of the tools that actually move the needle.", color: "#22d3ee", health_score: 49, goal: "Capture buyer intent", tags: ["seo"] },
];
const pillars: Pillar[] = [
  ...pillarRows.map((p) => ({ ...p, weight: 1 })),
  // Weighted-planner demo pools (Technology / Tools / Business / Islam).
  { ...base("pil_tech"), name: "Technology", description: "Future tech: AI, agents, robotics, mobility, chips, data centers, energy, quantum.", color: "#38bdf8", health_score: 70, goal: "Own the future-tech explainer lane", tags: ["planner"], weight: 3 },
  { ...base("pil_tools"), name: "Tools", description: "AI tools: what you can do with them, releases, open-source, prompts.", color: "#a78bfa", health_score: 70, goal: "Be the go-to for practical AI tool use", tags: ["planner"], weight: 3 },
  { ...base("pil_business"), name: "Business", description: "Applying AI in business: operations, marketing, sales, mindset, playbooks.", color: "#34d399", health_score: 70, goal: "Turn AI into business outcomes", tags: ["planner"], weight: 2 },
  { ...base("pil_islam"), name: "Islam", description: "Deen: hadith, Qur'an, knowledge, comparative religion.", color: "#22c55e", health_score: 70, goal: "Teach the deen with adab", tags: ["planner"], weight: 2 },
];

/* ── Topics ──────────────────────────────────────────────── */
const topicRows: Array<Omit<Topic, "weight" | "randomizer_enabled">> = [
  { ...base("top_agents"), pillar_id: "pil_ai", name: "AI Agents for Business", description: "Agentic workflows that replace manual ops.", status: "active", priority: "high", content_count: 8 },
  { ...base("top_prompts"), pillar_id: "pil_ai", name: "Prompt Engineering", description: "Practical prompting frameworks.", status: "active", priority: "medium", content_count: 5 },
  { ...base("top_nocode"), pillar_id: "pil_ai", name: "No-Code Automation", description: "Zapier, Make, n8n style builds.", status: "exploring", priority: "medium", content_count: 3 },
  { ...base("top_hooks"), pillar_id: "pil_create", name: "Hook Writing", description: "Scroll-stopping first lines.", status: "active", priority: "high", content_count: 6 },
  { ...base("top_repurpose"), pillar_id: "pil_create", name: "Repurposing Systems", description: "One idea, ten posts.", status: "active", priority: "medium", content_count: 4 },
  { ...base("top_authority"), pillar_id: "pil_brand", name: "Building Authority", description: "Becoming the trusted voice.", status: "active", priority: "high", content_count: 7 },
  { ...base("top_funnels"), pillar_id: "pil_offer", name: "Content Funnels", description: "From scroll to sale.", status: "exploring", priority: "medium", content_count: 2 },
];
const topics: Topic[] = [
  ...topicRows.map((t) => ({ ...t, weight: 1, randomizer_enabled: true })),
  // Technology pool
  { ...base("top_ai"), pillar_id: "pil_tech", name: "AI", description: "Frontier models and applied AI.", status: "active", priority: "high", content_count: 0, weight: 3, randomizer_enabled: true },
  { ...base("top_agents_tech"), pillar_id: "pil_tech", name: "AI Agents", description: "Autonomous agents, tool use, agentic workflows.", status: "active", priority: "high", content_count: 0, weight: 3, randomizer_enabled: true },
  { ...base("top_robotics"), pillar_id: "pil_tech", name: "Robotics", description: "Humanoids, automation, embodied AI.", status: "active", priority: "medium", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_mobility"), pillar_id: "pil_tech", name: "AI Mobility & Self-Driving", description: "Autonomous vehicles and mobility.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_chips"), pillar_id: "pil_tech", name: "Chips", description: "Semiconductors, GPUs, custom silicon.", status: "active", priority: "medium", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_datacenters"), pillar_id: "pil_tech", name: "Data Centers", description: "Compute build-out and AI infrastructure.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_energy"), pillar_id: "pil_tech", name: "Energy", description: "Fusion, batteries, powering AI.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_quantum"), pillar_id: "pil_tech", name: "Quantum", description: "Quantum computing breakthroughs.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_wearables"), pillar_id: "pil_tech", name: "Smart Glasses & Wearables", description: "AI eyewear and wearable computing.", status: "active", priority: "low", content_count: 0, weight: 1, randomizer_enabled: true },
  // Tools pool
  { ...base("top_overview"), pillar_id: "pil_tools", name: "Overview", description: "Which tool for what — comparisons and picks.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_chatgpt"), pillar_id: "pil_tools", name: "ChatGPT", description: "Things you can do with ChatGPT.", status: "active", priority: "high", content_count: 0, weight: 3, randomizer_enabled: true },
  { ...base("top_gemini"), pillar_id: "pil_tools", name: "Gemini", description: "Things you can do with Gemini.", status: "active", priority: "high", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_claude"), pillar_id: "pil_tools", name: "Claude", description: "Things you can do with Claude.", status: "active", priority: "high", content_count: 0, weight: 3, randomizer_enabled: true },
  { ...base("top_othertools"), pillar_id: "pil_tools", name: "Other Tools", description: "Perplexity, Grok, NotebookLM, Gamma, Cursor, and more.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_releases"), pillar_id: "pil_tools", name: "Model Releases & AI News", description: "New models, features, this-week-in-AI.", status: "active", priority: "high", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_opensource"), pillar_id: "pil_tools", name: "Open-Source", description: "Llama, DeepSeek, Qwen, Mistral, open models.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_prompts2"), pillar_id: "pil_tools", name: "Prompts", description: "Standalone high-leverage prompts.", status: "active", priority: "medium", content_count: 0, weight: 2, randomizer_enabled: true },
  // Business pool
  { ...base("top_ops"), pillar_id: "pil_business", name: "Operations", description: "AI in ops, fulfillment, and systems.", status: "active", priority: "high", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_marketing"), pillar_id: "pil_business", name: "Marketing", description: "AI for content, marketing, and brand.", status: "active", priority: "high", content_count: 0, weight: 3, randomizer_enabled: true },
  { ...base("top_salesfunnels"), pillar_id: "pil_business", name: "Sales & Funnels", description: "Lead gen, funnels, and conversion.", status: "active", priority: "high", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_mindset"), pillar_id: "pil_business", name: "Mindset", description: "AI adoption, 10x thinking, operator mindset.", status: "active", priority: "medium", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_playbooks"), pillar_id: "pil_business", name: "Playbooks & Case Studies", description: "Real AI playbooks and behind-the-scenes.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  // Islam pool
  { ...base("top_hadith"), pillar_id: "pil_islam", name: "Hadith", description: "Prophetic narrations and their lessons.", status: "active", priority: "high", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_quran"), pillar_id: "pil_islam", name: "Qur'an", description: "Ayat, tafsir, and reflection.", status: "active", priority: "high", content_count: 0, weight: 2, randomizer_enabled: true },
  { ...base("top_knowledge"), pillar_id: "pil_islam", name: "Knowledge", description: "Ilm, history, and Islamic thought.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
  { ...base("top_comparative"), pillar_id: "pil_islam", name: "Comparative Religion", description: "Common ground and honest contrast.", status: "active", priority: "medium", content_count: 0, weight: 1, randomizer_enabled: true },
];

/* ── Pain Points ─────────────────────────────────────────── */
const pain_points: PainPoint[] = [
  { ...base("pp_time"), pillar_id: "pil_ai", title: "Drowning in repetitive manual work", description: "Owners spend 10+ hrs/week on tasks AI could handle.", audience: "Solo business owners", intensity: "high", tags: ["time"] },
  { ...base("pp_overwhelm"), pillar_id: "pil_ai", title: "Overwhelmed by too many AI tools", description: "Analysis paralysis from the tool firehose.", audience: "Non-technical founders", intensity: "high", tags: ["overwhelm"] },
  { ...base("pp_consistency"), pillar_id: "pil_create", title: "Can't stay consistent with content", description: "Posts in bursts then disappears for weeks.", audience: "Creators", intensity: "high", tags: ["consistency"] },
  { ...base("pp_invisible"), pillar_id: "pil_brand", title: "Doing great work but invisible online", description: "Skilled but no audience or authority.", audience: "Experts & consultants", intensity: "medium", tags: [] },
  { ...base("pp_noleads"), pillar_id: "pil_offer", title: "Big audience, no leads or sales", description: "Engagement without revenue.", audience: "Established creators", intensity: "high", tags: ["revenue"] },
];

const objections: Objection[] = [
  { ...base("obj_time"), title: "I don't have time to learn AI", response: "Start with one 15-minute workflow that saves you an hour.", pillar_id: "pil_ai" },
  { ...base("obj_tech"), title: "I'm not technical enough", response: "These are no-code tools — if you can use email, you can do this.", pillar_id: "pil_ai" },
];

/* ── Offers & CTAs ───────────────────────────────────────── */
const offers: Offer[] = [
  { ...base("off_course"), name: "AI Automation Mastery", description: "Flagship course on agentic business workflows.", price: "$497", url: "https://example.com/mastery", active: true },
  { ...base("off_newsletter"), name: "The Builder's Newsletter", description: "Weekly practical AI playbook.", price: "Free", url: "https://example.com/newsletter", active: true },
  { ...base("off_consult"), name: "1:1 Automation Audit", description: "90-min done-with-you audit.", price: "$750", url: "https://example.com/audit", active: false },
];
const ctas: Cta[] = [
  { ...base("cta_news"), text: "Join 12,000 builders in the free newsletter", type: "newsletter", url: "https://example.com/newsletter" },
  { ...base("cta_dm"), text: 'Comment "AGENT" and I\'ll DM you the workflow', type: "dm_trigger", url: null },
  { ...base("cta_course"), text: "Enroll in AI Automation Mastery", type: "sales", url: "https://example.com/mastery" },
];

/* ── Hooks ───────────────────────────────────────────────── */
const hookRows: Array<Omit<Hook, "creator_id" | "source" | "example_cta" | "example_caption" | "source_url">> = [
  { ...base("hk_1"), title: "Nobody talks about this AI trick that saves 10+ hours a week", hook_type: "nobody_tells_you", description: "Curiosity + tangible time benefit.", emotional_driver: "curiosity", platform_fit: ["tiktok", "instagram", "youtube"], examples: ['"Nobody talks about this AI trick..."', '"The thing no one tells you about agents"'], variations: ["The AI trick nobody talks about", "This saves me 10 hours a week and nobody mentions it"], notes: "Top performer. Pair with a screen recording.", performance_score: 92, usage_count: 7, favorite: true, pillar_id: "pil_ai", tags: ["proven"] },
  { ...base("hk_2"), title: "Most businesses use AI completely backwards", hook_type: "contrarian", description: "Pattern interrupt + authority.", emotional_driver: "surprise", platform_fit: ["linkedin", "x", "instagram"], examples: ['"Most businesses use AI backwards"'], variations: ["You're using AI backwards", "The backwards way most people use AI"], notes: "Strong on LinkedIn.", performance_score: 84, usage_count: 4, favorite: true, pillar_id: "pil_ai", tags: ["proven"] },
  { ...base("hk_3"), title: "I wish I knew this before I wasted 6 months", hook_type: "wish_i_knew", description: "Regret + relatability.", emotional_driver: "relief", platform_fit: ["tiktok", "instagram"], examples: [], variations: ["What I wish I knew 6 months ago"], notes: "", performance_score: 78, usage_count: 3, favorite: false, pillar_id: "pil_brand", tags: [] },
  { ...base("hk_4"), title: "Stop chasing followers. Chase the right people.", hook_type: "contrarian", description: "Values-driven reframe.", emotional_driver: "validation", platform_fit: ["instagram", "linkedin"], examples: [], variations: [], notes: "", performance_score: 71, usage_count: 2, favorite: false, pillar_id: "pil_brand", tags: [] },
  { ...base("hk_5"), title: "3 automations that save me 10+ hours every week", hook_type: "data_driven", description: "Specific number + benefit.", emotional_driver: "desire", platform_fit: ["youtube", "tiktok"], examples: [], variations: ["The 3 automations I'd never give up"], notes: "", performance_score: 88, usage_count: 5, favorite: true, pillar_id: "pil_ai", tags: ["proven"] },
  { ...base("hk_6"), title: "The mistake that's killing your content reach", hook_type: "mistake_based", description: "Fear of loss.", emotional_driver: "fear", platform_fit: ["instagram", "tiktok"], examples: [], variations: [], notes: "", performance_score: 69, usage_count: 1, favorite: false, pillar_id: "pil_create", tags: [] },
  { ...base("hk_7"), title: "If you're still doing this manually, you're costing yourself money", hook_type: "warning", description: "Loss aversion.", emotional_driver: "fear", platform_fit: ["linkedin"], examples: [], variations: [], notes: "", performance_score: 74, usage_count: 2, favorite: false, pillar_id: "pil_offer", tags: [] },
  { ...base("hk_8"), title: "Here's the exact framework I use to script every video", hook_type: "framework", description: "Promise of a system.", emotional_driver: "desire", platform_fit: ["youtube", "instagram"], examples: [], variations: [], notes: "", performance_score: 81, usage_count: 3, favorite: false, pillar_id: "pil_create", tags: ["proven"] },
];
const hooks: Hook[] = [
  ...hookRows.map((h) => ({ creator_id: null, source: "curated", example_cta: null, example_caption: null, source_url: null, ...h })),
  // Demo creator-tagged hooks (real imports come from scripts/import-creator-hooks.mjs).
  { ...base("hk_cooper_1"), title: "There's a hidden feature inside Claude Code that almost nobody knows exists", hook_type: "nobody_tells_you", description: "Cooper — hidden-feature family.", emotional_driver: "curiosity", platform_fit: ["instagram"], examples: [], variations: [], notes: "", performance_score: null, usage_count: 0, favorite: false, pillar_id: null, tags: ["cooper", "hidden_feature"], creator_id: "cr_cooper", source: "creator_import", example_cta: "Comment TERMINAL and I'll send you the full guide.", example_caption: "Save this and send it to someone who uses Claude Code.", source_url: "https://www.instagram.com/p/DZ-bvJKuYau/" },
  { ...base("hk_mariah_1"), title: "A new study says X% of AI answers are wrong. Here's the 3-question check I run.", hook_type: "data_driven", description: "Mariah — authority-borrow / newsjack family.", emotional_driver: "surprise", platform_fit: ["instagram"], examples: [], variations: [], notes: "", performance_score: null, usage_count: 0, favorite: false, pillar_id: null, tags: ["mariah", "authority_borrow"], creator_id: "cr_mariah", source: "creator_import", example_cta: "Comment CHECK and I'll send you the checklist.", example_caption: "Comment CHECK and I'll send you the exact prompts.", source_url: null },
];

/* ── Visual Frameworks ───────────────────────────────────── */
const visual_frameworks: VisualFramework[] = [
  { ...base("vf_talking"), name: "Talking Head", framework_type: "talking_head", description: "You, on camera, delivering a sharp point with energy.", thumbnail_url: null, difficulty: "easy", effort: "low", best_for: "Authority + connection", steps: ["Strong hook in first 2s", "One core idea", "Proof or example", "CTA"], example_urls: ["https://www.instagram.com/alexhormozi/reels/", "https://www.instagram.com/garyvee/reels/", "https://www.tiktok.com/@garyvee", "https://www.tiktok.com/@ahormozi", "https://www.youtube.com/@AlexHormozi/shorts", "https://www.youtube.com/@TinaHuang1"], platform_fit: ["instagram", "tiktok", "youtube"], performance_score: 86, usage_count: 24, tags: ["core"] },
  { ...base("vf_green"), name: "Green Screen", framework_type: "green_screen", description: "React to an article, post, or screenshot behind you.", thumbnail_url: null, difficulty: "easy", effort: "low", best_for: "News reactions & commentary", steps: ["Pick a screenshot", "React with a take", "Add context"], example_urls: ["https://www.instagram.com/evolving.ai/reels/", "https://www.instagram.com/uncover.ai/reels/", "https://www.tiktok.com/@mattrwolfe", "https://www.tiktok.com/@aiforhumansshow", "https://www.youtube.com/@mreflow/videos", "https://www.youtube.com/@matthew_berman/videos"], platform_fit: ["tiktok", "instagram", "youtube"], performance_score: 79, usage_count: 12, tags: [] },
  { ...base("vf_screen"), name: "Screen Recording", framework_type: "screen_recording", description: "Show the actual workflow on screen with voiceover.", thumbnail_url: null, difficulty: "medium", effort: "medium", best_for: "Tutorials & demos", steps: ["Hook", "Show the build", "Recap"], example_urls: ["https://www.instagram.com/chatgptmastery/reels/", "https://www.instagram.com/chatgptips/reels/", "https://www.tiktok.com/@rileybrown.ai", "https://www.tiktok.com/@handlytech", "https://www.tiktok.com/@setups_ai", "https://www.youtube.com/@nateherk/videos", "https://www.youtube.com/@nicksaraev/videos", "https://www.youtube.com/@daveebbelaar/videos"], platform_fit: ["instagram", "youtube", "tiktok"], performance_score: 83, usage_count: 18, tags: ["proven"] },
  { ...base("vf_carousel"), name: "Carousel / Slide Deck", framework_type: "carousel", description: "Swipeable educational slides.", thumbnail_url: null, difficulty: "medium", effort: "medium", best_for: "Saves & shares", steps: ["Hook slide", "5-7 value slides", "CTA slide"], example_urls: ["https://www.instagram.com/laraacostar/", "https://www.instagram.com/theaifield/", "https://www.tiktok.com/@power.ai", "https://www.tiktok.com/@setups_ai", "https://www.youtube.com/@Laraacosta", "https://www.youtube.com/@rubenhassid"], platform_fit: ["instagram", "linkedin", "tiktok", "youtube"], performance_score: 77, usage_count: 9, tags: [] },
  { ...base("vf_tutorial"), name: "Tutorial / Step-by-Step", framework_type: "tutorial", description: "Teach a complete process start to finish.", thumbnail_url: null, difficulty: "hard", effort: "high", best_for: "High-intent audiences", steps: ["Promise outcome", "Steps", "Result"], example_urls: ["https://www.instagram.com/chatgptmastery/reels/", "https://www.instagram.com/evolving.ai/reels/", "https://www.tiktok.com/@handlytech", "https://www.tiktok.com/@rileybrown.ai", "https://www.youtube.com/@LiamOttley/videos", "https://www.youtube.com/@nateherk/videos", "https://www.youtube.com/@daveebbelaar/videos"], platform_fit: ["instagram", "tiktok", "youtube"], performance_score: 72, usage_count: 6, tags: [] },
  { ...base("vf_news"), name: "News Reaction", framework_type: "news_reaction", description: "Timely take on a breaking development.", thumbnail_url: null, difficulty: "easy", effort: "low", best_for: "Riding trends", steps: ["The news", "Why it matters", "Your take"], example_urls: ["https://www.instagram.com/evolving.ai/reels/", "https://www.instagram.com/uncover.ai/reels/", "https://www.tiktok.com/@mattrwolfe", "https://www.tiktok.com/@aiforhumansshow", "https://www.youtube.com/@TheAiGrid/videos", "https://www.youtube.com/@mreflow/videos"], platform_fit: ["instagram", "x", "tiktok", "youtube"], performance_score: 75, usage_count: 11, tags: ["trend"] },
  { ...base("vf_broll"), name: "B-Roll Voiceover", framework_type: "b_roll_voiceover", description: "Cinematic b-roll with a scripted voiceover.", thumbnail_url: null, difficulty: "medium", effort: "high", best_for: "Story & brand", steps: ["Script", "Capture b-roll", "Edit to VO"], example_urls: ["https://www.instagram.com/imangadzhi/reels/", "https://www.instagram.com/soraofficial/reels/", "https://www.tiktok.com/@simonsquibb", "https://www.tiktok.com/@garyvee", "https://www.youtube.com/@ImanGadzhi/videos", "https://www.youtube.com/@SimonSquibb/videos"], platform_fit: ["instagram", "tiktok", "youtube"], performance_score: 70, usage_count: 4, tags: [] },
  { ...base("vf_split"), name: "Split Screen", framework_type: "split_screen", description: "Compare two things side by side.", thumbnail_url: null, difficulty: "medium", effort: "medium", best_for: "Comparisons", steps: ["Setup", "A vs B", "Verdict"], example_urls: ["https://www.instagram.com/theaifield/reels/", "https://www.instagram.com/power.ai/reels/", "https://www.tiktok.com/@aiforhumansshow", "https://www.tiktok.com/@simonsquibb", "https://www.youtube.com/@AllAboutAI/videos", "https://www.youtube.com/@matthew_berman/videos"], platform_fit: ["instagram", "tiktok", "youtube"], performance_score: 68, usage_count: 3, tags: [] },
];

/* ── Creators ────────────────────────────────────────────── */
// modeling_status derives from the "copycat-study" tag (Cooper & Mariah).
const creatorSeedRows: Omit<Creator, "modeling_status">[] = [
  { ...base("cr_alex"), name: "Alex Hormozi", handle: "@alexhormozi", avatar_url: null, bio: "Entrepreneur, investor, and author. Founder of Acquisition.com.", niche: "Business & Sales", status: "high_priority", priority: "high", platforms: [{ platform: "instagram", handle: "@alexhormozi", url: "https://www.instagram.com/alexhormozi/", followers: 2_100_000 }, { platform: "youtube", handle: "Alex Hormozi", url: "https://www.youtube.com/@AlexHormozi", followers: 1_400_000 }, { platform: "x", handle: "@AlexHormozi", url: "https://x.com/AlexHormozi", followers: 580_000 }, { platform: "tiktok", handle: "@ahormozi", url: "https://www.tiktok.com/@ahormozi" }, { platform: "facebook", handle: "ahormozi", url: "https://www.facebook.com/ahormozi/" }, { platform: "website", handle: "acquisition.com", url: "https://www.acquisition.com/" }], primary_platform: "instagram", followers: 2_100_000, avg_views: 420_000, engagement_rate: 4.2, common_hooks: ["Most people get X wrong", "Here's how to..."], common_formats: ["Talking head", "Whiteboard"], visual_patterns: ["Bold captions", "High contrast", "Fast cuts"], content_pillars: ["Sales", "Offers", "Mindset"], related_ideas: ["My version of the $100M offers framework"], notes: "Master of value-dense talking heads. Study his offer breakdowns.", tags: ["mentor", "study"] },
  { ...base("cr_lara"), name: "Lara Acosta", handle: "@laraacostar", avatar_url: null, bio: "Personal branding on LinkedIn.", niche: "Personal Branding", status: "favorite", priority: "high", platforms: [{ platform: "linkedin", handle: "Lara Acosta", url: "https://www.linkedin.com/in/lara-acosta/", followers: 220_000 }, { platform: "instagram", handle: "@laraacostar", url: "https://www.instagram.com/laraacostar/", followers: 95_000 }, { platform: "x", handle: "@laraacostar", url: "https://x.com/laraacostar" }, { platform: "youtube", handle: "@Laraacosta", url: "https://www.youtube.com/@Laraacosta" }, { platform: "tiktok", handle: "@laraacostar", url: "https://www.tiktok.com/@laraacostar" }, { platform: "website", handle: "laraacosta.com", url: "https://www.laraacosta.com/" }], primary_platform: "linkedin", followers: 220_000, avg_views: 60_000, engagement_rate: 6.8, common_hooks: ["I grew X in Y", "Steal my framework"], common_formats: ["Carousel", "Text post"], visual_patterns: ["Personal photos", "Clean carousels"], content_pillars: ["Personal brand", "Writing"], related_ideas: ["My LinkedIn growth system as a carousel"], notes: "Best LinkedIn carousels in the space.", tags: ["study"] },
  { ...base("cr_dan"), name: "Dan Koe", handle: "@thedankoe", avatar_url: null, bio: "Solopreneurship & digital writing.", niche: "Solopreneur", status: "watching", priority: "medium", platforms: [{ platform: "x", handle: "@thedankoe", url: "https://x.com/thedankoe", followers: 480_000 }, { platform: "youtube", handle: "Dan Koe", url: "https://www.youtube.com/@DanKoeTalks", followers: 600_000 }, { platform: "instagram", handle: "@thedankoe", url: "https://www.instagram.com/thedankoe/" }, { platform: "tiktok", handle: "@thedankoe", url: "https://www.tiktok.com/@thedankoe" }, { platform: "linkedin", handle: "dan-koe", url: "https://www.linkedin.com/in/dan-koe/" }, { platform: "website", handle: "thedankoe.com", url: "https://thedankoe.com/" }], primary_platform: "youtube", followers: 600_000, avg_views: 180_000, engagement_rate: 3.9, common_hooks: ["The future belongs to...", "Why you're stuck"], common_formats: ["Long-form essay", "Talking head"], visual_patterns: ["Minimal", "Essayistic"], content_pillars: ["Mindset", "Writing", "Business"], related_ideas: [], notes: "Great at philosophical reframes.", tags: [] },
  { ...base("cr_nat"), name: "Nathan Barry", handle: "@nathanbarry", avatar_url: null, bio: "Founder of Kit (ConvertKit).", niche: "Creator Economy", status: "watching", priority: "low", platforms: [{ platform: "x", handle: "@nathanbarry", url: "https://x.com/nathanbarry", followers: 190_000 }, { platform: "instagram", handle: "@nathanbarry", url: "https://www.instagram.com/nathanbarry/" }, { platform: "youtube", handle: "@nathanbarry", url: "https://www.youtube.com/@nathanbarry" }, { platform: "tiktok", handle: "@nathanbarry", url: "https://www.tiktok.com/@nathanbarry" }, { platform: "linkedin", handle: "nathanbarry", url: "https://www.linkedin.com/in/nathanbarry/" }, { platform: "website", handle: "nathanbarry.com", url: "https://nathanbarry.com/" }], primary_platform: "x", followers: 190_000, avg_views: 40_000, engagement_rate: 2.8, common_hooks: ["The ladders of wealth creation"], common_formats: ["Text post", "Thread"], visual_patterns: ["Diagrams"], content_pillars: ["Creator business"], related_ideas: [], notes: "", tags: [] },
  { ...base("cr_gary"), name: "Gary Vaynerchuk", handle: "@garyvee", avatar_url: null, bio: "Chairman of VaynerX.", niche: "Marketing", status: "watching", priority: "medium", platforms: [{ platform: "instagram", handle: "@garyvee", url: "https://www.instagram.com/garyvee/", followers: 10_300_000 }, { platform: "tiktok", handle: "@garyvee", url: "https://www.tiktok.com/@garyvee", followers: 16_000_000 }, { platform: "youtube", handle: "@garyvee", url: "https://www.youtube.com/@garyvee" }, { platform: "linkedin", handle: "garyvaynerchuk", url: "https://www.linkedin.com/in/garyvaynerchuk/" }, { platform: "x", handle: "@garyvee", url: "https://x.com/garyvee" }, { platform: "website", handle: "garyvaynerchuk.com", url: "https://garyvaynerchuk.com/" }], primary_platform: "tiktok", followers: 16_000_000, avg_views: 900_000, engagement_rate: 1.9, common_hooks: ["Stop doing X", "The truth about..."], common_formats: ["Clips", "Talking head"], visual_patterns: ["Captioned clips"], content_pillars: ["Marketing", "Hustle"], related_ideas: [], notes: "Clip machine — study his repurposing.", tags: ["repurposing"] },
  { ...base("cr_iman"), name: "Iman Gadzhi", handle: "@imangadzhi", avatar_url: null, bio: "Education & agency.", niche: "Agency / Education", status: "favorite", priority: "high", platforms: [{ platform: "instagram", handle: "@imangadzhi", url: "https://www.instagram.com/imangadzhi/", followers: 2_400_000 }, { platform: "youtube", handle: "Iman Gadzhi", url: "https://www.youtube.com/@ImanGadzhi", followers: 4_300_000 }, { platform: "tiktok", handle: "@imangadzhi", url: "https://www.tiktok.com/@imangadzhi" }, { platform: "linkedin", handle: "imangadzhi", url: "https://www.linkedin.com/in/imangadzhi/" }, { platform: "x", handle: "@GadzhiIman", url: "https://x.com/GadzhiIman" }, { platform: "website", handle: "gadzhi.com", url: "https://gadzhi.com/" }], primary_platform: "youtube", followers: 4_300_000, avg_views: 700_000, engagement_rate: 3.2, common_hooks: ["How I went from X to Y", "The brutal truth"], common_formats: ["Cinematic VO", "Talking head"], visual_patterns: ["Cinematic b-roll", "High production"], content_pillars: ["Business", "Lifestyle"], related_ideas: ["Cinematic story version of my origin"], notes: "Production quality benchmark.", tags: ["production"] },

  /* ── Curated AI / automation / build creators (from scripts/creators.json) ── */
  { ...base("cr_evolving"), name: "Evolving AI", handle: "@evolving.ai", avatar_url: null, bio: "Daily AI news, tools, and demos for a mass audience.", niche: "AI News", status: "high_priority", priority: "high", platforms: [{ platform: "instagram", handle: "@evolving.ai", url: "https://www.instagram.com/evolving.ai/", followers: 3_400_000 }, { platform: "tiktok", handle: "@evolving.ai", url: "https://www.tiktok.com/@evolving.ai" }, { platform: "x", handle: "@Evolving_AI", url: "https://twitter.com/evolving_ai" }, { platform: "website", handle: "evolvingai.io", url: "https://evolvingai.io/" }, { platform: "youtube", handle: "Search: Evolving AI", url: "https://www.youtube.com/results?search_query=Evolving+AI" }, { platform: "linkedin", handle: "Search: Evolving AI", url: "https://www.google.com/search?q=Evolving+AI+linkedin" }], primary_platform: "instagram", followers: 3_400_000, avg_views: 500_000, engagement_rate: 3.5, common_hooks: ["This new AI tool just changed everything", "You won't believe what AI can do now"], common_formats: ["Green screen news", "Screen recording demo"], visual_patterns: ["Bold captions", "Tool screenshots", "Fast cuts"], content_pillars: ["AI news", "AI tools"], related_ideas: ["Daily AI tool spotlight in green-screen format"], notes: "Reference for high-volume AI news in short form. Study pacing + caption style.", tags: ["ai", "news", "study"] },
  { ...base("cr_allie"), name: "Allie K. Miller", handle: "alliekmiller", avatar_url: null, bio: "Former Amazon/IBM AI leader. #1 voice in AI for business.", niche: "AI for Business", status: "high_priority", priority: "high", platforms: [{ platform: "linkedin", handle: "Allie K. Miller", url: "https://www.linkedin.com/in/alliekmiller/", followers: 1_600_000 }, { platform: "instagram", handle: "@alliekmiller", url: "https://www.instagram.com/alliekmiller/" }, { platform: "x", handle: "@alliekmiller", url: "https://x.com/alliekmiller" }, { platform: "tiktok", handle: "@alliekmiller", url: "https://www.tiktok.com/@alliekmiller" }, { platform: "youtube", handle: "Allie K Miller", url: "https://www.youtube.com/c/AllieKMillerChannel" }, { platform: "website", handle: "alliekmiller.com", url: "https://www.alliekmiller.com/" }, { platform: "other", handle: "AI with Allie (newsletter)", url: "https://aiwithallie.beehiiv.com/" }], primary_platform: "linkedin", followers: 1_600_000, avg_views: 120_000, engagement_rate: 4.0, common_hooks: ["Here's how leaders are actually using AI", "Most companies are doing AI wrong"], common_formats: ["Text post", "Carousel", "Listicle"], visual_patterns: ["Clean text posts", "Numbered lists"], content_pillars: ["AI for business", "AI strategy"], related_ideas: ["AI-for-business checklist as a LinkedIn carousel"], notes: "Exactly the AI-for-business lane. Study how she frames enterprise AI for execs.", tags: ["ai", "business", "study"] },
  { ...base("cr_tina"), name: "Tina Huang", handle: "@TinaHuang1", avatar_url: null, bio: "Ex-Meta data scientist teaching AI, data, and tech careers.", niche: "AI Education", status: "favorite", priority: "high", platforms: [{ platform: "youtube", handle: "@TinaHuang1", url: "https://www.youtube.com/@TinaHuang1", followers: 1_000_000 }, { platform: "instagram", handle: "@hellotinah", url: "https://www.instagram.com/hellotinah/" }, { platform: "x", handle: "@hellotinah", url: "https://x.com/hellotinah" }, { platform: "substack", handle: "Boop's Keyboard", url: "https://tinahuang.substack.com/" }, { platform: "linkedin", handle: "tinaw-h", url: "https://www.linkedin.com/in/tinaw-h/" }, { platform: "website", handle: "Lonely Octopus", url: "https://www.lonelyoctopus.com/" }], primary_platform: "youtube", followers: 1_000_000, avg_views: 150_000, engagement_rate: 3.8, common_hooks: ["The AI skills that actually matter", "How I'd learn AI in 2026"], common_formats: ["Talking head", "Screen recording", "Tutorial"], visual_patterns: ["Talking head + screen", "Roadmap graphics"], content_pillars: ["AI education", "Tech careers"], related_ideas: ["My AI learning roadmap as a YouTube long-form"], notes: "Great at turning education into authority. Study her roadmap framing.", tags: ["ai", "education", "study"] },
  { ...base("cr_zain"), name: "Zain Kahn", handle: "zainkahn", avatar_url: null, bio: "Founder of Superhuman AI newsletter (1M+ readers).", niche: "Learn AI", status: "high_priority", priority: "high", platforms: [{ platform: "linkedin", handle: "Zain Kahn", url: "https://www.linkedin.com/in/zainkahn/", followers: 988_000 }, { platform: "x", handle: "@heykahn", url: "https://x.com/heykahn" }, { platform: "youtube", handle: "@zain_kahn", url: "https://www.youtube.com/@zain_kahn" }, { platform: "website", handle: "Superhuman AI", url: "https://www.superhuman.ai/" }, { platform: "instagram", handle: "@zainkahn", url: "https://www.instagram.com/zainkahn/" }, { platform: "tiktok", handle: "@zainkahn", url: "https://www.tiktok.com/@zainkahn" }], primary_platform: "linkedin", followers: 988_000, avg_views: 90_000, engagement_rate: 4.5, common_hooks: ["10 AI tools that feel illegal to know", "Save this AI prompt"], common_formats: ["Listicle", "Carousel", "Thread"], visual_patterns: ["Numbered tool lists", "Prompt screenshots"], content_pillars: ["AI tools", "Learn AI"], related_ideas: ["Weekly AI tools listicle feeding the newsletter"], notes: "Newsletter-to-social engine. Study the listicle-to-subscriber funnel.", tags: ["ai", "tools", "newsletter", "study"] },
  { ...base("cr_mattwolfe"), name: "Matt Wolfe", handle: "@mreflow", avatar_url: null, bio: "Top AI-tools YouTuber. Curates the AI tool landscape (Future Tools).", niche: "AI Tools & News", status: "high_priority", priority: "high", platforms: [{ platform: "youtube", handle: "@mreflow", url: "https://www.youtube.com/@mreflow", followers: 835_000 }, { platform: "x", handle: "@mreflow", url: "https://x.com/mreflow" }, { platform: "instagram", handle: "@mr.eflow", url: "https://www.instagram.com/mr.eflow/" }, { platform: "tiktok", handle: "@mattrwolfe", url: "https://www.tiktok.com/@mattrwolfe" }, { platform: "facebook", handle: "mattrwolfe", url: "https://www.facebook.com/mattrwolfe" }, { platform: "linkedin", handle: "matt-wolfe", url: "https://www.linkedin.com/in/matt-wolfe-30841712/" }, { platform: "website", handle: "mattwolfe.com", url: "https://mattwolfe.com/" }, { platform: "other", handle: "Future Tools", url: "https://futuretools.io" }], primary_platform: "youtube", followers: 835_000, avg_views: 200_000, engagement_rate: 3.4, common_hooks: ["The AI news you missed this week", "I tested every new AI tool so you don't have to"], common_formats: ["Screen recording", "Talking head", "Tool demo"], visual_patterns: ["Screen + webcam", "Tool walkthroughs"], content_pillars: ["AI tools", "AI news"], related_ideas: ["Weekly AI tools roundup in screen-recording format"], notes: "Benchmark for AI tool reviews. Study how he demos tools fast.", tags: ["ai", "tools", "review", "study"] },
  { ...base("cr_ruben"), name: "Ruben Hassid", handle: "ruben-hassid", avatar_url: null, bio: "\"How to AI\" — top AI educator on LinkedIn.", niche: "How to AI", status: "high_priority", priority: "high", platforms: [{ platform: "linkedin", handle: "Ruben Hassid", url: "https://www.linkedin.com/in/ruben-hassid/", followers: 685_000 }, { platform: "x", handle: "@RubenHssd", url: "https://x.com/RubenHssd" }, { platform: "youtube", handle: "@rubenhassid", url: "https://www.youtube.com/@rubenhassid" }, { platform: "substack", handle: "How to AI", url: "https://ruben.substack.com" }, { platform: "website", handle: "how-to-ai.guide", url: "https://how-to-ai.guide" }, { platform: "instagram", handle: "@rubenhassid", url: "https://www.instagram.com/rubenhassid/" }, { platform: "tiktok", handle: "@rubenhassid", url: "https://www.tiktok.com/@rubenhassid" }], primary_platform: "linkedin", followers: 685_000, avg_views: 110_000, engagement_rate: 5.2, common_hooks: ["I tested ChatGPT so you don't have to", "Copy-paste this AI workflow"], common_formats: ["Carousel", "Infographic", "Text post"], visual_patterns: ["Branded carousels", "Before/after screenshots"], content_pillars: ["How to AI", "Productivity"], related_ideas: ["Copy-paste AI workflow carousel series"], notes: "Master of the practical-AI carousel. Study his visual templates.", tags: ["ai", "howto", "carousel", "study"] },
  { ...base("cr_liam"), name: "Liam Ottley", handle: "@LiamOttley", avatar_url: null, bio: "AI automation agency (AAA) playbook and community.", niche: "AI Automation Agency", status: "high_priority", priority: "high", platforms: [{ platform: "youtube", handle: "@LiamOttley", url: "https://www.youtube.com/@LiamOttley", followers: 666_000 }, { platform: "instagram", handle: "@liamottley", url: "https://www.instagram.com/liamottley/" }, { platform: "x", handle: "@liamottley_", url: "https://x.com/liamottley_" }, { platform: "tiktok", handle: "@liamottleytiktoks", url: "https://www.tiktok.com/@liamottleytiktoks" }, { platform: "linkedin", handle: "liamottley", url: "https://www.linkedin.com/in/liamottley" }, { platform: "website", handle: "liamottley.com", url: "https://www.liamottley.com/" }, { platform: "other", handle: "@liamottley (Skool)", url: "https://www.skool.com/@liamottley" }], primary_platform: "youtube", followers: 666_000, avg_views: 130_000, engagement_rate: 3.6, common_hooks: ["How to start an AI automation agency", "I made $X with this AI agent"], common_formats: ["Tutorial", "Screen recording", "Talking head"], visual_patterns: ["Screen + webcam", "Step-by-step builds"], content_pillars: ["AI automation", "Agency business"], related_ideas: ["Step-by-step AI agent build tutorial"], notes: "Direct model for an AAA content strategy. Study his tutorial structure.", tags: ["ai", "automation", "agency", "study"] },
  { ...base("cr_berman"), name: "Matthew Berman", handle: "@matthew_berman", avatar_url: null, bio: "AI news and model deep-dives for builders.", niche: "AI News", status: "favorite", priority: "medium", platforms: [{ platform: "youtube", handle: "@matthew_berman", url: "https://www.youtube.com/@matthew_berman", followers: 517_000 }, { platform: "x", handle: "@MatthewBerman", url: "https://x.com/MatthewBerman" }, { platform: "instagram", handle: "@matthewberman_ai", url: "https://www.instagram.com/matthewberman_ai/" }, { platform: "linkedin", handle: "matthewberman", url: "https://www.linkedin.com/in/matthewberman/" }, { platform: "substack", handle: "matthewberman", url: "https://matthewberman.substack.com" }, { platform: "website", handle: "forwardfuture.ai", url: "https://forwardfuture.ai/" }], primary_platform: "youtube", followers: 517_000, avg_views: 120_000, engagement_rate: 3.1, common_hooks: ["This new model just beat GPT", "Let's test the new AI model"], common_formats: ["Screen recording", "News reaction", "Model test"], visual_patterns: ["Screen + webcam", "Benchmark tables"], content_pillars: ["AI news", "AI models"], related_ideas: ["Hands-on test of the latest model release"], notes: "Good for technical-but-accessible model coverage.", tags: ["ai", "news", "models"] },
  { ...base("cr_riley"), name: "Riley Brown", handle: "@rileybrownai", avatar_url: null, bio: "Build apps with AI (vibe-coding) for non-engineers.", niche: "Build with AI", status: "favorite", priority: "high", platforms: [{ platform: "youtube", handle: "@rileybrownai", url: "https://www.youtube.com/@rileybrownai/shorts", followers: 252_000 }, { platform: "instagram", handle: "@realrileybrown", url: "https://www.instagram.com/realrileybrown/" }, { platform: "tiktok", handle: "@rileybrown.ai", url: "https://www.tiktok.com/@rileybrown.ai" }, { platform: "x", handle: "@rileybrown_ai", url: "https://x.com/rileybrown_ai" }, { platform: "linkedin", handle: "riley-brown", url: "https://www.linkedin.com/in/riley-brown-7441b1101/" }, { platform: "website", handle: "rileybrown.xyz", url: "https://rileybrown.xyz/" }, { platform: "other", handle: "@realrileybrown (Threads)", url: "https://www.threads.net/@realrileybrown" }], primary_platform: "youtube", followers: 252_000, avg_views: 80_000, engagement_rate: 4.2, common_hooks: ["I built an app with just a prompt", "You don't need to code anymore"], common_formats: ["Screen recording", "Short-form build", "Talking head"], visual_patterns: ["Screen capture", "Build-along shorts"], content_pillars: ["Build with AI", "No-code"], related_ideas: ["Build a tiny app live in a 60s short"], notes: "Trending vibe-coding format. Study how he compresses a build into a short.", tags: ["ai", "build", "nocode", "study"] },
  { ...base("cr_nicksaraev"), name: "Nick Saraev", handle: "@nicksaraev", avatar_url: null, bio: "AI automation systems with Make and n8n.", niche: "AI Automation Agency", status: "watching", priority: "medium", platforms: [{ platform: "youtube", handle: "@nicksaraev", url: "https://www.youtube.com/@nicksaraev", followers: 206_000 }, { platform: "x", handle: "@nicksaraev", url: "https://x.com/nicksaraev" }, { platform: "instagram", handle: "@nick_saraev", url: "https://www.instagram.com/nick_saraev/" }, { platform: "website", handle: "nicksaraev.com", url: "https://nicksaraev.com/" }, { platform: "facebook", handle: "nick.john.wells", url: "https://www.facebook.com/nick.john.wells" }, { platform: "other", handle: "Maker School", url: "https://makerschoolnicksaraev.com/" }, { platform: "tiktok", handle: "@nicksaraev", url: "https://www.tiktok.com/@nicksaraev" }, { platform: "linkedin", handle: "nicksaraev", url: "https://www.linkedin.com/in/nicksaraev/" }], primary_platform: "youtube", followers: 206_000, avg_views: 60_000, engagement_rate: 3.9, common_hooks: ["This automation makes me $X/mo", "Build this Make.com system"], common_formats: ["Tutorial", "Screen recording"], visual_patterns: ["Workflow diagrams", "Screen walkthroughs"], content_pillars: ["AI automation", "No-code"], related_ideas: ["Make.com lead-gen system walkthrough"], notes: "Deep automation builds. Reference for systems-heavy tutorials.", tags: ["ai", "automation", "nocode"] },
  { ...base("cr_nateherk"), name: "Nate Herk", handle: "@nateherk", avatar_url: null, bio: "n8n automation tutorials for AI agents.", niche: "n8n Automation", status: "watching", priority: "medium", platforms: [{ platform: "youtube", handle: "@nateherk", url: "https://www.youtube.com/@nateherk", followers: 386_000 }, { platform: "x", handle: "@nateherk", url: "https://x.com/nateherk" }, { platform: "instagram", handle: "@nateherk", url: "https://www.instagram.com/nateherk" }, { platform: "linkedin", handle: "nateherkelman", url: "https://www.linkedin.com/in/nateherkelman/" }, { platform: "website", handle: "nateherk.com", url: "https://www.nateherk.com/" }, { platform: "other", handle: "AI Automation Society (Skool)", url: "https://www.skool.com/ai-automation-society" }], primary_platform: "youtube", followers: 386_000, avg_views: 70_000, engagement_rate: 4.0, common_hooks: ["Build this n8n AI agent", "Automate this with n8n in 10 min"], common_formats: ["Tutorial", "Screen recording"], visual_patterns: ["n8n canvas walkthroughs", "Node diagrams"], content_pillars: ["AI automation", "n8n"], related_ideas: ["n8n AI agent build for content repurposing"], notes: "Core n8n tutorial format. Reference for no-code agent builds.", tags: ["ai", "automation", "n8n"] },

  /* ── Copycat study creators (real corpus imported via scripts/import-copycat-research.mjs) ── */
  { ...base("cr_cooper"), name: "Cooper Simson", handle: "@cooper.simson", avatar_url: null, bio: "Runs a finite numbered 'Day N of…' series teaching Claude / Claude Code to non-technical people. Studied corpus: 154 reels with transcripts.", niche: "Claude / AI for non-technical people", status: "high_priority", priority: "high", platforms: [{ platform: "instagram", handle: "@cooper.simson", url: "https://www.instagram.com/cooper.simson/" }], primary_platform: "instagram", followers: null, avg_views: null, engagement_rate: null, common_hooks: [], common_formats: ["Talking head", "Screen demo"], visual_patterns: ["Talking Head", "Screen Recording"], content_pillars: [], related_ideas: [], notes: "Copycat study — hook/CTA source.", tags: ["copycat-study"] },
  { ...base("cr_mariah"), name: "Mariah Brunner", handle: "@itsmariahbrunner", avatar_url: null, bio: "AI with Mariah — brute-force volume (~6 reels/day) of ~60s Claude-teaching reels. Studied corpus: 416 reels, 33 transcripts.", niche: "AI for work & automation", status: "high_priority", priority: "high", platforms: [{ platform: "instagram", handle: "@itsmariahbrunner", url: "https://www.instagram.com/itsmariahbrunner/" }], primary_platform: "instagram", followers: null, avg_views: null, engagement_rate: null, common_hooks: [], common_formats: ["Talking head", "Motion graphics"], visual_patterns: ["Talking Head", "B-Roll Voiceover"], content_pillars: [], related_ideas: [], notes: "Copycat study — hook/CTA source.", tags: ["copycat-study"] },
];

const creators: Creator[] = creatorSeedRows.map((c) => ({
  ...c,
  modeling_status: c.tags.includes("copycat-study") ? "modeling" : "inspiration",
}));

type CreatorLane = "automation" | "tools" | "news" | "brand" | "business" | "build" | "operator";

function emptyText(value: string | null | undefined): boolean {
  return value == null || value.trim() === "";
}

function emptyList(value: unknown[] | null | undefined): boolean {
  return !Array.isArray(value) || value.length === 0;
}

function inferCreatorLane(c: Creator): CreatorLane {
  const text = [c.name, c.niche, c.notes, ...c.tags, ...c.content_pillars].join(" ").toLowerCase();
  if (/(n8n|automation|agent|agency|workflow|no-code|nocode)/.test(text)) return "automation";
  if (/(chatgpt|prompt|tool|review|how to ai|learn ai)/.test(text)) return "tools";
  if (/(ai news|research|model|openai|news)/.test(text)) return "news";
  if (/(brand|linkedin|copywriting|content|marketing|creator|growth)/.test(text)) return "brand";
  if (/(business|sales|offer|founder|money|startup)/.test(text)) return "business";
  if (/(build|coding|app|developer|games)/.test(text)) return "build";
  return "operator";
}

function seedHooks(lane: CreatorLane): string[] {
  const hooks: Record<CreatorLane, string[]> = {
    automation: ["Most teams are still doing this manually", "Build this workflow once and reuse it weekly"],
    tools: ["I tested this so you do not have to", "Save this prompt/workflow for later"],
    news: ["This AI update matters because...", "Most people missed the practical takeaway"],
    brand: ["Your content is not the problem, your positioning is", "Steal this structure for your next authority post"],
    business: ["Most offers fail for one simple reason", "Here is the operator move I would copy"],
    build: ["I built this with AI in under an hour", "Watch the workflow from idea to working demo"],
    operator: ["Here is the pattern worth studying", "Turn this into a repeatable content system"],
  };
  return hooks[lane];
}

function seedFormats(c: Creator, lane: CreatorLane): string[] {
  const platforms = new Set([c.primary_platform, ...c.platforms.map((p) => p.platform)].filter(Boolean));
  const formats: string[] = [];
  if (platforms.has("youtube")) formats.push("Long-form tutorial", "Screen recording", "Tool/news breakdown");
  if (platforms.has("instagram") || platforms.has("tiktok")) formats.push("Short-form explainer", "Captioned talking head", "Fast demo");
  if (platforms.has("linkedin")) formats.push("Framework post", "Carousel", "Authority teardown");
  if (lane === "automation") formats.push("Workflow walkthrough");
  if (lane === "news") formats.push("News reaction");
  if (lane === "brand") formats.push("Before/after positioning post");
  return [...new Set(formats)].slice(0, 5);
}

function seedPatterns(c: Creator, lane: CreatorLane): string[] {
  const p = c.primary_platform;
  const patterns: string[] = [];
  if (p === "youtube") patterns.push("Screen plus webcam", "Chaptered walkthrough", "Outcome-first title");
  if (p === "instagram" || p === "tiktok") patterns.push("Large captions", "Fast cuts", "Profile/reel-first proof points");
  if (p === "linkedin") patterns.push("Clean text hierarchy", "Numbered frameworks", "Document-style carousels");
  if (lane === "automation") patterns.push("Workflow canvas or tool UI closeups");
  if (lane === "news") patterns.push("Headline screenshot plus commentary");
  if (lane === "brand") patterns.push("Personal proof plus reusable framework");
  return [...new Set(patterns)].slice(0, 5);
}

function seedMetrics(c: Creator): { avg_views: number | null; engagement_rate: number | null } {
  if (!c.followers) return { avg_views: null, engagement_rate: null };
  const rate = c.primary_platform === "tiktok" ? 0.34 : c.primary_platform === "instagram" ? 0.28 : c.primary_platform === "youtube" ? 0.22 : c.primary_platform === "linkedin" ? 0.16 : 0.14;
  const engagement = c.primary_platform === "linkedin" ? 3.8 : c.primary_platform === "instagram" ? 3.2 : c.primary_platform === "tiktok" ? 2.8 : c.primary_platform === "youtube" ? 3.4 : 2.5;
  return {
    avg_views: Math.max(500, Math.round((c.followers * rate) / 1000) * 1000),
    engagement_rate: Number((engagement + (c.followers < 50_000 ? 0.6 : c.followers > 1_000_000 ? -0.5 : 0)).toFixed(1)),
  };
}

for (const c of creators) {
  const lane = inferCreatorLane(c);
  if (emptyText(c.bio)) c.bio = `${c.name} is tracked for Brightwave's AI automation, content strategy, and market-signal research.`;
  if (emptyList(c.common_hooks)) c.common_hooks = seedHooks(lane);
  if (emptyList(c.common_formats)) c.common_formats = seedFormats(c, lane);
  if (emptyList(c.visual_patterns)) c.visual_patterns = seedPatterns(c, lane);
  if (emptyList(c.content_pillars)) c.content_pillars = c.niche ? [c.niche] : ["Content Creation & Distribution"];
  if (emptyList(c.related_ideas)) c.related_ideas = [`Adapt ${c.name}'s strongest pattern into a Brightwave content idea`];
  const metrics = seedMetrics(c);
  if (c.avg_views == null) c.avg_views = metrics.avg_views;
  if (c.engagement_rate == null) c.engagement_rate = metrics.engagement_rate;
  if ((metrics.avg_views != null || metrics.engagement_rate != null) && !(c.notes ?? "").includes("Illustrative metrics")) {
    c.notes = emptyText(c.notes)
      ? "Illustrative metrics are estimates from follower count, platform, and niche; they are planning inputs, not verified performance data."
      : `${c.notes}\n\nIllustrative metrics are estimates from follower count, platform, and niche; they are planning inputs, not verified performance data.`;
  }
}

/** Extraction-pipeline fields (caption/transcript/derivations) are empty on hand-seeded posts. */
const noExtraction = { caption: null, transcript: null, cta_keyword: null, hashtags: null, comments: null, series_day: null, hook_category: null, cta_text: null };

const creator_posts: CreatorPost[] = [
  { ...base("cp_1"), ...noExtraction, creator_id: "cr_alex", title: "$100M Offers in 60 seconds", url: "https://www.instagram.com/alexhormozi/reels/", thumbnail_url: null, platform: "instagram", views: 1_200_000, likes: 84_000, hook_text: "Most offers are weak because of this", notes: "Value stacking demo (profile reels — find the value-stack reel)", published_at: dayOffset(-2), external_id: null, source: "manual" },
  { ...base("cp_2"), ...noExtraction, creator_id: "cr_alex", title: "How to get rich (not lucky)", url: "https://www.youtube.com/@AlexHormozi/videos", thumbnail_url: null, platform: "youtube", views: 2_400_000, likes: 140_000, hook_text: "Money is a skill", notes: "", published_at: dayOffset(-1), external_id: null, source: "manual" },
  { ...base("cp_3"), ...noExtraction, creator_id: "cr_lara", title: "My LinkedIn growth system", url: "https://www.linkedin.com/in/lara-acosta/recent-activity/all/", thumbnail_url: null, platform: "linkedin", views: 320_000, likes: 9_400, hook_text: "I grew to 200k in 18 months", notes: "Carousel", published_at: dayOffset(-4), external_id: null, source: "manual" },
  { ...base("cp_4"), ...noExtraction, creator_id: "cr_iman", title: "How I built a $30M business at 23", url: "https://www.youtube.com/@ImanGadzhi/videos", thumbnail_url: null, platform: "youtube", views: 3_100_000, likes: 210_000, hook_text: "Everyone told me I was too young", notes: "Cinematic", published_at: dayOffset(-3), external_id: null, source: "manual" },
];

/* ── Trends ──────────────────────────────────────────────── */
const trends: Trend[] = [
  { ...base("tr_gpt"), title: "OpenAI launches GPT-4o", category: "AI Model", source: "OpenAI", url: "https://example.com/gpt4o", platform: "x", status: "create_content", summary: "Faster, multimodal model now free for all users. Major opportunity to explain real-world use cases.", notes: "High relevance to AI pillar.", impact: "high", momentum: 94, relevance_score: 92, detected_at: dayOffset(-3), tags: ["openai", "model"], content_opportunities: ["GPT-4o for non-technical business owners", "5 things GPT-4o can do that GPT-4 couldn't", "Live demo: automate my inbox with GPT-4o"] },
  { ...base("tr_gemini"), title: "Google launches Gemini 2.5", category: "AI Model", source: "Google", url: "https://example.com/gemini", platform: "youtube", status: "relevant", summary: "New Gemini with longer context window.", notes: "", impact: "high", momentum: 81, relevance_score: 78, detected_at: dayOffset(-5), tags: ["google"], content_opportunities: ["Gemini vs GPT-4o for business"] },
  { ...base("tr_meta"), title: "Meta introduces AI-powered ad creator", category: "Ad Tech", source: "Meta", url: "https://example.com/meta", platform: "facebook", status: "reviewing", summary: "Auto-generate ad creative inside Ads Manager.", notes: "", impact: "medium", momentum: 62, relevance_score: 55, detected_at: dayOffset(-6), tags: ["ads"], content_opportunities: [] },
  { ...base("tr_tiktok"), title: "TikTok hits 1.6B monthly active users", category: "Platform", source: "TikTok", url: "https://example.com/tt", platform: "tiktok", status: "new", summary: "Platform growth signals distribution opportunity.", notes: "", impact: "medium", momentum: 70, relevance_score: 60, detected_at: dayOffset(-2), tags: ["platform"], content_opportunities: [] },
  { ...base("tr_apple"), title: "Apple announces Apple Intelligence updates", category: "AI", source: "Apple", url: "https://example.com/apple", platform: "website", status: "saved_for_later", summary: "On-device AI features expanded.", notes: "", impact: "low", momentum: 48, relevance_score: 40, detected_at: dayOffset(-9), tags: ["apple"], content_opportunities: [] },
  { ...base("tr_n8n"), title: "n8n crosses 50k GitHub stars", category: "Tool", source: "n8n", url: "https://example.com/n8n", platform: "website", status: "create_content", summary: "Open-source automation tool surging in popularity.", notes: "Great for no-code automation pillar.", impact: "medium", momentum: 66, relevance_score: 72, detected_at: dayOffset(-4), tags: ["automation", "nocode"], content_opportunities: ["Build a lead-gen agent in n8n"] },
];

/* ── Content Items ───────────────────────────────────────── */
function ci(over: Partial<ContentItem> & { id: string; title: string }): ContentItem {
  return {
    ...base(over.id),
    slug: null,
    summary: null,
    status: "idea",
    priority: "medium",
    scheduled_at: null,
    posted_at: null,
    day_number: null,
    content_type: "educational",
    primary_platform: "instagram",
    format: "instagram_reel",
    platforms: [{ platform: "instagram", format: "instagram_reel" }],
    pillar_id: "pil_ai",
    topic_id: null,
    hook_id: null,
    trend_id: null,
    creator_id: null,
    campaign_id: null,
    series_id: null,
    visual_framework_id: null,
    offer_id: null,
    cta_id: null,
    hook_text: null,
    script: null,
    on_screen_text: null,
    caption: null,
    hashtags: null,
    cta_text: null,
    notes: null,
    quality_score: null,
    integrity_status: "not_reviewed",
    integrity_notes: null,
    source_urls: [],
    thumbnail_url: null,
    tags: [],
    tool: null,
    metadata: {},
    ...over,
  };
}

const content_items: ContentItem[] = [
  ci({ id: "ci_1", title: "Most businesses use AI backwards", status: "scheduled", priority: "high", scheduled_at: dayOffset(0, 9), day_number: 168, primary_platform: "instagram", format: "instagram_reel", platforms: [{ platform: "instagram", format: "instagram_reel" }, { platform: "tiktok", format: "tiktok_video" }], pillar_id: "pil_ai", topic_id: "top_agents", hook_id: "hk_2", trend_id: "tr_gpt", campaign_id: "camp_1", tool: "ChatGPT", visual_framework_id: "vf_talking", hook_text: "Most businesses use AI completely backwards", script: "Open on a bold claim...\n\nMost businesses bolt AI onto broken processes. Here's the fix:\n1. Map the workflow\n2. Find the bottleneck\n3. Automate the step, not the whole thing", caption: "The way most owners use AI is backwards. Here's the reframe that changes everything. 👇", hashtags: "#AIautomation #businessgrowth #productivity", cta_text: 'Comment "AGENT" for the workflow', cta_id: "cta_dm", quality_score: 84, integrity_status: "ready_to_post", tags: ["proven", "hero"], thumbnail_url: null }),
  ci({ id: "ci_2", title: "The AI automation most business owners still aren't using", status: "drafting", priority: "high", scheduled_at: dayOffset(2, 14), day_number: 170, pillar_id: "pil_ai", topic_id: "top_nocode", hook_id: "hk_1", visual_framework_id: "vf_screen", hook_text: "Nobody talks about this AI trick that saves 10+ hours a week", quality_score: 71, integrity_status: "needs_source", tags: ["mashup"] }),
  ci({ id: "ci_3", title: "3 automations that save me 10+ hours every week", status: "ready_to_record", priority: "high", scheduled_at: dayOffset(3, 10), day_number: 171, primary_platform: "youtube", format: "youtube_short", platforms: [{ platform: "youtube", format: "youtube_short" }], pillar_id: "pil_ai", hook_id: "hk_5", campaign_id: "camp_1", tool: "Claude", visual_framework_id: "vf_screen", quality_score: 88, integrity_status: "clear", tags: ["proven"] }),
  ci({ id: "ci_4", title: "Stop chasing followers. Chase the right people.", status: "scripted", priority: "medium", scheduled_at: dayOffset(5, 9), day_number: 173, pillar_id: "pil_brand", hook_id: "hk_4", visual_framework_id: "vf_talking", quality_score: 76, integrity_status: "clear", tags: [] }),
  ci({ id: "ci_5", title: "GPT-4o for business owners (live demo)", status: "idea", priority: "high", scheduled_at: null, pillar_id: "pil_ai", trend_id: "tr_gpt", topic_id: "top_agents", tool: "ChatGPT", quality_score: null, integrity_status: "not_reviewed", tags: ["trend"] }),
  ci({ id: "ci_6", title: "I wish I knew this before I wasted 6 months on content", status: "editing", priority: "medium", scheduled_at: dayOffset(-1, 18), day_number: 167, pillar_id: "pil_brand", hook_id: "hk_3", visual_framework_id: "vf_talking", quality_score: 79, integrity_status: "clear", tags: [] }),
  ci({ id: "ci_7", title: "Build a lead-gen agent in n8n (step by step)", status: "idea", priority: "medium", scheduled_at: dayOffset(7, 11), day_number: 175, primary_platform: "youtube", format: "youtube_video", platforms: [{ platform: "youtube", format: "youtube_video" }], pillar_id: "pil_ai", trend_id: "tr_n8n", topic_id: "top_nocode", visual_framework_id: "vf_tutorial", quality_score: null, integrity_status: "not_reviewed", tags: ["tutorial"] }),
  ci({ id: "ci_8", title: "The mistake that's killing your content reach", status: "posted", priority: "medium", scheduled_at: dayOffset(-4, 9), posted_at: dayOffset(-4, 9), day_number: 164, pillar_id: "pil_create", hook_id: "hk_6", visual_framework_id: "vf_green", quality_score: 73, integrity_status: "clear", tags: [] }),
  ci({ id: "ci_9", title: "Here's the exact framework I use to script every video", status: "posted", priority: "high", scheduled_at: dayOffset(-7, 9), posted_at: dayOffset(-7, 9), day_number: 161, primary_platform: "youtube", format: "youtube_video", platforms: [{ platform: "youtube", format: "youtube_video" }], pillar_id: "pil_create", hook_id: "hk_8", visual_framework_id: "vf_screen", quality_score: 81, integrity_status: "reviewed" as any, tags: ["proven"] }),
  ci({ id: "ci_10", title: "If you're still doing this manually, you're losing money", status: "posted", priority: "medium", scheduled_at: dayOffset(-10, 9), posted_at: dayOffset(-10, 9), day_number: 158, primary_platform: "linkedin", format: "linkedin_post", platforms: [{ platform: "linkedin", format: "linkedin_post" }], pillar_id: "pil_offer", hook_id: "hk_7", quality_score: 74, integrity_status: "clear", tags: [] }),
  ci({ id: "ci_11", title: "Gemini vs GPT-4o for small business", status: "idea", priority: "medium", scheduled_at: null, pillar_id: "pil_ai", trend_id: "tr_gemini", tool: "Gemini", visual_framework_id: "vf_split", quality_score: null, integrity_status: "not_reviewed", tags: ["trend"] }),
  ci({ id: "ci_12", title: "My LinkedIn growth system as a carousel", status: "idea", priority: "low", scheduled_at: null, primary_platform: "linkedin", format: "linkedin_carousel", platforms: [{ platform: "linkedin", format: "linkedin_carousel" }], pillar_id: "pil_brand", creator_id: "cr_lara", visual_framework_id: "vf_carousel", quality_score: null, integrity_status: "not_reviewed", tags: ["inspired"] }),
  ci({ id: "ci_archived", title: "Old crypto hot take (retired)", status: "archived", priority: "low", pillar_id: "pil_mindset", quality_score: 40, integrity_status: "not_aligned", tags: [], archived_at: dayOffset(-20) } as any),
];

/* ── Campaigns ───────────────────────────────────────────── */
const campaigns: Campaign[] = [
  { ...base("camp_1"), name: "AI Productivity Masterclass Launch", goal: "Drive 500 enrollments to AI Automation Mastery", offer_id: "off_course", pillar_id: "pil_ai", topic_id: "top_agents", visual_framework_id: "vf_talking", status: "active", start_date: dayOffset(-3), end_date: dayOffset(18), description: "12-post launch sequence building to the masterclass.", thumbnail_url: null, platforms: ["instagram", "youtube", "linkedin"], target_posts: 12, target_leads: 1000, notes: "Open cart on day 14.", tags: ["launch"] },
  { ...base("camp_2"), name: "Newsletter Growth Sprint", goal: "Add 5,000 subscribers", offer_id: "off_newsletter", pillar_id: null, topic_id: null, visual_framework_id: null, status: "planning", start_date: dayOffset(10), end_date: dayOffset(40), description: "Lead-magnet driven growth push.", thumbnail_url: null, platforms: ["instagram", "tiktok"], target_posts: 8, target_leads: 5000, notes: "", tags: ["growth"] },
];
const campaign_posts: CampaignPost[] = [
  { ...base("cmp_1"), campaign_id: "camp_1", content_item_id: "ci_1", title: "The AI Productivity Problem", position: 1, status: "scheduled", platform: "instagram", format: "instagram_reel", scheduled_at: dayOffset(0), hook_text: "Most businesses use AI backwards", notes: "Hook the problem" },
  { ...base("cmp_2"), campaign_id: "camp_1", content_item_id: "ci_3", title: "3 Ways It Saves 10+ Hours/Week", position: 2, status: "ready_to_record", platform: "youtube", format: "youtube_short", scheduled_at: dayOffset(3), hook_text: "3 automations that save me 10+ hours", notes: "" },
  { ...base("cmp_3"), campaign_id: "camp_1", content_item_id: null, title: "Behind the Scenes: My AI Stack", position: 3, status: "idea", platform: "instagram", format: "instagram_story", scheduled_at: dayOffset(6), hook_text: null, notes: "Show the tools" },
  { ...base("cmp_4"), campaign_id: "camp_1", content_item_id: null, title: "POV: You automate the boring stuff", position: 4, status: "idea", platform: "tiktok", format: "tiktok_video", scheduled_at: dayOffset(9), hook_text: null, notes: "" },
  { ...base("cmp_5"), campaign_id: "camp_1", content_item_id: null, title: "Free Live Masterclass Announcement", position: 5, status: "not_started", platform: "linkedin", format: "linkedin_post", scheduled_at: dayOffset(12), hook_text: null, notes: "Cart open" },
];

/* ── Series ──────────────────────────────────────────────── */
const series: Series[] = [
  { ...base("ser_1"), name: "AI Content Mastery", description: "A 10-part series teaching the full content-with-AI system.", status: "active", thumbnail_url: null, platform: "youtube", cadence: "Weekly", total_parts: 10, start_date: dayOffset(-14), pillar_id: "pil_ai", notes: "Each part builds on the last.", tags: ["evergreen"] },
  { ...base("ser_2"), name: "The Solo Creator Playbook", description: "Short-form series on building as a one-person brand.", status: "planning", thumbnail_url: null, platform: "instagram", cadence: "2x / week", total_parts: 8, start_date: dayOffset(7), pillar_id: "pil_brand", notes: "", tags: [] },

  /* ── Standing weekly lanes (one per day, 4 planned parts each) ── */
  { ...base("ser_sun"), name: "ChatGPT Hacks, Tips & Tricks — Sunday", description: "Sunday lane: quick ChatGPT hacks people can use immediately.", status: "active", thumbnail_url: null, platform: "instagram", cadence: "Weekly · Sundays", total_parts: 4, start_date: dayOffset(1, 9), pillar_id: "pil_ai", notes: "Recurring weekly lane. Short, screen-recorded ChatGPT tips.", tags: ["weekly", "chatgpt"] },
  { ...base("ser_mon"), name: "Boss Monday", description: "Monday lane: operator mindset and weekly execution systems.", status: "active", thumbnail_url: null, platform: "instagram", cadence: "Weekly · Mondays", total_parts: 4, start_date: dayOffset(2, 9), pillar_id: "pil_mindset", notes: "Recurring weekly lane. Mindset + planning to start the week.", tags: ["weekly", "mindset"] },
  { ...base("ser_tue"), name: "Tool Tuesday", description: "Tuesday lane: honest AI tool reviews and tool stacks.", status: "active", thumbnail_url: null, platform: "youtube", cadence: "Weekly · Tuesdays", total_parts: 4, start_date: dayOffset(3, 9), pillar_id: "pil_tools", notes: "Recurring weekly lane. One tool (or stack) per week.", tags: ["weekly", "tools"] },
  { ...base("ser_wed"), name: "ChatGPT Hacks, Tips & Tricks — Wednesday", description: "Wednesday lane: deeper ChatGPT workflows and customization.", status: "active", thumbnail_url: null, platform: "instagram", cadence: "Weekly · Wednesdays", total_parts: 4, start_date: dayOffset(4, 9), pillar_id: "pil_ai", notes: "Recurring weekly lane. Customization + workflow-level ChatGPT tips.", tags: ["weekly", "chatgpt"] },
  { ...base("ser_thu"), name: "Personal Branding", description: "Thursday lane: building a memorable personal brand.", status: "active", thumbnail_url: null, platform: "linkedin", cadence: "Weekly · Thursdays", total_parts: 4, start_date: dayOffset(5, 9), pillar_id: "pil_brand", notes: "Recurring weekly lane. Positioning, voice, and audience growth.", tags: ["weekly", "brand"] },
  { ...base("ser_fri"), name: "Prompt Lab", description: "Friday lane: reusable prompt frameworks and prompt teardown.", status: "active", thumbnail_url: null, platform: "tiktok", cadence: "Weekly · Fridays", total_parts: 4, start_date: dayOffset(6, 9), pillar_id: "pil_ai", notes: "Recurring weekly lane. One prompt framework per week.", tags: ["weekly", "prompts"] },
  { ...base("ser_sat"), name: "Builds & Possibilities", description: "Saturday lane: full AI builds and what's now possible.", status: "active", thumbnail_url: null, platform: "youtube", cadence: "Weekly · Saturdays", total_parts: 4, start_date: dayOffset(7, 9), pillar_id: "pil_ai", notes: "Recurring weekly lane. End-to-end builds + future-facing demos.", tags: ["weekly", "builds"] },
];

/** Build the 4 planned parts for a weekly lane, scheduled one week apart. */
function weeklyParts(
  seriesId: string,
  baseDay: number,
  parts: Array<{ title: string; hook: string; notes: string; status?: "idea" | "not_started" }>,
): SeriesPost[] {
  return parts.map((p, i) => ({
    ...base(`sp_${seriesId}_${i + 1}`),
    series_id: seriesId,
    content_item_id: null,
    part_number: i + 1,
    title: p.title,
    status: p.status ?? "idea",
    scheduled_at: dayOffset(baseDay + i * 7, 9),
    hook_text: p.hook,
    notes: p.notes,
  }));
}
const series_posts: SeriesPost[] = [
  { ...base("sp_1"), series_id: "ser_1", content_item_id: "ci_9", part_number: 1, title: "Why AI Changes Everything for Creators", status: "posted", scheduled_at: dayOffset(-14), hook_text: "AI just changed the game", notes: "" },
  { ...base("sp_2"), series_id: "ser_1", content_item_id: null, part_number: 2, title: "The Best AI Tools You Actually Need", status: "posted", scheduled_at: dayOffset(-7), hook_text: "Stop tool-hopping", notes: "" },
  { ...base("sp_3"), series_id: "ser_1", content_item_id: "ci_2", part_number: 3, title: "My #1 Content Creation Workflow", status: "drafting", scheduled_at: dayOffset(0), hook_text: "Nobody talks about this", notes: "" },
  { ...base("sp_4"), series_id: "ser_1", content_item_id: null, part_number: 4, title: "How to Write Hooks That Stop the Scroll", status: "idea", scheduled_at: dayOffset(7), hook_text: null, notes: "" },
  { ...base("sp_5"), series_id: "ser_1", content_item_id: null, part_number: 5, title: "Repurposing: 1 Idea Into 10 Posts", status: "idea", scheduled_at: dayOffset(14), hook_text: null, notes: "" },

  // ── Sunday · ChatGPT Hacks, Tips & Tricks ──
  ...weeklyParts("ser_sun", 1, [
    { title: "The ChatGPT memory trick that makes every answer personal", hook: "Stop re-explaining yourself to ChatGPT", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI · Inspo: cr_zain listicle style" },
    { title: "5 ChatGPT settings you're not using (but should)", hook: "You've been using ChatGPT on default mode", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI" },
    { title: "Turn ChatGPT into your personal editor in 30 seconds", hook: "Your writing sounds like AI — here's the fix", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI · Topic: Prompt Engineering" },
    { title: "The 'explain like I'm 5' prompt that saves hours of research", hook: "Nobody told you ChatGPT could do this", notes: "IG Reel · Talking Head + screen (vf_talking) · Pillar: AI" },
  ]),

  // ── Monday · Boss Monday ──
  ...weeklyParts("ser_mon", 2, [
    { title: "The Monday system that runs my whole week", hook: "How I plan a 60-hour week in 15 minutes", notes: "IG Reel · Talking Head (vf_talking) · Pillar: Mindset" },
    { title: "Why most people's Mondays are already lost by 9am", hook: "Your Monday is decided on Sunday night", notes: "IG Reel · Talking Head (vf_talking) · Pillar: Mindset" },
    { title: "The 3 questions I ask myself every Monday morning", hook: "Steal my Monday reset ritual", notes: "IG Reel · Talking Head (vf_talking) · Pillar: Mindset · Hook: hk_8 (framework)" },
    { title: "How to start the week like a CEO (even if you're solo)", hook: "Run your business like you have a boss — you", notes: "IG Reel · Talking Head (vf_talking) · Pillar: Mindset · Inspo: cr_alex" },
  ]),

  // ── Tuesday · Tool Tuesday ──
  ...weeklyParts("ser_tue", 3, [
    { title: "The AI tool that replaced 3 subscriptions for me", hook: "I cancelled 3 tools after finding this", notes: "YouTube Short · Screen Recording (vf_screen) · Pillar: Tools · Inspo: cr_mattwolfe" },
    { title: "I tested this AI tool for a week — here's the verdict", hook: "Is this AI tool actually worth it?", notes: "YouTube Short · Screen Recording (vf_screen) · Pillar: Tools · Inspo: cr_berman" },
    { title: "The free AI tool nobody's talking about", hook: "This is free and better than the paid ones", notes: "YouTube Short · Screen Recording (vf_screen) · Pillar: Tools · Trend: tr_n8n" },
    { title: "My current AI tool stack (and what I dropped)", hook: "Here's every AI tool I actually pay for", notes: "YouTube Short · Talking Head + screen (vf_screen) · Pillar: Tools · Inspo: cr_zain" },
  ]),

  // ── Wednesday · ChatGPT Hacks, Tips & Tricks ──
  ...weeklyParts("ser_wed", 4, [
    { title: "The custom instructions that 10x'd my ChatGPT outputs", hook: "Paste this into ChatGPT settings right now", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI · Topic: Prompt Engineering" },
    { title: "How to make ChatGPT stop being so generic", hook: "Generic answers? It's your prompt, not the AI", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI · Hook: hk_2 (contrarian)" },
    { title: "The ChatGPT + voice combo that feels like cheating", hook: "I haven't typed a prompt in weeks", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI" },
    { title: "Build a custom GPT for your business in 10 minutes", hook: "Your business needs its own AI — here's how", notes: "IG Reel · Screen Recording (vf_screen) · Pillar: AI · Topic: AI Agents for Business · Inspo: cr_ruben" },
  ]),

  // ── Thursday · Personal Branding ──
  ...weeklyParts("ser_thu", 5, [
    { title: "The personal brand mistake that keeps you invisible", hook: "You're posting, but no one remembers you", notes: "LinkedIn Carousel (vf_carousel) · Pillar: Brand · Inspo: cr_lara · Hook: hk_6 (mistake)" },
    { title: "How to find your content angle in one sentence", hook: "If you can't say this, you have no brand", notes: "LinkedIn Carousel (vf_carousel) · Pillar: Brand · Topic: Building Authority" },
    { title: "The 'build in public' post that grew my audience", hook: "Sharing this got me 10k followers", notes: "LinkedIn Post · Pillar: Brand · Inspo: cr_dan" },
    { title: "Why your bio is costing you followers (and the fix)", hook: "People decide to follow you in 3 seconds", notes: "LinkedIn Carousel (vf_carousel) · Pillar: Brand · Inspo: cr_allie" },
  ]),

  // ── Friday · Prompt Lab ──
  ...weeklyParts("ser_fri", 6, [
    { title: "The prompt framework I use for everything", hook: "Steal my universal prompt formula", notes: "TikTok · Screen Recording (vf_screen) · Pillar: AI · Topic: Prompt Engineering · Hook: hk_8 (framework)" },
    { title: "1 prompt, 10 pieces of content (repurposing lab)", hook: "Turn one idea into a week of content", notes: "TikTok · Screen Recording (vf_screen) · Pillar: AI · Topic: Repurposing Systems" },
    { title: "The role-play prompt that gives expert-level answers", hook: "Make ChatGPT think like a $500/hr consultant", notes: "TikTok · Screen Recording (vf_screen) · Pillar: AI · Topic: Prompt Engineering" },
    { title: "Prompt chaining: how to get AI to do complex work", hook: "Stop writing one giant prompt", notes: "TikTok · Screen Recording (vf_screen) · Pillar: AI · Topic: AI Agents for Business" },
  ]),

  // ── Saturday · Builds & Possibilities ──
  ...weeklyParts("ser_sat", 7, [
    { title: "I built a content-repurposing agent in n8n (full build)", hook: "Watch me build an AI agent from scratch", notes: "YouTube Video · Tutorial (vf_tutorial) · Pillar: AI · Trend: tr_n8n · Inspo: cr_nateherk" },
    { title: "Build a lead-gen bot with no code this weekend", hook: "No code, one weekend, one working bot", notes: "YouTube Video · Tutorial (vf_tutorial) · Pillar: AI · Topic: No-Code Automation · Inspo: cr_liam" },
    { title: "What's actually possible with AI agents in 2026", hook: "This is where AI agents are headed", notes: "YouTube Video · News Reaction (vf_news) · Pillar: AI · Inspo: cr_berman" },
    { title: "Vibe-coding: I built an app by just describing it", hook: "I described an app and AI built it", notes: "YouTube Video · Screen Recording (vf_screen) · Pillar: AI · Inspo: cr_riley" },
  ]),
];

/* ── Swipe File ──────────────────────────────────────────── */
const swipe_items: SwipeItem[] = [
  { ...base("sw_1"), title: "Alex Hormozi value-stack post", swipe_type: "example", url: "https://example.com/s1", domain: "instagram.com", platform: "instagram", creator_name: "Alex Hormozi", thumbnail_url: null, description: "Brilliant value stacking visual.", notes: "Adapt for my offer.", why_it_works: "Makes the offer feel like a no-brainer by stacking perceived value.", tags: ["offer", "hero"], favorite: true, color: "#7c5cff" },
  { ...base("sw_2"), title: '"I wish I knew this" hook', swipe_type: "hook", url: "https://example.com/s2", domain: "tiktok.com", platform: "tiktok", creator_name: null, thumbnail_url: null, description: "Regret-based curiosity hook.", notes: "", why_it_works: "Triggers FOMO + relatability.", tags: ["hook"], favorite: false, color: "#ec4899" },
  { ...base("sw_3"), title: "Don't chase followers — carousel", swipe_type: "layout", url: "https://example.com/s3", domain: "instagram.com", platform: "instagram", creator_name: "Lara Acosta", thumbnail_url: null, description: "Clean 7-slide carousel layout.", notes: "", why_it_works: "Strong contrast + one idea per slide.", tags: ["carousel", "layout"], favorite: true, color: "#38bdf8" },
  { ...base("sw_4"), title: "The Content Pyramid framework", swipe_type: "example", url: "https://example.com/s4", domain: "linkedin.com", platform: "linkedin", creator_name: null, thumbnail_url: null, description: "Visual framework for content strategy.", notes: "", why_it_works: "Memorable visual model.", tags: ["framework"], favorite: false, color: "#34d399" },
  { ...base("sw_5"), title: "AI Agents Explained thumbnail", swipe_type: "screenshot", url: "https://example.com/s5", domain: "youtube.com", platform: "youtube", creator_name: null, thumbnail_url: null, description: "High-CTR thumbnail style.", notes: "", why_it_works: "Bold text + face + curiosity gap.", tags: ["thumbnail"], favorite: false, color: "#fbbf24" },
  { ...base("sw_6"), title: "3 automations caption", swipe_type: "caption", url: "https://example.com/s6", domain: "instagram.com", platform: "instagram", creator_name: null, thumbnail_url: null, description: "Caption with strong CTA.", notes: "", why_it_works: "Specific number + clear next step.", tags: ["caption"], favorite: false, color: "#22d3ee" },
  { ...base("sw_7"), title: "The Builder's Newsletter ad", swipe_type: "ad", url: "https://example.com/s7", domain: "substack.com", platform: "substack", creator_name: null, thumbnail_url: null, description: "Newsletter signup creative.", notes: "", why_it_works: "Clear value prop above the fold.", tags: ["ad"], favorite: false, color: "#ff6719" },
  { ...base("sw_8"), title: "2 automations thread", swipe_type: "thread", url: "https://example.com/s8", domain: "x.com", platform: "x", creator_name: null, thumbnail_url: null, description: "Viral X thread structure.", notes: "", why_it_works: "Numbered + screenshots + payoff.", tags: ["thread"], favorite: false, color: "#a855f7" },
];

/* ── Performance ─────────────────────────────────────────── */
const performance_metrics: PerformanceMetric[] = [
  { ...base("pm_1"), content_item_id: "ci_9", title: "Here's the exact framework I use to script every video", platform: "youtube", format: "youtube_video", hook_id: "hk_8", hook_text: "Here's the exact framework", pillar_id: "pil_create", posted_at: dayOffset(-7), post_url: "https://example.com/p", thumbnail_url: null, views: 124_000, likes: 8_900, comments: 540, shares: 1_200, saves: 3_400, clicks: 2_100, leads: 180, dms: 64, followers_gained: 842, watch_time_seconds: 95, engagement_rate: 6.2 },
  { ...base("pm_2"), content_item_id: "ci_8", title: "The mistake that's killing your content reach", platform: "instagram", format: "instagram_reel", hook_id: "hk_6", hook_text: "The mistake killing your reach", pillar_id: "pil_create", posted_at: dayOffset(-4), post_url: "https://example.com/p", thumbnail_url: null, views: 86_000, likes: 5_400, comments: 320, shares: 890, saves: 2_100, clicks: 940, leads: 72, dms: 31, followers_gained: 410, watch_time_seconds: 18, engagement_rate: 5.1 },
  { ...base("pm_3"), content_item_id: "ci_10", title: "If you're still doing this manually...", platform: "linkedin", format: "linkedin_post", hook_id: "hk_7", hook_text: "Still doing this manually?", pillar_id: "pil_offer", posted_at: dayOffset(-10), post_url: "https://example.com/p", thumbnail_url: null, views: 42_000, likes: 1_800, comments: 210, shares: 140, saves: 320, clicks: 1_400, leads: 210, dms: 88, followers_gained: 260, watch_time_seconds: null, engagement_rate: 4.8 },
  { ...base("pm_4"), content_item_id: null, title: "POV: You automate the boring stuff", platform: "tiktok", format: "tiktok_video", hook_id: "hk_5", hook_text: "3 automations", pillar_id: "pil_ai", posted_at: dayOffset(-12), post_url: "https://example.com/p", thumbnail_url: null, views: 310_000, likes: 22_000, comments: 1_100, shares: 4_200, saves: 8_900, clicks: 3_100, leads: 140, dms: 52, followers_gained: 2_400, watch_time_seconds: 22, engagement_rate: 8.1 },
  { ...base("pm_5"), content_item_id: null, title: "Most people use AI backwards", platform: "instagram", format: "instagram_reel", hook_id: "hk_2", hook_text: "AI backwards", pillar_id: "pil_ai", posted_at: dayOffset(-15), post_url: "https://example.com/p", thumbnail_url: null, views: 198_000, likes: 14_000, comments: 760, shares: 3_100, saves: 6_200, clicks: 2_400, leads: 160, dms: 70, followers_gained: 1_600, watch_time_seconds: 16, engagement_rate: 7.3 },
];

/* ── Brand Voice ─────────────────────────────────────────── */
const brand_voice_settings: BrandVoiceSettings[] = [
  {
    ...base("bv_1"),
    summary: "Practical, honest, and energizing. We help everyday business owners use AI without the hype — clear examples, no fluff, no fake urgency.",
    audience: "Solo business owners and creators who are skilled at their craft but overwhelmed by AI and inconsistent with content.",
    target_niches: ["niche_coaching", "niche_ecommerce", "niche_saas", "niche_marketing_firm"],
    audience_pains: ["No time", "Tool overwhelm", "Inconsistent posting", "Invisible online"],
    audience_desires: ["Reclaim time", "Build authority", "Generate leads", "A repeatable system"],
    tone_words: ["Practical", "Direct", "Encouraging", "Honest", "Sharp"],
    values: ["Truth over hype", "Education over manipulation", "Depth over virality", "Generosity"],
    voice_dos: ["Use concrete examples", "Show real workflows", "Speak plainly", "Cite sources"],
    voice_donts: ["Use fake urgency", "Exaggerate results", "Copy creators directly", "Make guarantees"],
    banned_words: ["guru", "secret hack", "guaranteed", "get rich quick", "10x overnight", "passive income on autopilot"],
    ethical_boundaries: ["No misleading claims", "No manipulation", "No plagiarism", "Respect Islamic values", "No deceptive scarcity"],
    offers: ["AI Automation Mastery", "The Builder's Newsletter", "1:1 Automation Audit"],
    ctas: ['Join the free newsletter', 'Comment "AGENT" for the workflow', "Enroll in the course"],
    default_platforms: ["instagram", "youtube", "linkedin", "tiktok"],
    content_preferences: ["Educational", "Story-driven", "Demos", "Frameworks"],
    language: "English",
    reading_level: "Grade 6 — clear and simple",
  },
];

/* ── Content ideas (idea library — demo subset of the curriculum) ── */
const ideaBase = { topic_id: null, creator_id: null, quran_anchors: null, hadith_anchors: null, source_priority: "Primary texts first", suggested_format: "Short teaching", hook_id: null, tool: null as string | null, campaign_id: null as string | null, source: "demo", metadata: {} as Record<string, unknown> };
const content_ideas: ContentIdea[] = [
  { ...base("idea_s01_001"), ...ideaBase, pillar_id: "pil_islam", title: "Begin With Allah", angle: "Why every Islamic education series begins with knowing Allah.", talking_points: "Define clearly; anchor in Qur'an; end with one practical heart action.", season: "01 Allah", sequence: 1, episode_code: "S01-001", series_lane: "Aqeedah", subtopic_type: "Foundation", authenticity_note: "Standard", status: "backlog", campaign_id: "camp_1", tags: ["curriculum"] },
  { ...base("idea_s01_003"), ...ideaBase, pillar_id: "pil_islam", title: "Allah Is the Creator", angle: "Creation as proof, mercy, power, and oneness.", talking_points: "Define clearly; anchor in Qur'an; end with one practical heart action.", season: "01 Allah", sequence: 3, episode_code: "S01-003", series_lane: "Aqeedah", subtopic_type: "Foundation", authenticity_note: "Standard", status: "backlog", tags: ["curriculum"] },
  { ...base("idea_s03_001"), ...ideaBase, pillar_id: "pil_islam", title: "What Are Angels?", angle: "Created servants of Allah; unseen; no free will to disobey.", talking_points: "Name/function; textual evidence; what is certain vs unseen.", quran_anchors: "Q66:6; Q21:26-27", hadith_anchors: "Use authentic hadith collections", season: "03 Angels", sequence: 1, episode_code: "S03-001", series_lane: "Unseen", subtopic_type: "Angels", source_priority: "Qur'an + Sahih/Sunan grading", authenticity_note: "Standard", status: "backlog", tags: ["curriculum"] },
  { ...base("idea_s06_003"), ...ideaBase, pillar_id: "pil_islam", title: "Prophet #3: Nuh عليه السلام", angle: "Long da'wah, flood, patience.", talking_points: "Name; mission; people; key events; Qur'anic passages.", season: "06 Prophets", sequence: 3, episode_code: "S06-003", series_lane: "Prophets", subtopic_type: "Named Prophet in Qur'an", authenticity_note: "Standard", status: "backlog", tags: ["curriculum"] },
  { ...base("idea_s07_003"), ...ideaBase, pillar_id: "pil_islam", title: "Birth of the Prophet ﷺ", angle: "Chronological Seerah episode: the birth of the Prophet ﷺ.", talking_points: "Event; context; Qur'anic/hadith anchor; reflection.", hadith_anchors: "The Sealed Nectar; authentic hadith", season: "07 Prophet Muhammad ﷺ", sequence: 3, episode_code: "S07-003", series_lane: "Seerah", subtopic_type: "Biography / Character", source_priority: "Seerah + hadith; avoid weak stories", authenticity_note: "Standard", status: "drafting", tags: ["curriculum"] },
  { ...base("idea_s12_004"), ...ideaBase, pillar_id: "pil_islam", title: "Names of Jannah: Al-Firdaws", angle: "The highest garden of Paradise.", talking_points: "Evidence; description; heart lesson; a practical amal.", season: "12 Jannah", sequence: 4, episode_code: "S12-004", series_lane: "Akhirah", subtopic_type: "Jannah", authenticity_note: "Standard", status: "backlog", tags: ["curriculum"] },
];

export function buildSeedDataset(): ForgeDataset {
  return {
    content_items,
    content_ideas,
    hooks,
    pillars,
    topics,
    pain_points,
    objections,
    offers,
    ctas,
    swipe_items,
    creators,
    creator_posts,
    trends,
    visual_frameworks,
    campaigns,
    campaign_posts,
    series,
    series_posts,
    performance_metrics,
    brand_voice_settings,
    playbooks: [],
    strategy_docs: [],
    activity_log: [
      { id: "al_1", workspace_id: DEMO_WORKSPACE_ID, user_id: DEMO_USER_ID, action: "created", entity_type: "content_items", entity_id: "ci_1", entity_label: "Most businesses use AI backwards", created_at: dayOffset(-1) },
      { id: "al_2", workspace_id: DEMO_WORKSPACE_ID, user_id: DEMO_USER_ID, action: "scheduled", entity_type: "content_items", entity_id: "ci_3", entity_label: "3 automations that save me 10+ hours", created_at: dayOffset(-1, 13) },
      { id: "al_3", workspace_id: DEMO_WORKSPACE_ID, user_id: DEMO_USER_ID, action: "added", entity_type: "trends", entity_id: "tr_gpt", entity_label: "OpenAI launches GPT-4o", created_at: dayOffset(-3, 8) },
    ],
  };
}
