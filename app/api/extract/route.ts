import { NextResponse, type NextRequest } from "next/server";
import { extractCreatorPosts } from "@/server/actions/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Apify run-sync scrapes can take minutes; match the radar/trends ceiling.
export const maxDuration = 300;

/**
 * POST { url, limit? } — extract a creator's Instagram posts into
 * creator_posts. Thin wrapper over the pipeline server action so the UI can
 * use a long-lived request for slow scrapes. Runs as the signed-in user via
 * the repo layer (RLS enforces ownership; no extra auth gate needed).
 */
export async function POST(req: NextRequest) {
  let body: { url?: string; limit?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json({ ok: false, error: "Missing url" }, { status: 400 });
  }
  const limit = Math.min(Math.max(Number(body.limit) || 30, 1), 100);
  const result = await extractCreatorPosts(body.url, limit);
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
