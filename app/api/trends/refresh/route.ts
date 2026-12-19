import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createRow, listRows } from "@/lib/data/repo";
import type { Platform, TrendStatus, Priority } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Real AI-news ingestion for the Trends / Signals board.
 *
 * Fetches fresh items from a set of public sources (Hacker News + a handful of
 * RSS feeds), normalizes them into `trends` rows, dedupes against what the user
 * already tracks, and inserts the new ones via the repo layer.
 *
 * Per-source failures are isolated (try/catch + AbortController timeout) so one
 * dead feed never sinks the whole refresh. Called from the authed UI, so the
 * session cookie is present and `createRow` stamps the right user/workspace.
 */

const FETCH_TIMEOUT_MS = 8000;
const MAX_INSERTS = 40;

/** Keywords that bump an item's relevance score (lowercased match against title). */
const RELEVANCE_KEYWORDS = [
  "openai",
  "anthropic",
  "claude",
  "gpt",
  "chatgpt",
  "gemini",
  "google",
  "llama",
  "mistral",
  "launch",
  "release",
  "model",
];

interface RawItem {
  title: string;
  url: string;
  source: string;
  detectedAt: string;
  summary: string;
  points?: number;
  category?: string;
}

interface SourceResult {
  name: string;
  fetched: number;
  ok: boolean;
}

// ── fetch helpers ─────────────────────────────────────────────────────────

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "ContentForge/1.0 (+trends-ingest)" },
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

// ── text helpers ──────────────────────────────────────────────────────────

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#0*38;|&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function trimSummary(s: string): string {
  const clean = decodeEntities(s);
  if (clean.length <= 280) return clean;
  return clean.slice(0, 277).trimEnd() + "…";
}

function toIso(value: string | number | undefined | null): string {
  if (value == null || value === "") return new Date().toISOString();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// ── RSS parser (small, regex-based) ─────────────────────────────────────────

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

/** Pull <link> out of an RSS/Atom item, handling both element text and href attrs. */
function extractLink(block: string): string {
  const text = extractTag(block, "link").trim();
  const cleaned = decodeEntities(text);
  if (cleaned && /^https?:\/\//i.test(cleaned)) return cleaned;
  // Atom-style <link href="…" />
  const href = block.match(/<link[^>]*href=["']([^"']+)["']/i);
  if (href) return href[1];
  return cleaned;
}

function parseRss(xml: string, source: string): RawItem[] {
  const out: RawItem[] = [];
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s\S]*?<\/entry>/gi) ?? [];
  for (const block of items) {
    const title = decodeEntities(extractTag(block, "title"));
    if (!title) continue;
    const url = extractLink(block);
    if (!url) continue;
    const pubDate =
      extractTag(block, "pubDate") || extractTag(block, "published") || extractTag(block, "updated");
    const description = extractTag(block, "description") || extractTag(block, "summary") || extractTag(block, "content");
    out.push({
      title,
      url,
      source,
      detectedAt: toIso(pubDate.trim()),
      summary: description ? trimSummary(description) : "",
    });
  }
  return out;
}

// ── source fetchers ─────────────────────────────────────────────────────────

interface HnHit {
  title: string | null;
  url: string | null;
  points: number | null;
  created_at: string | null;
  objectID: string;
}

async function fetchHackerNews(): Promise<RawItem[]> {
  const queries = ["AI", "OpenAI", "Anthropic", "Claude", "Gemini"];
  const byKey = new Map<string, RawItem>();
  for (const query of queries) {
    try {
      const u = `https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=${encodeURIComponent(
        "points>40",
      )}&hitsPerPage=20&query=${encodeURIComponent(query)}`;
      const res = await fetchWithTimeout(u);
      if (!res.ok) continue;
      const json = (await res.json()) as { hits?: HnHit[] };
      for (const hit of json.hits ?? []) {
        if (!hit.title) continue;
        const url = hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
        const points = hit.points ?? 0;
        byKey.set(hit.objectID, {
          title: hit.title,
          url,
          source: "Hacker News",
          detectedAt: toIso(hit.created_at),
          summary: "",
          points,
        });
      }
    } catch {
      // skip this query, keep going
    }
  }
  return Array.from(byKey.values());
}

async function fetchRssSource(name: string, url: string, category?: string): Promise<RawItem[]> {
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const items = parseRss(xml, name);
  return category ? items.map((i) => ({ ...i, category })) : items;
}

interface GhRepo {
  full_name: string;
  description: string | null;
  html_url: string;
  stargazers_count: number;
  pushed_at: string | null;
}

/**
 * GitHub Search API (no key needed for low-volume use). Surfaces AI repos that
 * are actively moving, so the board catches open-source momentum, not just news.
 */
async function fetchGitHub(): Promise<RawItem[]> {
  const queries = ["AI agent", "LLM", "prompt engineering"];
  const byUrl = new Map<string, RawItem>();
  for (const query of queries) {
    try {
      const u = `https://api.github.com/search/repositories?q=${encodeURIComponent(
        `${query} stars:>500 pushed:>2025-01-01`,
      )}&sort=updated&order=desc&per_page=15`;
      const res = await fetchWithTimeout(u);
      if (!res.ok) continue;
      const json = (await res.json()) as { items?: GhRepo[] };
      for (const repo of json.items ?? []) {
        if (!repo.full_name || !repo.html_url) continue;
        byUrl.set(repo.html_url, {
          title: repo.full_name,
          url: repo.html_url,
          source: "GitHub",
          detectedAt: toIso(repo.pushed_at),
          summary: repo.description ? trimSummary(repo.description) : "",
          points: repo.stargazers_count,
          category: "Open Source",
        });
      }
    } catch {
      // skip this query, keep going
    }
  }
  return Array.from(byUrl.values());
}

// ── mapping ──────────────────────────────────────────────────────────────

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function relevanceScore(title: string): number {
  const t = title.toLowerCase();
  let score = 50;
  for (const kw of RELEVANCE_KEYWORDS) {
    if (t.includes(kw)) score += 15;
  }
  return Math.min(98, score);
}

function platformFor(url: string): Platform {
  if (/(^|\/\/|\.)(x\.com|twitter\.com)\//i.test(url) || /https?:\/\/(www\.)?(x|twitter)\.com/i.test(url)) {
    return "x";
  }
  return "website";
}

interface TrendInsert {
  [k: string]: unknown;
  title: string;
  url: string;
  source: string;
  category: string;
  platform: Platform;
  status: TrendStatus;
  detected_at: string;
  summary: string;
  momentum: number;
  relevance_score: number;
  impact: Priority;
  tags: string[];
  content_opportunities: string[];
}

function toTrend(item: RawItem): TrendInsert {
  const relevance = relevanceScore(item.title);
  let momentum = 65;
  if (item.source === "Hacker News" && item.points != null) {
    momentum = Math.min(100, Math.round(item.points / 10));
  } else if (item.source === "GitHub" && item.points != null) {
    momentum = Math.min(100, 40 + Math.round(item.points / 500));
  }
  return {
    title: item.title,
    url: item.url,
    source: item.source,
    category: item.category ?? "AI News",
    platform: platformFor(item.url),
    status: "new",
    detected_at: item.detectedAt,
    summary: item.summary,
    momentum,
    relevance_score: relevance,
    impact: relevance >= 80 ? "high" : "medium",
    tags: [slugify(item.source)],
    content_opportunities: [],
  };
}

// ── dedupe key ──────────────────────────────────────────────────────────

function normTitle(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

function normUrl(s: string): string {
  return s.trim().replace(/\/+$/, "").replace(/^https?:\/\//i, "").toLowerCase();
}

// ── aggregation (shared by POST + cron GET) ─────────────────────────────────

async function gatherRaw(): Promise<{ raw: RawItem[]; sources: SourceResult[] }> {
  const sources: SourceResult[] = [];
  const raw: RawItem[] = [];

  const rssSources: Array<{ name: string; url: string; category?: string }> = [
    // Official vendor RSS
    { name: "OpenAI", url: "https://openai.com/news/rss.xml" },
    { name: "Google AI", url: "https://blog.google/technology/ai/rss/" },
    { name: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml", category: "AI News" },
    { name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", category: "AI Research" },
    { name: "Microsoft AI", url: "https://news.microsoft.com/source/topics/ai/feed/", category: "AI News" },
    { name: "Microsoft Research", url: "https://www.microsoft.com/en-us/research/feed/", category: "AI Research" },
    { name: "NVIDIA AI", url: "https://blogs.nvidia.com/blog/category/deep-learning/feed/", category: "AI News" },
    { name: "TechCrunch", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
    { name: "MIT Technology Review AI", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed", category: "AI News" },
    { name: "Ars Technica AI", url: "https://arstechnica.com/ai/feed/", category: "AI News" },
    { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/", category: "AI News" },
    // Google News RSS search (sources without clean native RSS)
    {
      name: "Anthropic / News",
      url: "https://news.google.com/rss/search?q=Anthropic%20Claude%20when:7d&hl=en-US",
    },
    {
      name: "Meta AI / News",
      url: "https://news.google.com/rss/search?q=Meta%20AI%20blog%20Llama%20when:14d&hl=en-US",
      category: "AI News",
    },
    {
      name: "Hugging Face Papers / News",
      url: "https://news.google.com/rss/search?q=Hugging%20Face%20Papers%20AI%20research%20when:14d&hl=en-US",
      category: "AI Research",
    },
    {
      name: "Marketing Brew / News",
      url: "https://news.google.com/rss/search?q=Marketing%20Brew%20creator%20marketing%20when:7d&hl=en-US",
      category: "Marketing",
    },
    {
      name: "a16z / News",
      url: "https://news.google.com/rss/search?q=a16z%20AI%20creator%20economy%20when:30d&hl=en-US",
      category: "Marketing",
    },
    {
      name: "Later / News",
      url: "https://news.google.com/rss/search?q=Later%20social%20media%20marketing%20blog%20when:30d&hl=en-US",
      category: "Marketing",
    },
    {
      name: "Content Marketing Institute / News",
      url: "https://news.google.com/rss/search?q=Content%20Marketing%20Institute%20content%20marketing%20when:30d&hl=en-US",
      category: "Marketing",
    },
    // arXiv recent AI papers (Atom feed — handled by the RSS parser)
    {
      name: "arXiv cs.AI",
      url: "http://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=20",
      category: "AI Research",
    },
    // Substack / independent researcher feeds
    { name: "Import AI", url: "https://importai.substack.com/feed", category: "Newsletter" },
    { name: "Latent Space", url: "https://www.latent.space/feed", category: "Newsletter" },
    { name: "Simon Willison", url: "https://simonwillison.net/atom/everything/", category: "Newsletter" },
    { name: "The Sequence", url: "https://thesequence.substack.com/feed", category: "Newsletter" },
    { name: "Ben's Bites", url: "https://www.bensbites.com/feed", category: "Newsletter" },
    { name: "TLDR AI", url: "https://tldr.tech/api/rss/ai", category: "Newsletter" },
    { name: "Social Media Examiner", url: "https://www.socialmediaexaminer.com/feed/", category: "Marketing" },
    { name: "Buffer", url: "https://buffer.com/resources/feed/", category: "Marketing" },
    { name: "Lenny's Newsletter", url: "https://www.lennysnewsletter.com/feed", category: "Newsletter" },
  ];

  try {
    const items = await fetchHackerNews();
    raw.push(...items);
    sources.push({ name: "Hacker News", fetched: items.length, ok: true });
  } catch {
    sources.push({ name: "Hacker News", fetched: 0, ok: false });
  }

  try {
    const items = await fetchGitHub();
    raw.push(...items);
    sources.push({ name: "GitHub", fetched: items.length, ok: true });
  } catch {
    sources.push({ name: "GitHub", fetched: 0, ok: false });
  }

  for (const s of rssSources) {
    try {
      const items = await fetchRssSource(s.name, s.url, s.category);
      raw.push(...items);
      sources.push({ name: s.name, fetched: items.length, ok: true });
    } catch {
      sources.push({ name: s.name, fetched: 0, ok: false });
    }
  }

  return { raw, sources };
}

/**
 * Run the full ingestion against pluggable existing-fetch + insert functions.
 * - The UI button (POST) uses the session-backed repo (createRow/listRows).
 * - The daily cron (GET) signs in as the configured account and writes directly.
 */
async function ingest(opts: {
  getExisting: () => Promise<{ title: string | null; url: string | null }[]>;
  insert: (row: TrendInsert) => Promise<void>;
}): Promise<{ ok: boolean; added: number; skipped: number; sources: SourceResult[]; error?: string }> {
  const { raw, sources } = await gatherRaw();
  try {
    const existing = await opts.getExisting();
    const seenTitles = new Set<string>();
    const seenUrls = new Set<string>();
    for (const t of existing) {
      if (t.title) seenTitles.add(normTitle(t.title));
      if (t.url) seenUrls.add(normUrl(t.url));
    }

    const candidates: TrendInsert[] = [];
    for (const item of raw) {
      const nt = normTitle(item.title);
      const nu = normUrl(item.url);
      if (seenTitles.has(nt) || seenUrls.has(nu)) continue;
      seenTitles.add(nt);
      seenUrls.add(nu);
      candidates.push(toTrend(item));
    }

    const skipped = raw.length - candidates.length;
    candidates.sort((a, b) => b.momentum - a.momentum);
    const toInsert = candidates.slice(0, MAX_INSERTS);

    let added = 0;
    for (const item of toInsert) {
      try {
        await opts.insert(item);
        added++;
      } catch {
        // skip a single failed insert rather than aborting the batch
      }
    }
    return { ok: true, added, skipped, sources };
  } catch (err) {
    return { ok: false, added: 0, skipped: 0, sources, error: err instanceof Error ? err.message : "Refresh failed" };
  }
}

// ── routes ──────────────────────────────────────────────────────────────────

/** UI-triggered refresh — runs as the signed-in user via the repo layer. */
export async function POST() {
  const result = await ingest({
    getExisting: () => listRows("trends", { includeArchived: true }),
    insert: (row) => createRow("trends", row).then(() => undefined),
  });
  return NextResponse.json(result, { status: 200 });
}

/**
 * Daily cron refresh (Vercel Cron hits GET). No user session exists, so we
 * authenticate by signing in as the configured trends account and write as
 * that user (RLS-satisfied). Protected by CRON_SECRET when set.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const email = process.env.CONTENT_FORGE_TRENDS_EMAIL || "owner@example.com";
  const password = process.env.CONTENT_FORGE_SWITCH_PASSWORD;
  if (!url || !key || !password) {
    return NextResponse.json({ ok: false, error: "Cron not configured" }, { status: 200 });
  }

  const sb = createClient(url, key, { db: { schema: "content_forge" }, auth: { persistSession: false } });
  const { data: auth, error: authErr } = await sb.auth.signInWithPassword({ email, password });
  if (authErr || !auth.user) {
    return NextResponse.json({ ok: false, error: "Cron auth failed" }, { status: 200 });
  }
  const userId = auth.user.id;
  const { data: ws } = await sb.from("workspaces").select("id").eq("owner_id", userId).limit(1).maybeSingle();
  const workspaceId = ws?.id;

  const result = await ingest({
    getExisting: async () => (await sb.from("trends").select("title,url")).data ?? [],
    insert: async (row) => {
      const { error } = await sb.from("trends").insert({ ...row, user_id: userId, workspace_id: workspaceId });
      if (error) throw error;
    },
  });
  return NextResponse.json({ ...result, cron: true, account: email }, { status: 200 });
}
