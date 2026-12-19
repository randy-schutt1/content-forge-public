// Prompt templates for the Copycat pipeline: per-creator playbook analysis and
// guarded multi-draft generation. Encodes the non-negotiable
// "principles, not plagiarism" guardrail.
// Ported from the Copycat system (apps/Copycat system → lib/prompts.ts); the
// brand context now comes from brand_voice_settings + strategy_docs instead of
// a brand-profile markdown file.

export const GUARDRAIL = `
HARD GUARDRAIL — principles, not plagiarism:
You extract STRUCTURE and STRATEGY only (hook shapes, cadence, funnel mechanics,
topic angles, what correlates with engagement). You NEVER reproduce a source
creator's script, caption, or wording, and you NEVER "reword" their content with
small substitutions. If any output begins to mirror a specific source post's
wording or structure line-for-line, rewrite it from scratch. Output must stand on
its own.`.trim();

/** The corpus fields the serializer needs, mapped from CreatorPost rows. */
export interface CorpusPost {
  hook: string | null;
  caption: string | null;
  transcript: string | null;
  likes: number | null;
  comments: number | null;
  cta_keyword: string | null;
  series_day: number | null;
}

/** Compact, token-aware serialization of a creator's corpus for analysis. */
export function serializeCorpus(posts: CorpusPost[], maxPosts = 40): string {
  return posts
    .slice(0, maxPosts)
    .map((p, i) => {
      const cap = (p.caption || "").replace(/\s+/g, " ").slice(0, 500);
      const tr = (p.transcript || "").replace(/\s+/g, " ").slice(0, 700);
      return [
        `POST ${i + 1}`,
        `likes=${p.likes ?? "?"} comments=${p.comments ?? "?"}` +
          (p.series_day != null ? ` day=${p.series_day}` : "") +
          (p.cta_keyword ? ` cta=${p.cta_keyword}` : ""),
        p.hook ? `hook: ${p.hook}` : null,
        cap ? `caption: ${cap}` : null,
        tr ? `transcript: ${tr}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

export const ANALYZE_SYSTEM = `You are a content strategist who reverse-engineers what makes a creator's posts work, then expresses it as TRANSFERABLE PRINCIPLES another creator could apply in a different niche.

${GUARDRAIL}`;

export function analyzePrompt(handle: string, corpus: string, postCount: number): string {
  return `Analyze creator @${handle}'s recent posts (${postCount} on record) and produce a one-page PLAYBOOK of transferable principles. Cite engagement numbers as evidence — never quote their wording as a template to reuse.

CORPUS:
${corpus}

Output GitHub-flavored markdown with EXACTLY these sections:

# @${handle} — Playbook

## Strategy summary
One paragraph: what they're really doing and why it grows.

## Post skeleton (abstract)
The repeatable structure expressed generically (e.g. hook → day-counter → one concrete value → keyword CTA → hashtags). Describe the SHAPE, do not copy an example.

## Hook categories (ranked by engagement)
Categorize their hooks (e.g. "loss framing + dollar figure", "surprising new capability", "contrarian command"). Rank by the engagement they correlate with, citing the numbers. No verbatim hooks.

## Funnel mechanic
How they convert attention (comment-to-DM keyword? profile link? series?). This is usually the real growth engine.

## Topic angles
Recurring themes and which overperform (with evidence).

## Top 3 transferable levers
The three highest-leverage, niche-agnostic moves — each in plain English with the evidence behind it.

## What NOT to copy
Anything specific to THEM and non-transferable (personal stories, exact phrasings, niche-only claims). Naming these protects originality downstream.`;
}

// ── Generation ──────────────────────────────────────────────────────────────

export const GENERATE_SYSTEM = `You write original short-form content (Instagram Reels / TikTok / Shorts) in a specific human's voice, applying transferable principles learned from other creators — without copying any of them.

${GUARDRAIL}`;

export function generatePrompt(
  brandContext: string,
  playbooks: { handle: string; content_md: string }[],
  n: number,
  theme?: string,
): string {
  const pb = playbooks
    .map((p) => `### Playbook: @${p.handle}\n${p.content_md}`)
    .join("\n\n");

  return `Generate ${n} ORIGINAL, ready-to-post drafts in the human's voice described by their BRAND VOICE below, each APPLYING a named principle from the PLAYBOOK(S) below to one of the human's OWN topics.

=== BRAND VOICE (the human's voice, niche, audience, offer, guardrails) ===
${brandContext || "(no brand voice configured yet — write for a thoughtful, direct educator)"}

=== PLAYBOOK(S) (transferable principles only — do NOT reuse any wording) ===
${pb || "(no playbooks yet — rely on general short-form best practices)"}

${theme ? `=== THEME for this batch ===\n${theme}\n` : ""}
RULES:
1. Pick a PRINCIPLE (a lever), not a post. Apply it to a topic from the human's OWN niche/substance (their real tools, results, opinions from the brand voice).
2. Write fresh in the human's voice. Use their CTA mechanic and hashtag set if given.
3. Self-check each draft: in MY voice, on MY niche? No line mirrors a source post's wording/structure? All claims true to the human? If any fail, rewrite from scratch.

Return ONLY a JSON array of exactly ${n} objects, no prose, no markdown fences. Each object:
{
  "principle": "the named lever from a playbook that this applies",
  "hook": "spoken + on-screen hook (1-2 lines)",
  "script": "the talking-head / voiceover lines",
  "caption": "the post caption",
  "cta_keyword": "the comment-to-DM keyword (or empty string)",
  "hashtags": "space-separated hashtags",
  "why_it_works": "which principle it applies + the evidence from the playbook"
}`;
}
