/**
 * Brand views (pillar-based, no brand entity). The workspace hosts two brands
 * — BrightWave (tech/AI) and Deen & the Future (Islamic) — separated only by
 * pillars. Rather than hardcode environment-specific pillar ids, a pillar is
 * classified into a brand by its name, so the same logic works against seed
 * (pil_islam) and live (UUID) data alike.
 */

export type Brand = "brightwave" | "deen";

export const BRAND_META: Record<Brand, { label: string }> = {
  brightwave: { label: "BrightWave" },
  deen: { label: "Deen & the Future" },
};

const DEEN_KEYWORDS = ["islam", "deen", "hadith", "qur", "quran", "seerah", "aqeedah", "ummah", "prophet", "revelation", "akhirah", "comparative religion"];

/** True when a pillar name reads as Islamic-brand content. */
export function isDeenPillar(name: string): boolean {
  const n = name.toLowerCase();
  return DEEN_KEYWORDS.some((k) => n.includes(k));
}

/** Pillar ids belonging to a brand, given the pillar name lookup. */
export function pillarIdsForBrand(
  pillars: { id: string; label: string }[],
  brand: Brand,
): string[] {
  return pillars.filter((p) => (brand === "deen" ? isDeenPillar(p.label) : !isDeenPillar(p.label))).map((p) => p.id);
}
