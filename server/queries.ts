import "server-only";
import { listRows, exportSnapshot } from "@/lib/data/repo";
import type { ForgeDataset } from "@/lib/types";

/**
 * Read/aggregation layer. Everything goes through repo.listRows so the same
 * logic serves both the Supabase and local-store backends.
 */

export type Lookups = {
  pillars: { id: string; label: string; color: string | null }[];
  topics: { id: string; label: string; pillar_id: string | null }[];
  hooks: { id: string; label: string }[];
  creators: { id: string; label: string; handle: string | null; modeling_status: "modeling" | "inspiration" }[];
  trends: { id: string; label: string }[];
  campaigns: { id: string; label: string }[];
  series: { id: string; label: string }[];
  frameworks: { id: string; label: string }[];
  offers: { id: string; label: string }[];
  ctas: { id: string; label: string }[];
  map: {
    pillar: Record<string, string>;
    topic: Record<string, string>;
    hook: Record<string, string>;
    creator: Record<string, string>;
    trend: Record<string, string>;
    campaign: Record<string, string>;
    series: Record<string, string>;
    framework: Record<string, string>;
    pillarColor: Record<string, string>;
  };
};

export async function getLookups(): Promise<Lookups> {
  const [pillarRows, topicRows, hookRows, creatorRows, trendRows, campaignRows, seriesRows, frameworkRows, offerRows, ctaRows] =
    await Promise.all([
      listRows("pillars"),
      listRows("topics"),
      listRows("hooks"),
      listRows("creators"),
      listRows("trends"),
      listRows("campaigns"),
      listRows("series"),
      listRows("visual_frameworks"),
      listRows("offers"),
      listRows("ctas"),
    ]);

  const pillars = pillarRows.map((p) => ({ id: p.id, label: p.name, color: p.color }));
  const topics = topicRows.map((t) => ({ id: t.id, label: t.name, pillar_id: t.pillar_id }));
  const hooks = hookRows.map((h) => ({ id: h.id, label: h.title }));
  const creators = creatorRows.map((c) => ({
    id: c.id,
    label: c.name,
    handle: c.handle,
    modeling_status: c.modeling_status ?? "inspiration",
  }));
  const trends = trendRows.map((t) => ({ id: t.id, label: t.title }));
  const campaigns = campaignRows.map((c) => ({ id: c.id, label: c.name }));
  const series = seriesRows.map((s) => ({ id: s.id, label: s.name }));
  const frameworks = frameworkRows.map((f) => ({ id: f.id, label: f.name }));
  const offers = offerRows.map((o) => ({ id: o.id, label: o.name }));
  const ctas = ctaRows.map((c) => ({ id: c.id, label: c.text }));

  const toMap = (arr: { id: string; label: string }[]) => Object.fromEntries(arr.map((x) => [x.id, x.label]));

  return {
    pillars, topics, hooks, creators, trends, campaigns, series, frameworks, offers, ctas,
    map: {
      pillar: toMap(pillars),
      topic: toMap(topics),
      hook: toMap(hooks),
      creator: toMap(creators),
      trend: toMap(trends),
      campaign: toMap(campaigns),
      series: toMap(series),
      framework: toMap(frameworks),
      pillarColor: Object.fromEntries(pillars.map((p) => [p.id, p.color ?? "#7c5cff"])),
    },
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export async function getDashboardData() {
  const [items, perf, trendRows, activity] = await Promise.all([
    listRows("content_items"),
    listRows("performance_metrics"),
    listRows("trends"),
    listRows("activity_log"),
  ]);
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay.getTime() + 86_400_000);
  const weekEnd = new Date(startOfDay.getTime() + 7 * 86_400_000);

  const scheduledToday = items.filter(
    (c) => c.scheduled_at && new Date(c.scheduled_at) >= startOfDay && new Date(c.scheduled_at) < endOfDay,
  );
  const thisWeek = items.filter(
    (c) => c.scheduled_at && new Date(c.scheduled_at) >= startOfDay && new Date(c.scheduled_at) < weekEnd,
  );
  const ideas = items.filter((c) => c.status === "idea");
  const inProgress = items.filter((c) =>
    ["drafting", "scripted", "ready_to_record", "recorded", "editing", "ready_to_schedule"].includes(c.status),
  );
  const scheduled = items.filter((c) => c.status === "scheduled");
  const posted = items.filter((c) => c.status === "posted" || c.status === "reviewed");

  const scores = items.map((c) => c.quality_score).filter((s): s is number => s != null);
  const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const totalViews = perf.reduce((a, p) => a + p.views, 0);
  const totalFollowers = perf.reduce((a, p) => a + p.followers_gained, 0);
  const avgEngagement = perf.length ? perf.reduce((a, p) => a + (p.engagement_rate ?? 0), 0) / perf.length : 0;
  const topPerformer = [...perf].sort((a, b) => b.views - a.views)[0] ?? null;

  const needsAttention = items
    .filter(
      (c) =>
        (c.integrity_status === "not_reviewed" && c.status !== "idea") ||
        (!c.script && ["ready_to_record", "scripted"].includes(c.status)) ||
        (c.scheduled_at && new Date(c.scheduled_at) >= startOfDay && c.status === "idea"),
    )
    .slice(0, 5);

  const trendsToWatch = trendRows
    .filter((t) => ["new", "relevant", "create_content"].includes(t.status))
    .sort((a, b) => (b.relevance_score ?? 0) - (a.relevance_score ?? 0))
    .slice(0, 4);

  return {
    counts: { ideas: ideas.length, scheduled: scheduled.length, inProgress: inProgress.length, calendarDays: thisWeek.length, avgScore },
    scheduledToday,
    pipeline: { ideas, drafting: inProgress, scheduled, posted },
    needsAttention,
    trendsToWatch,
    performance: { totalViews, totalFollowers, avgEngagement, topPerformer },
    recentActivity: activity.slice(0, 6),
  };
}

export type InsightsData = Awaited<ReturnType<typeof getInsightsData>>;

export async function getInsightsData() {
  const [perf, items, pillarRows, hookRows, trendRows] = await Promise.all([
    listRows("performance_metrics"),
    listRows("content_items"),
    listRows("pillars"),
    listRows("hooks"),
    listRows("trends"),
  ]);
  const pillarName = Object.fromEntries(pillarRows.map((p) => [p.id, p.name]));
  const pillarColor = Object.fromEntries(pillarRows.map((p) => [p.id, p.color ?? "#7c5cff"]));
  const hookName = Object.fromEntries(hookRows.map((h) => [h.id, h.title]));

  const totals = {
    views: perf.reduce((a, p) => a + p.views, 0),
    engagement: perf.length ? perf.reduce((a, p) => a + (p.engagement_rate ?? 0), 0) / perf.length : 0,
    followers: perf.reduce((a, p) => a + p.followers_gained, 0),
    leads: perf.reduce((a, p) => a + p.leads, 0),
    saves: perf.reduce((a, p) => a + p.saves, 0),
    posts: perf.length,
  };

  function topBy<K extends string>(keyFn: (p: (typeof perf)[number]) => K | null, label: (k: K) => string) {
    const map = new Map<K, { views: number; count: number }>();
    for (const p of perf) {
      const k = keyFn(p);
      if (!k) continue;
      const cur = map.get(k) ?? { views: 0, count: 0 };
      cur.views += p.views;
      cur.count += 1;
      map.set(k, cur);
    }
    return [...map.entries()]
      .map(([k, v]) => ({ key: k as string, label: label(k), views: v.views, count: v.count }))
      .sort((a, b) => b.views - a.views);
  }

  const byPlatform = topBy((p) => (p.platform as string) ?? null, (k) => k);
  const byFormat = topBy((p) => (p.format as string) ?? null, (k) => k.replace(/_/g, " "));
  const byPillar = topBy((p) => p.pillar_id, (k) => pillarName[k] ?? "Unknown").map((x) => ({ ...x, color: pillarColor[x.key] ?? "#7c5cff" }));
  const byHook = topBy((p) => p.hook_id ?? null, (k) => hookName[k] ?? "Unknown");

  const overTime = [...perf]
    .filter((p) => p.posted_at)
    .sort((a, b) => +new Date(a.posted_at!) - +new Date(b.posted_at!))
    .map((p) => ({ date: p.posted_at!, views: p.views, engagement: p.engagement_rate ?? 0 }));

  const topContent = [...perf].sort((a, b) => b.views - a.views).slice(0, 5);

  const pillarItemCounts = pillarRows.map((p) => ({
    name: p.name,
    color: p.color ?? "#7c5cff",
    count: items.filter((c) => c.pillar_id === p.id && !c.archived_at).length,
    health: p.health_score ?? 0,
  }));
  const gaps = [...pillarItemCounts].sort((a, b) => a.count - b.count).slice(0, 4);

  const ideasToCreate = trendRows
    .filter((t) => t.status === "create_content")
    .flatMap((t) => t.content_opportunities.map((o) => ({ title: o, source: t.title })))
    .slice(0, 5);

  return { totals, byPlatform, byFormat, byPillar, byHook, overTime, topContent, gaps, ideasToCreate, pillarItemCounts };
}

/**
 * Creator hook bank for the "Insert from creator" drawer in the editor.
 * Merges a studied creator's real reels (creator_posts) with any hooks tagged
 * to that creator in the hooks library, exposing hook · CTA · caption together.
 */
export type CreatorHookItem = {
  id: string;
  creatorId: string;
  creatorName: string;
  hook: string;
  cta: string | null;
  caption: string | null;
  category: string | null;
  url: string | null;
  seriesDay: number | null;
  origin: "post" | "hook";
};

export async function getCreatorHookBank(): Promise<CreatorHookItem[]> {
  const [posts, hookRows, creatorRows] = await Promise.all([
    listRows("creator_posts"),
    listRows("hooks"),
    listRows("creators"),
  ]);
  const creatorName = Object.fromEntries(creatorRows.map((c) => [c.id, c.name]));

  const fromPosts: CreatorHookItem[] = posts
    .filter((p) => (p.hook_text ?? "").trim().length > 0)
    .map((p) => ({
      id: `post_${p.id}`,
      creatorId: p.creator_id,
      creatorName: creatorName[p.creator_id] ?? "Unknown",
      hook: p.hook_text!.trim(),
      cta: (p.cta_text ?? p.cta_keyword) || null,
      caption: p.caption || null,
      category: p.hook_category || null,
      url: p.url || null,
      seriesDay: p.series_day ?? null,
      origin: "post" as const,
    }));

  const fromHooks: CreatorHookItem[] = hookRows
    .filter((h) => h.creator_id)
    .map((h) => ({
      id: `hook_${h.id}`,
      creatorId: h.creator_id!,
      creatorName: creatorName[h.creator_id!] ?? "Unknown",
      hook: h.title,
      cta: h.example_cta || null,
      caption: h.example_caption || null,
      category: h.hook_type,
      url: h.source_url || null,
      seriesDay: null,
      origin: "hook" as const,
    }));

  return [...fromHooks, ...fromPosts];
}

export async function snapshot(): Promise<ForgeDataset> {
  return exportSnapshot();
}
