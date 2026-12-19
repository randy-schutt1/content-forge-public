// Anti-plagiarism guard. The generation PROMPT already forbids copying; this is a
// deterministic backstop that catches a draft mirroring a specific source post's
// wording, so we can regenerate it. Principles are fine to reuse — wording is not.
// Ported from the Copycat system (apps/Copycat system → lib/similarity.ts).

function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function trigrams(ws: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + 2 < ws.length; i++) out.add(`${ws[i]} ${ws[i + 1]} ${ws[i + 2]}`);
  return out;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Longest run of consecutive shared words between two word arrays. */
function longestSharedRun(a: string[], b: string[]): number {
  const bset = b.join(" ");
  let best = 0;
  for (let i = 0; i < a.length; i++) {
    for (let len = a.length - i; len > best; len--) {
      const run = a.slice(i, i + len).join(" ");
      if (bset.includes(run)) {
        best = Math.max(best, len);
        break;
      }
    }
  }
  return best;
}

export interface SimilarityHit {
  jaccard: number;
  sharedRun: number;
  source: string;
}

/**
 * Returns the worst match if the draft text is too close to any source text.
 * Thresholds: trigram Jaccard ≥ 0.45, or a verbatim shared run ≥ 7 words.
 */
export function findMirror(draftText: string, sources: string[]): SimilarityHit | null {
  const dw = words(draftText);
  if (dw.length < 5) return null;
  const dt = trigrams(dw);
  let worst: SimilarityHit | null = null;
  for (const src of sources) {
    const sw = words(src);
    if (sw.length < 5) continue;
    const j = jaccard(dt, trigrams(sw));
    const run = longestSharedRun(dw, sw);
    if (j >= 0.45 || run >= 7) {
      if (!worst || j > worst.jaccard || run > worst.sharedRun) {
        worst = { jaccard: +j.toFixed(2), sharedRun: run, source: src.slice(0, 120) };
      }
    }
  }
  return worst;
}
