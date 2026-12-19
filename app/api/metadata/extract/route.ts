import { NextResponse } from "next/server";
import { PLATFORMS, type Platform } from "@/lib/constants";

export const runtime = "nodejs";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/** Pull the `content` attribute of a meta tag matching `property|name = key`. */
function metaContent(html: string, key: string): string | undefined {
  // Match meta tags where property/name equals key, content can be before or after.
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)\\s*=\\s*["']${key}["'][^>]*?content\\s*=\\s*["']([^"']*)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content\\s*=\\s*["']([^"']*)["'][^>]*?(?:property|name)\\s*=\\s*["']${key}["']`,
      "i",
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeEntities(m[1].trim());
  }
  return undefined;
}

function titleTag(html: string): string | undefined {
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return m?.[1] ? decodeEntities(m[1].trim()) : undefined;
}

function platformForDomain(domain: string): Platform {
  const d = domain.toLowerCase();
  const has = (s: string) => d === s || d.endsWith(`.${s}`) || d.includes(s);
  let candidate: Platform = "website";
  if (has("instagram.com")) candidate = "instagram";
  else if (has("tiktok.com")) candidate = "tiktok";
  else if (has("linkedin.com")) candidate = "linkedin";
  else if (has("facebook.com") || has("fb.com") || has("fb.watch")) candidate = "facebook";
  else if (has("youtube.com") || has("youtu.be")) candidate = "youtube";
  else if (has("substack.com")) candidate = "substack";
  else if (has("x.com") || has("twitter.com")) candidate = "x";
  // Guard against constant drift: only return enum members.
  return (PLATFORMS as readonly string[]).includes(candidate) ? candidate : "website";
}

function domainFromUrl(raw: string): string {
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return host.startsWith("www.") ? host.slice(4) : host;
  } catch {
    return "";
  }
}

export async function POST(req: Request) {
  let url = "";
  try {
    const body = (await req.json()) as { url?: unknown };
    url = typeof body.url === "string" ? body.url.trim() : "";
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request body" }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid URL" }, { status: 400 });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return NextResponse.json({ ok: false, error: "URL must be http or https" }, { status: 400 });
  }

  const domain = domainFromUrl(url);
  const platform = platformForDomain(domain);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
      redirect: "follow",
      signal: controller.signal,
    });
    const html = await res.text();

    const title = metaContent(html, "og:title") ?? titleTag(html);
    const description = metaContent(html, "og:description") ?? metaContent(html, "description");
    const image = metaContent(html, "og:image") ?? metaContent(html, "twitter:image");
    const siteName = metaContent(html, "og:site_name");

    return NextResponse.json({
      ok: true,
      title: title ?? null,
      description: description ?? null,
      image: image ?? null,
      platform,
      domain,
      siteName: siteName ?? null,
    });
  } catch (err) {
    const error = err instanceof Error && err.name === "AbortError" ? "Request timed out" : "Couldn't fetch page";
    return NextResponse.json({ ok: false, error, url, domain });
  } finally {
    clearTimeout(timeout);
  }
}
