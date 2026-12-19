/**
 * Weighted weekly-topic randomizer (pure, deterministic given a seed).
 *
 * Effective weight of a topic = pillar.weight × topic.weight, summed over the
 * topics that are enabled and belong to an enabled pillar. Each content slot in
 * the week is an independent weighted draw, optionally avoiding an immediate
 * repeat of the same topic back-to-back.
 *
 * No Date.now()/Math.random() here — callers pass startDate + seed so the same
 * inputs always produce the same plan (unit-testable, reproducible).
 */

export type PlannerPillar = { id: string; weight: number };
export type PlannerTopic = {
  id: string;
  pillar_id: string | null;
  weight: number;
  randomizer_enabled: boolean;
};

export type PlanSlot = {
  /** ISO date (yyyy-mm-dd) of the day this slot falls on. */
  date: string;
  /** 0 = Sunday … 6 = Saturday. */
  dow: number;
  /** Index of the post within its day (0-based). */
  slot: number;
  pillarId: string;
  topicId: string;
};

export type GenerateWeekInput = {
  pillars: PlannerPillar[];
  topics: PlannerTopic[];
  /** Monday (or any) anchor; the week runs 7 days from here. */
  startDate: Date;
  /** Which weekdays produce content — 0 = Sunday … 6 = Saturday. */
  activeDays: number[];
  /** Posts generated per active day. */
  postsPerDay: number;
  /** Seed for reproducible rolls (caller varies it to re-spin). */
  seed: number;
  /** Avoid the same topic twice in a row across the flattened slot sequence. */
  avoidImmediateRepeat?: boolean;
};

/** Small deterministic PRNG (mulberry32) — returns floats in [0, 1). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type WeightedEntry = { pillarId: string; topicId: string; weight: number };

/** Build the effective-weight pool from pillars + topics. Exported for the UI preview. */
export function buildPool(pillars: PlannerPillar[], topics: PlannerTopic[]): WeightedEntry[] {
  const pillarWeight = new Map(pillars.map((p) => [p.id, Math.max(0, p.weight ?? 1)]));
  const pool: WeightedEntry[] = [];
  for (const t of topics) {
    if (!t.randomizer_enabled || !t.pillar_id) continue;
    const pw = pillarWeight.get(t.pillar_id);
    if (pw == null) continue; // topic's pillar isn't in the enabled set
    const w = pw * Math.max(0, t.weight ?? 1);
    if (w > 0) pool.push({ pillarId: t.pillar_id, topicId: t.id, weight: w });
  }
  return pool;
}

function pick(pool: WeightedEntry[], total: number, r: number): WeightedEntry {
  let x = r * total;
  for (const e of pool) {
    x -= e.weight;
    if (x <= 0) return e;
  }
  return pool[pool.length - 1];
}

/**
 * One deterministic weighted draw, re-drawing (bounded) to avoid a given
 * topic. Used for per-slot re-rolls in the planner UI. Returns null on an
 * empty pool.
 */
export function rerollSlot(pool: WeightedEntry[], seed: number, avoidTopicId?: string): WeightedEntry | null {
  if (pool.length === 0) return null;
  const total = pool.reduce((a, e) => a + e.weight, 0);
  const rand = mulberry32(seed);
  let entry = pick(pool, total, rand());
  if (avoidTopicId && pool.length > 1) {
    for (let attempt = 0; attempt < 5 && entry.topicId === avoidTopicId; attempt++) {
      entry = pick(pool, total, rand());
    }
  }
  return entry;
}

/** Generate a week of weighted topic slots. Returns [] if the pool is empty. */
export function generateWeek(input: GenerateWeekInput): PlanSlot[] {
  const { pillars, topics, startDate, activeDays, postsPerDay, seed, avoidImmediateRepeat = true } = input;
  const pool = buildPool(pillars, topics);
  if (pool.length === 0 || postsPerDay < 1) return [];
  const total = pool.reduce((a, e) => a + e.weight, 0);
  const rand = mulberry32(seed);
  const active = new Set(activeDays);

  const slots: PlanSlot[] = [];
  let lastTopic: string | null = null;
  for (let i = 0; i < 7; i++) {
    const day = new Date(startDate);
    day.setDate(day.getDate() + i);
    const dow = day.getDay();
    if (!active.has(dow)) continue;
    for (let s = 0; s < postsPerDay; s++) {
      let entry = pick(pool, total, rand());
      // bounded re-draws to avoid an immediate repeat when the pool allows it
      if (avoidImmediateRepeat && pool.length > 1) {
        for (let attempt = 0; attempt < 5 && entry.topicId === lastTopic; attempt++) {
          entry = pick(pool, total, rand());
        }
      }
      lastTopic = entry.topicId;
      slots.push({ date: isoDate(day), dow, slot: s, pillarId: entry.pillarId, topicId: entry.topicId });
    }
  }
  return slots;
}
