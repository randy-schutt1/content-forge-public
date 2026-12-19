import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPostTimeSlots,
  distributePlannerDials,
  parsePlannerDial,
  setPillarDial,
  shufflePlannerDials,
  zeroPlannerDials,
} from "./controls.js";

const pillars = [
  { id: "p1", weight: 2 },
  { id: "p2", weight: 3 },
];

const topics = [
  { id: "t1", pillar_id: "p1", weight: 4, enabled: true },
  { id: "t2", pillar_id: "p1", weight: 2, enabled: true },
  { id: "t3", pillar_id: "p2", weight: 1, enabled: false },
];

test("parsePlannerDial accepts multiplier, percent, and plain number input", () => {
  assert.equal(parsePlannerDial("2.5x", 1), 2.5);
  assert.equal(parsePlannerDial("40%", 1), 2);
  assert.equal(parsePlannerDial("3", 1), 3);
  assert.equal(parsePlannerDial("900%", 1), 5);
  assert.equal(parsePlannerDial("not a number", 1.75), 1.75);
});

test("setPillarDial zeros child topic sliders when the pillar is set to 0x", () => {
  const next = setPillarDial(pillars, topics, "p1", 0);

  assert.equal(next.pillars.find((p) => p.id === "p1")?.weight, 0);
  assert.deepEqual(
    next.topics.filter((t) => t.pillar_id === "p1").map((t) => t.weight),
    [0, 0],
  );
  assert.equal(next.topics.find((t) => t.id === "t3")?.weight, 1);
});

test("bulk actions can zero or evenly distribute all planner dials", () => {
  assert.deepEqual(zeroPlannerDials(pillars, topics).pillars.map((p) => p.weight), [0, 0]);
  assert.deepEqual(zeroPlannerDials(pillars, topics).topics.map((t) => t.weight), [0, 0, 0]);

  const distributed = distributePlannerDials(pillars, topics);
  assert.deepEqual(distributed.pillars.map((p) => p.weight), [1, 1]);
  assert.deepEqual(distributed.topics.map((t) => [t.weight, t.enabled]), [
    [1, true],
    [1, true],
    [1, true],
  ]);
});

test("buildPostTimeSlots keeps one editable time per requested daily post", () => {
  assert.deepEqual(buildPostTimeSlots(3, ["09:00"]), ["09:00", "11:00", "13:00"]);
  assert.deepEqual(buildPostTimeSlots(2, ["08:30", "16:45", "19:00"]), ["08:30", "16:45"]);
});

test("shufflePlannerDials changes percentages and post count deterministically", () => {
  const a = shufflePlannerDials(pillars, topics, 1234);
  const b = shufflePlannerDials(pillars, topics, 1234);

  assert.deepEqual(a, b);
  assert.ok(a.postsPerDay >= 1 && a.postsPerDay <= 10);
  assert.ok(a.pillars.every((p) => p.weight >= 0.5 && p.weight <= 5));
  assert.ok(a.topics.every((t) => t.enabled && t.weight >= 0.5 && t.weight <= 5));
});
