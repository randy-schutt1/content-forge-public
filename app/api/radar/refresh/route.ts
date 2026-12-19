import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createRow, listRows, updateRow } from "@/lib/data/repo";
import type { Creator, CreatorPlatformLink, CreatorPost } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Creator Radar ingestion — pulls fresh posts for the creators the user follows.
 *
 * v1 source: YouTube. YouTube exposes a free, key-less Atom feed per channel
 * (`/feeds/videos.xml?channel_id=…`), so for any creator with a YouTube platform
 * link we resolve the channel id, fetch recent uploads, and upsert them into
 * `creator_posts` (deduped by external video id). Other platforms are added by
 * the user via paste-a-link in the UI.
 *
 * The resolved channel id is cached back onto the creator's platform link so
 * later runs skip the HTML lookup, and creators are processed with bounded
 * concurrency — both keep a 170+-creator sweep inside the function time budget.
 *
 * Mirrors app/api/trends/refresh: POST runs as the signed-in user via the repo
 * layer; GET is the Vercel cron, signing in as the configured account. Per-creator
 * try/catch isolates a dead channel so it never sinks the whole refresh.
 */

const FETCH_TIMEOUT_MS = 7000;
const MAX_VIDEOS_PER_CHANNEL = 6;
const CONCURRENCY = 8;

// ── small concurrency pool ───────────────────────────────────────────────
async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// ── fetch helper ─────────────────────────────────────────────────────────
async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "ContentForge/1.0 (+radar-ingest)" },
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

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

function toIso(value: string | undefined | null): string {
  if (!value) return new Date().toISOString();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function normUrl(s: string): string {
  return s.trim().replace(/\/+$/, "").replace(/^https?:\/\//i, "").toLowerCase();
}

// ── YouTube channel resolution ──────────────────────────────────────────────

/** The youtube entry on a creator's `platforms` jsonb array, if any. */
function youtubeEntry(creator: Creator): CreatorPlatformLink | null {
  for (const p of creator.platforms ?? []) {
    if (p.platform === "youtube" && (p.url || p.handle || p.channel_id)) return p;
  }
  return null;
}

function channelUrlFromEntry(entry: CreatorPlatformLink): string | null {
  if (entry.url) return entry.url;
  if (entry.handle) return `https://www.youtube.com/@${entry.handle.replace(/^@/, "")}`;
  return null;
}

/**
 * Resolve a YouTube channel id (UC…). Order: cached on the entry → `/channel/UC…`
 * in the URL → fetch the channel page and read it out of the HTML. Returns the id
 * and whether it was freshly resolved (so the caller can cache it).
 */
async function resolveChannelId(entry: CreatorPlatformLink): Promise<{ id: string | null; fresh: boolean }> {
  if (entry.channel_id && /^UC[\w-]{20,}$/.test(entry.channel_id)) return { id: entry.channel_id, fresh: false };
  const url = channelUrlFromEntry(entry);
  if (!url) return { id: null, fresh: false };
  const direct = url.match(/\/channel\/(UC[\w-]{20,})/);
  if (direct) return { id: direct[1], fresh: true };
  try {
    const res = await fetchWithTimeout(url);
    if (!res.ok) return { id: null, fresh: false };
    const html = await res.text();
    const m =
      html.match(/"channelId":"(UC[\w-]{20,})"/) ||
      html.match(/"externalId":"(UC[\w-]{20,})"/) ||
      html.match(/\/channel\/(UC[\w-]{20,})/);
    return { id: m ? m[1] : null, fresh: Boolean(m) };
  } catch {
    return { id: null, fresh: false };
  }
}

interface RawVideo {
  videoId: string;
  title: string;
  url: string;
  thumbnailUrl: string | null;
  publishedAt: string;
  views: number | null;
}

/** Parse a YouTube channel Atom feed into recent videos. */
function parseYouTubeFeed(xml: string): RawVideo[] {
  const out: RawVideo[] = [];
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
  for (const block of entries) {
    const videoId = (block.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/i)?.[1] ?? "").trim();
    if (!videoId) continue;
    const title = decodeEntities(extractTag(block, "title"));
    if (!title) continue;
    const href = block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1];
    const url = href || `https://www.youtube.com/watch?v=${videoId}`;
    const published = extractTag(block, "published") || extractTag(block, "updated");
    const thumb = block.match(/<media:thumbnail[^>]*url=["']([^"']+)["']/i)?.[1] ?? null;
    const viewsRaw = block.match(/<media:statistics[^>]*views=["'](\d+)["']/i)?.[1];
    out.push({
      videoId,
      title,
      url,
      thumbnailUrl: thumb || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt: toIso(published.trim()),
      views: viewsRaw ? Number(viewsRaw) : null,
    });
  }
  return out.slice(0, MAX_VIDEOS_PER_CHANNEL);
}

async function fetchChannelVideos(channelId: string): Promise<RawVideo[]> {
  const res = await fetchWithTimeout(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseYouTubeFeed(await res.text());
}

// ── post shape ──────────────────────────────────────────────────────────────
interface PostInsert {
  [k: string]: unknown;
  creator_id: string;
  title: string;
  url: string;
  thumbnail_url: string | null;
  platform: "youtube";
  views: number | null;
  likes: null;
  hook_text: null;
  notes: null;
  published_at: string;
  external_id: string;
  source: "youtube_rss";
}

function toPost(creatorId: string, v: RawVideo): PostInsert {
  return {
    creator_id: creatorId,
    title: v.title,
    url: v.url,
    thumbnail_url: v.thumbnailUrl,
    platform: "youtube",
    views: v.views,
    likes: null,
    hook_text: null,
    notes: null,
    published_at: v.publishedAt,
    external_id: v.videoId,
    source: "youtube_rss",
  };
}

/** Replace the youtube entry's channel_id in a creator's platforms array. */
function withCachedChannelId(creator: Creator, channelId: string): CreatorPlatformLink[] {
  return (creator.platforms ?? []).map((p) =>
    p.platform === "youtube" ? { ...p, channel_id: channelId } : p,
  );
}

// ── ingestion core (shared by POST + cron GET) ───────────────────────────────
interface IngestResult {
  ok: boolean;
  added: number;
  skipped: number;
  creatorsChecked: number;
  channelsFound: number;
  error?: string;
}

async function ingest(opts: {
  getCreators: () => Promise<Creator[]>;
  getExisting: () => Promise<Pick<CreatorPost, "external_id" | "url">[]>;
  insert: (row: PostInsert) => Promise<void>;
  cacheChannelId: (creator: Creator, channelId: string) => Promise<unknown>;
}): Promise<IngestResult> {
  try {
    const creators = await opts.getCreators();
    const existing = await opts.getExisting();
    const seenIds = new Set<string>();
    const seenUrls = new Set<string>();
    for (const p of existing) {
      if (p.external_id) seenIds.add(p.external_id);
      if (p.url) seenUrls.add(normUrl(p.url));
    }

    const withYt = creators
      .map((creator) => ({ creator, entry: youtubeEntry(creator) }))
      .filter((x): x is { creator: Creator; entry: CreatorPlatformLink } => Boolean(x.entry));

    let added = 0;
    let skipped = 0;
    let channelsFound = 0;

    // Resolve + fetch concurrently; serialize only the shared insert/dedupe work.
    const perCreator = await mapPool(withYt, CONCURRENCY, async ({ creator, entry }) => {
      try {
        const { id, fresh } = await resolveChannelId(entry);
        if (!id) return null;
        if (fresh) {
          // Cache the resolved id so later runs skip the HTML lookup (turns a
          // ~50s first sweep into ~2s). Awaited so it commits inside the request
          // scope — the SSR client's cookie context is gone once the handler
          // returns. Best-effort: a write failure never sinks the ingest.
          await opts.cacheChannelId(creator, id).catch(() => {});
        }
        const videos = await fetchChannelVideos(id);
        return { creatorId: creator.id, videos };
      } catch {
        return null; // dead/blocked channel never sinks the refresh
      }
    });

    for (const r of perCreator) {
      if (!r) continue;
      channelsFound++;
      for (const v of r.videos) {
        if (seenIds.has(v.videoId) || seenUrls.has(normUrl(v.url))) {
          skipped++;
          continue;
        }
        seenIds.add(v.videoId);
        seenUrls.add(normUrl(v.url));
        try {
          await opts.insert(toPost(r.creatorId, v));
          added++;
        } catch {
          // skip a single failed insert rather than aborting the batch
        }
      }
    }

    return { ok: true, added, skipped, creatorsChecked: withYt.length, channelsFound };
  } catch (err) {
    return {
      ok: false,
      added: 0,
      skipped: 0,
      creatorsChecked: 0,
      channelsFound: 0,
      error: err instanceof Error ? err.message : "Refresh failed",
    };
  }
}

// ── routes ──────────────────────────────────────────────────────────────────

/** UI-triggered refresh — runs as the signed-in user via the repo layer. */
export async function POST() {
  const result = await ingest({
    getCreators: () => listRows("creators"),
    getExisting: () => listRows("creator_posts", { includeArchived: true }),
    insert: (row) => createRow("creator_posts", row).then(() => undefined),
    cacheChannelId: (creator, channelId) =>
      updateRow("creators", creator.id, { platforms: withCachedChannelId(creator, channelId) }),
  });
  return NextResponse.json(result, { status: 200 });
}

/**
 * Daily cron refresh (Vercel Cron hits GET). No user session exists, so we sign
 * in as the configured account and write as that user (RLS-satisfied). Protected
 * by CRON_SECRET when set. Same pattern as app/api/trends/refresh.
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
    getCreators: async () =>
      ((await sb.from("creators").select("*").is("deleted_at", null).is("archived_at", null)).data ?? []) as Creator[],
    getExisting: async () =>
      ((await sb.from("creator_posts").select("external_id,url")).data ?? []) as Pick<CreatorPost, "external_id" | "url">[],
    insert: async (row) => {
      const { error } = await sb.from("creator_posts").insert({ ...row, user_id: userId, workspace_id: workspaceId });
      if (error) throw error;
    },
    cacheChannelId: async (creator, channelId) => {
      await sb.from("creators").update({ platforms: withCachedChannelId(creator, channelId) }).eq("id", creator.id);
    },
  });
  return NextResponse.json({ ...result, cron: true, account: email }, { status: 200 });
}
