"use server";
// Copycat pipeline, ported: extract a creator's posts (Apify or local
// yt-dlp+Whisper) into creator_posts, and derive a per-creator PLAYBOOK of
// transferable principles from that corpus. Deterministic steps live in
// lib/pipeline/*; only analysis judgment goes to the model.

import { listRows, createRow, updateRow, logActivity } from "@/lib/data/repo";
import { generateText, isAiConfigured } from "@/lib/ai";
import { parseInstagram, derive, type DerivedPost } from "@/lib/pipeline/parse";
import { hasApify, fetchInstagramPosts } from "@/lib/pipeline/apify";
import { canExtractLocally, runLocalExtractor } from "@/lib/pipeline/extract-local";
import { ANALYZE_SYSTEM, analyzePrompt, serializeCorpus } from "@/lib/pipeline/prompts";
import type { Creator, CreatorPost, Playbook } from "@/lib/types";

/** Below this corpus size, a playbook is statistically thin. */
const RECOMMENDED_MIN = 20;

export type PipelineResult<T> = { ok: true; data: T } | { ok: false; error: string };

const normalizeHandle = (h: string | null | undefined) =>
  (h ?? "").trim().replace(/^@/, "").toLowerCase();

/** Find a creator by handle across handle + platform links (dedupe-safe). */
async function findCreatorByHandle(handle: string): Promise<Creator | null> {
  const target = normalizeHandle(handle);
  const creators = await listRows("creators", { includeArchived: true });
  return (
    creators.find((c) => normalizeHandle(c.handle) === target) ??
    creators.find((c) => (c.platforms ?? []).some((p) => normalizeHandle(p.handle) === target)) ??
    null
  );
}

export interface ExtractSummary {
  creatorId: string;
  handle: string;
  source: "apify" | "local";
  added: number;
  updated: number;
  postCount: number;
  thin: boolean;
}

/**
 * URL in → creator_posts rows out. Apify when APIFY_TOKEN is set (works on
 * Vercel); local yt-dlp+Whisper when CONTENT_FORGE_LOCAL_EXTRACT=true (dev
 * machine only — that path also produces transcripts).
 */
export async function extractCreatorPosts(url: string, limit = 30): Promise<PipelineResult<ExtractSummary>> {
  try {
    const parsed = parseInstagram(url);
    if (!parsed) {
      return {
        ok: false,
        error:
          "Couldn't read a creator handle from that URL. Paste the creator's profile URL " +
          "(e.g. https://www.instagram.com/cooper.simson) or a /<handle>/reel/<code> link.",
      };
    }
    const { handle, profileUrl } = parsed;

    let source: "apify" | "local";
    let raw;
    if (hasApify()) {
      source = "apify";
      raw = await fetchInstagramPosts(url, limit);
    } else if (canExtractLocally()) {
      source = "local";
      raw = await runLocalExtractor(url, limit);
    } else {
      return {
        ok: false,
        error:
          "No extraction path available. Set APIFY_TOKEN (works everywhere, captions only) or " +
          "CONTENT_FORGE_LOCAL_EXTRACT=true on a dev machine (yt-dlp + Whisper, includes transcripts).",
      };
    }

    let creator = await findCreatorByHandle(handle);
    if (!creator) {
      creator = await createRow("creators", {
        name: handle,
        handle: `@${handle}`,
        avatar_url: null,
        bio: null,
        niche: null,
        status: "watching",
        priority: "medium",
        platforms: [{ platform: "instagram", handle: `@${handle}`, url: profileUrl }],
        primary_platform: "instagram",
        followers: null,
        avg_views: null,
        engagement_rate: null,
        common_hooks: [],
        common_formats: [],
        visual_patterns: [],
        content_pillars: [],
        related_ideas: [],
        notes: null,
        tags: [],
      });
    }

    const derived = raw.map(derive);
    const { added, updated } = await upsertPosts(creator.id, handle, source, derived);

    const postCount = (await listRows("creator_posts")).filter((p) => p.creator_id === creator.id).length;
    await logActivity("extracted", "creator_posts", creator.id, `@${handle}: +${added} posts (${source})`);
    return {
      ok: true,
      data: { creatorId: creator.id, handle, source, added, updated, postCount, thin: postCount < RECOMMENDED_MIN },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Extraction failed" };
  }
}

/**
 * Insert-or-enrich by external_id (IG shortcode) falling back to URL. Existing
 * rows keep their data; new non-null fields (e.g. a transcript arriving after
 * a caption-only Apify pass) fill the gaps.
 */
async function upsertPosts(
  creatorId: string,
  handle: string,
  source: "apify" | "local",
  posts: DerivedPost[],
): Promise<{ added: number; updated: number }> {
  const existing = (await listRows("creator_posts", { includeArchived: true })).filter(
    (p) => p.creator_id === creatorId,
  );
  const byKey = new Map<string, CreatorPost>();
  for (const p of existing) {
    if (p.external_id) byKey.set(p.external_id, p);
    if (p.url) byKey.set(p.url, p);
  }

  let added = 0;
  let updated = 0;
  for (const p of posts) {
    const key = p.shortcode ?? p.url;
    const found = (p.shortcode && byKey.get(p.shortcode)) || byKey.get(p.url) || null;
    const fields = {
      caption: p.caption ?? null,
      transcript: p.transcript ?? null,
      cta_keyword: p.cta_keyword,
      hashtags: p.hashtags,
      comments: p.comments ?? null,
      series_day: p.series_day,
      likes: p.likes ?? null,
      hook_text: p.hook,
      published_at: p.posted_at ?? null,
    };
    if (found) {
      // Fill gaps only — never blank out data an earlier pass captured.
      const patch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(fields)) {
        if (v != null && (found as unknown as Record<string, unknown>)[k] == null) patch[k] = v;
      }
      if (Object.keys(patch).length) {
        await updateRow("creator_posts", found.id, patch);
        updated++;
      }
    } else {
      const row = await createRow("creator_posts", {
        creator_id: creatorId,
        title: p.hook ?? `@${handle} post`,
        url: p.url,
        thumbnail_url: null,
        platform: "instagram",
        views: null,
        notes: null,
        external_id: p.shortcode ?? null,
        source: source === "apify" ? "ig_apify" : "ig_local",
        ...fields,
      });
      byKey.set(key, row);
      if (row.external_id) byKey.set(row.external_id, row);
      added++;
    }
  }
  return { added, updated };
}

export interface AnalyzeSummary {
  playbookId: string;
  postCount: number;
  thin: boolean;
}

/**
 * Derive a playbook of transferable principles from everything on record for
 * one creator. Uses transcript+caption-bearing posts, most recent first.
 */
export async function analyzeCreatorCorpus(
  creatorId: string,
  model?: string,
): Promise<PipelineResult<AnalyzeSummary>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  try {
    const creators = await listRows("creators", { includeArchived: true });
    const creator = creators.find((c) => c.id === creatorId);
    if (!creator) return { ok: false, error: "Creator not found." };
    const handle = normalizeHandle(creator.handle) || creator.name;

    const posts = (await listRows("creator_posts"))
      .filter((p) => p.creator_id === creatorId && (p.transcript || p.caption || p.hook_text))
      .sort((a, b) => (b.published_at ?? b.created_at).localeCompare(a.published_at ?? a.created_at));
    if (posts.length === 0) {
      return { ok: false, error: "No posts with captions or transcripts on record — extract or import posts first." };
    }

    const corpus = serializeCorpus(
      posts.map((p) => ({
        hook: p.hook_text,
        caption: p.caption,
        transcript: p.transcript,
        likes: p.likes,
        comments: p.comments,
        cta_keyword: p.cta_keyword,
        series_day: p.series_day,
      })),
    );

    const content = await generateText({
      system: ANALYZE_SYSTEM,
      prompt: analyzePrompt(handle, corpus, posts.length),
      temperature: 0.4,
      maxTokens: 2200,
      model,
    });
    if (!content.trim()) return { ok: false, error: "The model returned an empty playbook." };

    const playbook = (await createRow("playbooks", {
      creator_id: creatorId,
      title: `@${handle} — Playbook`,
      content_md: content.trim(),
      model: model ?? process.env.AI_MODEL ?? "openrouter-default",
      post_count: posts.length,
      source: "generated",
    })) as Playbook;

    await logActivity("analyzed", "playbooks", playbook.id, `@${handle} playbook (${posts.length} posts)`);
    return { ok: true, data: { playbookId: playbook.id, postCount: posts.length, thin: posts.length < RECOMMENDED_MIN } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Analysis failed" };
  }
}
