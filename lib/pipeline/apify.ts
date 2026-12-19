// Apify extraction path. Uses the public Instagram scraper actor via the
// run-sync-get-dataset-items endpoint (no custom scraper). Returns normalized
// posts; transcripts come from the local Whisper path since the scraper returns
// metadata + captions, not spoken-audio text.
// Ported from the Copycat system (apps/Copycat system → lib/apify.ts).
import type { NormalizedPost } from "./parse";

const APIFY_BASE = "https://api.apify.com/v2";

export function hasApify(): boolean {
  return !!process.env.APIFY_TOKEN?.trim();
}

interface ApifyItem {
  url?: string;
  shortCode?: string;
  caption?: string;
  timestamp?: string;
  likesCount?: number;
  commentsCount?: number;
  hashtags?: string[];
  type?: string;
  videoUrl?: string;
}

/**
 * Scrape recent posts for a profile (or a single post URL).
 * @param directUrl a profile URL or a single reel/post URL
 * @param limit max posts to fetch
 */
export async function fetchInstagramPosts(directUrl: string, limit = 30): Promise<NormalizedPost[]> {
  const token = process.env.APIFY_TOKEN?.trim();
  if (!token) throw new Error("APIFY_TOKEN not set");
  const actor = (process.env.APIFY_IG_ACTOR || "apify~instagram-scraper").trim();

  const endpoint = `${APIFY_BASE}/acts/${actor}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`;
  const input = {
    directUrls: [directUrl],
    resultsType: "posts",
    resultsLimit: limit,
    addParentData: false,
  };

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Apify ${res.status}: ${body.slice(0, 300)}`);
  }

  const items = (await res.json()) as ApifyItem[];
  return items
    .filter((it) => it.url)
    .map((it) => ({
      url: it.url!,
      shortcode: it.shortCode ?? null,
      posted_at: it.timestamp ?? null,
      caption: it.caption ?? null,
      transcript: null, // filled by the local Whisper path if available
      likes: typeof it.likesCount === "number" ? it.likesCount : null,
      comments: typeof it.commentsCount === "number" ? it.commentsCount : null,
      hashtags: it.hashtags ?? null,
    }));
}
