import assert from "node:assert/strict";
import test from "node:test";
import { buildPool, generateWeek, rerollSlot, type PlannerPillar, type PlannerTopic } from "./randomize.js";

const pillars: PlannerPillar[] = [
  { id: "p_tech", weight: 3 },
  { id: "p_islam", weight: 2 },
];
const topics: PlannerTopic[] = [
  { id: "t_ai", pillar_id: "p_tech", weight: 2, randomizer_enabled: true },
  { id: "t_chips", pillar_id: "p_tech", weight: 1, randomizer_enabled: true },
  { id: "t_hadith", pillar_id: "p_islam", weight: 1, randomizer_enabled: true },
  { id: "t_off", pillar_id: "p_islam", weight: 1, randomizer_enabled: false }, // disabled
  { id: "t_orphan", pillar_id: null, weight: 5, randomizer_enabled: true }, // no pillar
];

const baseInput = {
  pillars,
  topics,
  startDate: new Date("2026-07-13T00:00:00"), // Monday
  activeDays: [1, 2, 3, 4, 5],
  postsPerDay: 1,
  seed: 42,
};

test("buildPool multiplies pillar×topic weight and excludes disabled/orphan topics", () => {
  const pool = buildPool(pillars, topics);
  const ids = pool.map((e) => e.topicId).sort();
  assert.deepEqual(ids, ["t_ai", "t_chips", "t_hadith"]);
  assert.equal(pool.find((e) => e.topicId === "t_ai")!.weight, 6); // 3×2
  assert.equal(pool.find((e) => e.topicId === "t_chips")!.weight, 3); // 3×1
  assert.equal(pool.find((e) => e.topicId === "t_hadith")!.weight, 2); // 2×1
});

test("generateWeek is deterministic for a given seed", () => {
  const a = generateWeek(baseInput);
  const b = generateWeek(baseInput);
  assert.deepEqual(a, b);
});

test("generateWeek honors activeDays and postsPerDay", () => {
  const slots = generateWeek({ ...baseInput, activeDays: [1, 3], postsPerDay: 2 });
  assert.equal(slots.length, 4); // 2 days × 2 posts
  const dows = [...new Set(slots.map((s) => s.dow))].sort();
  assert.deepEqual(dows, [1, 3]);
});

test("generateWeek returns [] on an empty pool or postsPerDay < 1", () => {
  assert.deepEqual(generateWeek({ ...baseInput, topics: [] }), []);
  assert.deepEqual(generateWeek({ ...baseInput, postsPerDay: 0 }), []);
});

test("generateWeek only draws topics from the valid pool", () => {
  const valid = new Set(buildPool(pillars, topics).map((e) => e.topicId));
  for (const s of generateWeek(baseInput)) assert.ok(valid.has(s.topicId));
});

test("weighted distribution favors heavier topics over many draws", () => {
  // Aggregate across seeds so the law of large numbers holds (a single seed can be an outlier).
  const counts: Record<string, number> = {};
  for (let seed = 0; seed < 10; seed++) {
    for (const s of generateWeek({ ...baseInput, activeDays: [0, 1, 2, 3, 4, 5, 6], postsPerDay: 6, seed })) {
      counts[s.topicId] = (counts[s.topicId] ?? 0) + 1;
    }
  }
  // t_ai (weight 6) should be picked more than t_hadith (weight 2).
  assert.ok((counts["t_ai"] ?? 0) > (counts["t_hadith"] ?? 0), JSON.stringify(counts));
});

test("rerollSlot is best-effort avoidance and always returns a pool member", () => {
  const pool = buildPool(pillars, topics);
  const valid = new Set(pool.map((e) => e.topicId));
  let avoidedHits = 0;
  for (let seed = 0; seed < 200; seed++) {
    const entry = rerollSlot(pool, seed, "t_ai");
    assert.ok(entry && valid.has(entry.topicId)); // never returns outside the pool
    if (entry.topicId === "t_ai") avoidedHits++;
  }
  // Bounded (≤5) re-draws avoid the topic the vast majority of the time, but not always.
  assert.ok(avoidedHits < 40, `avoided topic slipped through too often: ${avoidedHits}/200`);
});

test("rerollSlot returns null on an empty pool", () => {
  assert.equal(rerollSlot([], 1, undefined), null);
});
