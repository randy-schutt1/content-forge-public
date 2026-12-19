// Deterministic derivations from raw post data. Pure functions, no AI — these are
// the kind of repeatable steps that belong in code, not in a model's improvisation.
// Ported from the Copycat system (apps/Copycat system → lib/parse.ts).

/** Pull the creator handle + a normalized profile URL from any IG URL. */
export function parseInstagram(url: string): { handle: string; profileUrl: string } | null {
  try {
    const u = new URL(url.trim());
    if (!/instagram\.com$/i.test(u.hostname.replace(/^www\./, ""))) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length === 0) return null;
    // reel/post URLs: /reel/<code> or /p/<code> or /<handle>/reel/<code>
    const reserved = new Set(["reel", "reels", "p", "tv", "stories", "explore"]);
    if (reserved.has(parts[0].toLowerCase())) {
      // bare reel URL without handle in path — can't know the handle yet
      return null;
    }
    const handle = parts[0];
    return { handle: handle.toLowerCase(), profileUrl: `https://www.instagram.com/${handle.toLowerCase()}` };
  } catch {
    return null;
  }
}

/** Is this URL a single reel/post rather than a profile? */
export function isSinglePost(url: string): boolean {
  return /instagram\.com\/(reel|reels|p|tv)\//i.test(url);
}

/** Hook = first line of caption, else first spoken sentence of transcript. */
export function deriveHook(caption?: string | null, transcript?: string | null): string | null {
  const capLine = (caption || "").split("\n").map((l) => l.trim()).find(Boolean);
  if (capLine) return capLine.slice(0, 200);
  const firstSentence = (transcript || "").split(/(?<=[.!?])\s+/)[0]?.trim();
  return firstSentence ? firstSentence.slice(0, 200) : null;
}

/** comment-to-DM keyword, e.g. 'Comment "GUIDE" and I'll DM you'. */
export function deriveCtaKeyword(caption?: string | null, transcript?: string | null): string | null {
  const text = `${caption || ""}\n${transcript || ""}`;
  // "comment WORD", "comment the word WORD", 'type "WORD"', "DM me WORD"
  // Trigger words are case-insensitive (matched explicitly so we can keep the
  // captured keyword strictly UPPERCASE without an `i` flag bleeding into it).
  const patterns = [
    /[Cc]omment(?:\s+the\s+word)?\s+["“']?([A-Z][A-Z0-9]{2,20})["”']?/,
    /[Tt]ype\s+["“']?([A-Z][A-Z0-9]{2,20})["”']?/,
    /[Dd][Mm]\s+(?:me\s+)?["“']?([A-Z][A-Z0-9]{2,20})["”']?/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) return m[1].toUpperCase();
  }
  return null;
}

/** Collect hashtags from caption (and any provided list). */
export function deriveHashtags(caption?: string | null, provided?: string[] | null): string | null {
  const fromCaption = (caption || "").match(/#[\w]+/g) || [];
  const all = [...new Set([...(provided || []).map((h) => (h.startsWith("#") ? h : `#${h}`)), ...fromCaption])];
  return all.length ? all.join(" ") : null;
}

/** Parse a spoken/written "day 37" series marker. */
export function deriveSeriesDay(caption?: string | null, transcript?: string | null): number | null {
  const text = `${caption || ""} ${transcript || ""}`;
  const m = text.match(/\bday\s+(\d{1,4})\b/i);
  return m ? parseInt(m[1], 10) : null;
}

export interface NormalizedPost {
  url: string;
  shortcode?: string | null;
  posted_at?: string | null;
  caption?: string | null;
  transcript?: string | null;
  likes?: number | null;
  comments?: number | null;
  hashtags?: string[] | null;
}

export interface DerivedPost extends Omit<NormalizedPost, "hashtags"> {
  hook: string | null;
  cta_keyword: string | null;
  hashtags: string | null;
  series_day: number | null;
}

/** Apply all derivations to a normalized post. */
export function derive(p: NormalizedPost): DerivedPost {
  return {
    ...p,
    hook: deriveHook(p.caption, p.transcript),
    cta_keyword: deriveCtaKeyword(p.caption, p.transcript),
    hashtags: deriveHashtags(p.caption, p.hashtags ?? null),
    series_day: deriveSeriesDay(p.caption, p.transcript),
  };
}
