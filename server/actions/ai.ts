"use server";
import { generateText, parseJsonLoose, logGeneration, isAiConfigured } from "@/lib/ai";
import { listRows, createRow, logActivity } from "@/lib/data/repo";
import { findMirror, type SimilarityHit } from "@/lib/pipeline/similarity";
import { GENERATE_SYSTEM, generatePrompt } from "@/lib/pipeline/prompts";
import type { BrandVoiceSettings, ContentItem, Playbook } from "@/lib/types";

/**
 * Similarity warning attached when a generation still mirrors a studied
 * creator's wording after one automatic regeneration (principles, not
 * plagiarism — see lib/pipeline/similarity.ts).
 */
export type GuardrailWarning = SimilarityHit;

export type AiResult<T> = { ok: true; data: T; warning?: GuardrailWarning } | { ok: false; error: string };

/** Cap the guardrail corpus: recent + longest sources dominate the signal. */
const GUARDRAIL_MAX_SOURCES = 500;

/** Every studied creator text a generation must not mirror. */
async function guardrailSources(): Promise<string[]> {
  try {
    const posts = await listRows("creator_posts", { includeArchived: true });
    const out: string[] = [];
    for (const p of posts) {
      for (const t of [p.transcript, p.caption, p.hook_text]) {
        if (t && t.split(/\s+/).length >= 5) out.push(t);
      }
    }
    return out.slice(0, GUARDRAIL_MAX_SOURCES);
  } catch {
    return []; // guardrail is a backstop — never block generation on a read error
  }
}

const REGEN_INSTRUCTION =
  "\n\nIMPORTANT: a previous attempt mirrored a studied creator's wording too closely. " +
  "Regenerate from scratch using only the PRINCIPLES — different sentences, different " +
  "structure, the brand's own examples. Do not reuse phrasings from any source post.";

async function brandVoiceContext(): Promise<string> {
  const rows = await listRows("brand_voice_settings");
  const bv = rows[0] as BrandVoiceSettings | undefined;
  if (!bv) return "";
  const lines = [
    bv.summary && `Brand summary: ${bv.summary}`,
    bv.audience && `Audience: ${bv.audience}`,
    bv.tone_words.length && `Tone: ${bv.tone_words.join(", ")}`,
    bv.values.length && `Values: ${bv.values.join(", ")}`,
    bv.voice_dos.length && `Do: ${bv.voice_dos.join("; ")}`,
    bv.voice_donts.length && `Don't: ${bv.voice_donts.join("; ")}`,
    bv.banned_words.length && `NEVER use these words/phrases: ${bv.banned_words.join(", ")}`,
    bv.ethical_boundaries.length && `Ethical boundaries: ${bv.ethical_boundaries.join("; ")}`,
  ].filter(Boolean);
  return lines.join("\n");
}

const GUARDRAILS =
  "You are an ethical content strategist. Be truthful and specific. Never fabricate statistics, " +
  "use fake urgency, make unsupported guarantees, or copy other creators. Respect the brand voice exactly.";

export interface MashupInput {
  hook?: string;
  pillar?: string;
  niche?: string;
  painPoint?: string;
  trend?: string;
  framework?: string;
  cta?: string;
  platform?: string;
}

export async function generateMashupIdea(
  input: MashupInput,
): Promise<AiResult<{ title: string; talkingPoints: string[]; caption: string }>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  try {
    const bv = await brandVoiceContext();
    const system = `${GUARDRAILS}\n\n${bv}\n\nReturn ONLY JSON: {"title": string, "talkingPoints": string[], "caption": string}.`;
    const prompt = `Create one ${input.platform ?? "short-form"} content idea from these ingredients:
- Hook: ${input.hook ?? "(pick a strong one)"}
- Content pillar: ${input.pillar ?? "(infer)"}
- Target niche / audience: ${input.niche ?? "(general audience)"}${input.niche ? ` — speak directly to ${input.niche} owners/operators using their language and concerns` : ""}
- Audience pain point: ${input.painPoint ?? "(infer)"}
- Trend to ride: ${input.trend ?? "(none)"}
- Visual framework: ${input.framework ?? "(talking head)"}
- Call to action: ${input.cta ?? "(soft follow CTA)"}

Give a punchy title, 5 concrete talking points (script beats), and a ready-to-post caption.`;
    const run = async (extra = "") => {
      const raw = await generateText({ system, prompt: prompt + extra, json: true, maxTokens: 900 });
      const parsed = parseJsonLoose<{ title: string; talkingPoints: string[]; caption: string }>(raw);
      if (!parsed.title || !Array.isArray(parsed.talkingPoints)) throw new Error("Malformed AI response");
      return parsed;
    };

    let data = await run();
    // Anti-plagiarism backstop: regenerate once if it mirrors a studied post.
    const sources = await guardrailSources();
    const asText = (d: typeof data) => [d.title, ...d.talkingPoints, d.caption].filter(Boolean).join(" \n ");
    let hit = findMirror(asText(data), sources);
    if (hit) {
      data = await run(REGEN_INSTRUCTION);
      hit = findMirror(asText(data), sources);
    }
    await logGeneration("mashup", input, { ...data, guardrail: hit ?? undefined });
    return hit ? { ok: true, data, warning: hit } : { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed" };
  }
}

export interface WavePostInput {
  title: string;
  creator: string;
  niche?: string | null;
  platform?: string | null;
  hook?: string | null;
  publishedAt?: string | null;
}

export interface WaveTheme {
  title: string;
  summary: string;
  exampleCreators: string[];
}

export interface WaveIdea {
  title: string;
  angle: string;
  hook: string;
  suggestedPlatform: string;
}

export interface WaveDigest {
  wave: string;
  themes: WaveTheme[];
  shifts: string[];
  ideas: WaveIdea[];
}

/**
 * Read the recent posts from the creators the user follows and synthesize "the
 * wave": the themes/patterns moving across them, notable shifts, and a few
 * brand-voice-aligned content ideas the user can push into their pipeline.
 */
export async function generateWaveDigest(input: {
  posts: WavePostInput[];
  windowLabel?: string;
}): Promise<AiResult<WaveDigest>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  if (!input.posts.length) return { ok: false, error: "No recent creator posts to analyze yet." };
  try {
    const bv = await brandVoiceContext();
    const system = `${GUARDRAILS}\n\n${bv}\n\nYou analyze what a set of followed creators are posting and surface the emerging "wave" for the user. Return ONLY JSON: {"wave": string, "themes": [{"title": string, "summary": string, "exampleCreators": string[]}], "shifts": string[], "ideas": [{"title": string, "angle": string, "hook": string, "suggestedPlatform": string}]}.`;
    // Cap to control tokens; the page already sends the most recent first.
    const lines = input.posts
      .slice(0, 40)
      .map(
        (p, i) =>
          `${i + 1}. "${p.title}" — ${p.creator}${p.niche ? ` (${p.niche})` : ""}${p.platform ? ` [${p.platform}]` : ""}${p.hook ? ` — hook: "${p.hook}"` : ""}`,
      )
      .join("\n");
    const prompt = `Here are recent posts from the creators I follow${input.windowLabel ? ` (${input.windowLabel})` : ""}:\n\n${lines}\n\nIn one tight paragraph ("wave"), tell me the dominant current in what these creators are making right now. Then give 3-5 "themes" (with the example creators riding each), 2-4 notable "shifts" (what's rising or fading), and 3-5 "ideas" I could make for MY audience inspired by this wave — each on-brand, with a concrete angle, a scroll-stopping hook, and the best platform. Never tell me to copy a creator; adapt the wave to my voice.`;
    const raw = await generateText({ system, prompt, json: true, maxTokens: 1500 });
    const data = parseJsonLoose<WaveDigest>(raw);
    if (!data.wave || !Array.isArray(data.ideas)) throw new Error("Malformed AI response");
    data.themes = Array.isArray(data.themes) ? data.themes : [];
    data.shifts = Array.isArray(data.shifts) ? data.shifts : [];
    await logGeneration("wave_digest", { count: input.posts.length, windowLabel: input.windowLabel }, data);
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed" };
  }
}

export async function generateScript(input: {
  title: string;
  hook?: string;
  notes?: string;
  platform?: string;
  framework?: string;
}): Promise<AiResult<string>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  try {
    const bv = await brandVoiceContext();
    const system = `${GUARDRAILS}\n\n${bv}`;
    const prompt = `Write a tight ${input.platform ?? "short-form"} script for: "${input.title}".
${input.hook ? `Open with this hook: "${input.hook}".` : ""}
${input.framework ? `Format: ${input.framework}.` : ""}
${input.notes ? `Notes: ${input.notes}` : ""}
Structure it as numbered beats. Keep it concise, concrete, and on-brand. Return plain text only.`;
    let text = await generateText({ system, prompt, maxTokens: 900 });
    // Anti-plagiarism backstop: regenerate once if it mirrors a studied post.
    const sources = await guardrailSources();
    let hit = findMirror(text, sources);
    if (hit) {
      text = await generateText({ system, prompt: prompt + REGEN_INSTRUCTION, maxTokens: 900 });
      hit = findMirror(text, sources);
    }
    await logGeneration("script", input, { text, guardrail: hit ?? undefined });
    return hit ? { ok: true, data: text.trim(), warning: hit } : { ok: true, data: text.trim() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed" };
  }
}

/**
 * Draft the matching freebie for a video: the lead magnet its keyword CTA
 * delivers. Returns a short resource (checklist/guide/prompt-pack), a suggested
 * single-word comment keyword, and a name — the engine of the how-to funnel.
 */
export async function generateFreebie(input: {
  title: string;
  hook?: string;
  script?: string;
  notes?: string;
}): Promise<AiResult<{ freebieTitle: string; keyword: string; body: string }>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  try {
    const bv = await brandVoiceContext();
    const system = `${GUARDRAILS}\n\n${bv}\n\nYou create lead-magnet freebies delivered by a comment-keyword auto-DM funnel. Return ONLY JSON: {"freebieTitle": string, "keyword": string, "body": string}. "keyword" is ONE uppercase word people comment to get it. "body" is a tight, genuinely useful markdown resource (checklist, step-by-step, or prompt pack) the viewer can act on immediately.`;
    const prompt = `Create the freebie that pairs with this video: "${input.title}".
${input.hook ? `Hook: "${input.hook}".` : ""}
${input.script ? `Script/beats:\n${input.script.slice(0, 1500)}` : ""}
${input.notes ? `Notes: ${input.notes}` : ""}
Make the freebie deliver on the video's promise so it's worth an email. Pick a memorable one-word keyword tied to the topic. Keep the body concrete and skimmable.`;
    const run = async (extra = "") => {
      const raw = await generateText({ system, prompt: prompt + extra, json: true, maxTokens: 1100 });
      const parsed = parseJsonLoose<{ freebieTitle: string; keyword: string; body: string }>(raw);
      if (!parsed.freebieTitle || !parsed.body) throw new Error("Malformed AI response");
      parsed.keyword = (parsed.keyword || "GRAB").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 20) || "GRAB";
      return parsed;
    };
    let data = await run();
    const sources = await guardrailSources();
    let hit = findMirror(`${data.freebieTitle} ${data.body}`, sources);
    if (hit) {
      data = await run(REGEN_INSTRUCTION);
      hit = findMirror(`${data.freebieTitle} ${data.body}`, sources);
    }
    await logGeneration("freebie", input, { ...data, guardrail: hit ?? undefined });
    return hit ? { ok: true, data, warning: hit } : { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed" };
  }
}

// ── Guarded drafts (Copycat generation pipeline, ported) ────────────────────

interface RawDraft {
  principle?: string;
  hook?: string;
  script?: string;
  caption?: string;
  cta_keyword?: string;
  hashtags?: string;
  why_it_works?: string;
}

export interface GuardedDraftsSummary {
  contentItemIds: string[];
  model: string;
  /** Drafts that still tripped the mirror check after the automatic retry. */
  flagged: number;
}

function parseDraftArray(text: string): RawDraft[] {
  let t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = t.indexOf("[");
  const end = t.lastIndexOf("]");
  if (start !== -1 && end !== -1) t = t.slice(start, end + 1);
  const parsed = JSON.parse(t);
  if (!Array.isArray(parsed)) throw new Error("Model did not return a JSON array of drafts.");
  return parsed as RawDraft[];
}

const rawDraftText = (d: RawDraft) => [d.hook, d.script, d.caption].filter(Boolean).join(" \n ");

/**
 * Brand voice + creator playbooks → N ORIGINAL drafts saved into the content
 * library (status "drafting"). Each batch is mirror-checked against every
 * studied post; one automatic regeneration pass, then surviving hits are
 * stamped on the content item (integrity_notes + metadata.guardrail) for review.
 */
export async function generateGuardedDrafts(input: {
  n?: number;
  theme?: string;
  playbookIds?: string[]; // restrict to specific playbooks; default = latest per creator
  model?: string;
}): Promise<AiResult<GuardedDraftsSummary>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  try {
    const n = Math.min(Math.max(input.n ?? 3, 1), 8);

    const bv = await brandVoiceContext();
    if (!bv.trim()) {
      return {
        ok: false,
        error: "Fill in your Brand Voice first — it's what makes drafts sound like you. (Settings → Brand Voice.)",
      };
    }
    // Pinned workspace strategy docs sharpen the voice (Deen & the Future strategy).
    const strategyDocs = (await listRows("strategy_docs"))
      .filter((d) => d.pinned && !d.creator_id)
      .slice(0, 2)
      .map((d) => `### ${d.title}\n${d.content_md.slice(0, 4000)}`)
      .join("\n\n");
    const brandContext = strategyDocs ? `${bv}\n\n${strategyDocs}` : bv;

    const creators = await listRows("creators", { includeArchived: true });
    const handleOf = (creatorId: string) =>
      (creators.find((c) => c.id === creatorId)?.handle ?? "creator").replace(/^@/, "");

    let playbooks = (await listRows("playbooks")) as Playbook[];
    if (input.playbookIds?.length) {
      const wanted = new Set(input.playbookIds);
      playbooks = playbooks.filter((p) => wanted.has(p.id));
    } else {
      // Latest playbook per creator (listRows is newest-first).
      const seen = new Set<string>();
      playbooks = playbooks.filter((p) => (seen.has(p.creator_id) ? false : (seen.add(p.creator_id), true)));
    }
    const pbInput = playbooks.map((p) => ({ handle: handleOf(p.creator_id), content_md: p.content_md }));
    // Unambiguous attribution only: with one playbook in play, drafts are
    // modeled after that creator; with several, record the full set in metadata.
    const soleCreatorId = playbooks.length === 1 ? playbooks[0].creator_id : null;

    const sources = await guardrailSources();
    const run = async (extra = "") => {
      const text = await generateText({
        system: GENERATE_SYSTEM,
        prompt: generatePrompt(brandContext, pbInput, n, input.theme) + extra,
        temperature: 0.85,
        maxTokens: 4000,
        model: input.model,
      });
      return parseDraftArray(text);
    };

    let raw = await run();
    let mirrored = raw.filter((d) => findMirror(rawDraftText(d), sources));
    if (mirrored.length > 0) {
      raw = await run(REGEN_INSTRUCTION);
      mirrored = raw.filter((d) => findMirror(rawDraftText(d), sources));
    }

    const ids: string[] = [];
    let flagged = 0;
    for (const d of raw.slice(0, n)) {
      const hit = findMirror(rawDraftText(d), sources);
      if (hit) flagged++;
      const item = (await createRow("content_items", {
        title: (d.hook || d.principle || "Guarded draft").split("\n")[0].slice(0, 120),
        slug: null,
        summary: d.why_it_works ?? null,
        status: "drafting",
        priority: "medium",
        scheduled_at: null,
        posted_at: null,
        day_number: null,
        content_type: "reel",
        primary_platform: "instagram",
        format: null,
        platforms: [],
        pillar_id: null, topic_id: null, hook_id: null, trend_id: null, creator_id: soleCreatorId,
        campaign_id: null, series_id: null, visual_framework_id: null, offer_id: null, cta_id: null,
        hook_text: d.hook ?? null,
        script: d.script ?? null,
        on_screen_text: null,
        caption: d.caption ?? null,
        hashtags: d.hashtags ?? null,
        cta_text: d.cta_keyword ? `Comment "${d.cta_keyword}"` : null,
        notes: d.principle ? `Applies principle: ${d.principle}` : null,
        quality_score: null,
        integrity_status: "not_reviewed",
        integrity_notes: hit
          ? `Similarity flag: trigram overlap ${hit.jaccard}, shared run ${hit.sharedRun} words with a studied post ("${hit.source.slice(0, 80)}…"). Rework before posting.`
          : null,
        source_urls: [],
        thumbnail_url: null,
        tags: ["guarded-draft"],
        metadata: {
          principle: d.principle ?? null,
          why_it_works: d.why_it_works ?? null,
          guardrail: hit ?? null,
          source: "ai",
          playbook_ids: playbooks.map((p) => p.id),
          creator_ids: playbooks.map((p) => p.creator_id),
        },
      })) as ContentItem;
      ids.push(item.id);
    }

    await logGeneration("guarded_drafts", { n, theme: input.theme, playbooks: pbInput.length }, { ids, flagged });
    await logActivity("generated", "content_items", ids[0] ?? null, `${ids.length} guarded drafts (${flagged} flagged)`);
    return {
      ok: true,
      data: { contentItemIds: ids, model: input.model ?? process.env.AI_MODEL ?? "openrouter-default", flagged },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed" };
  }
}

export async function improveHook(input: { hook: string; context?: string }): Promise<AiResult<string[]>> {
  if (!isAiConfigured()) return { ok: false, error: "AI is not configured (set AI_API_KEY)." };
  try {
    const bv = await brandVoiceContext();
    const system = `${GUARDRAILS}\n\n${bv}\n\nReturn ONLY JSON: {"variations": string[]}.`;
    const prompt = `Rewrite this hook into 5 stronger, scroll-stopping variations${input.context ? ` for content about: ${input.context}` : ""}. Keep them honest — no clickbait or fake claims.\n\nHook: "${input.hook}"`;
    const raw = await generateText({ system, prompt, json: true, maxTokens: 500 });
    const data = parseJsonLoose<{ variations: string[] }>(raw);
    await logGeneration("hook_variations", input, data);
    return { ok: true, data: data.variations ?? [] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed" };
  }
}
