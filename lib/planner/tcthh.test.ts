import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPlannerDates,
  deriveTcthhPlannerSource,
  generateDailyTcthhSlots,
} from "./tcthh.js";

test("deriveTcthhPlannerSource builds toggle topics from curriculum ideas and tagged content items", () => {
  const source = deriveTcthhPlannerSource(
    [
      {
        id: "idea-1",
        title: "Begin With Allah",
        source: "curriculum",
        series_lane: "Aqeedah",
        subtopic_type: "Foundation",
        suggested_format: "Short teaching",
        tags: ["curriculum"],
      },
    ],
    [
      {
        id: "content-1",
        title: "The First Revelation",
        content_type: "short",
        tags: ["tcthh", "revelation"],
      },
    ],
  );

  assert.equal(source.items.length, 2);
  assert.ok(source.topics.some((topic) => topic.key === "lane:Aqeedah" && topic.count === 1));
  assert.ok(source.topics.some((topic) => topic.key === "subtopic:Foundation" && topic.count === 1));
  assert.ok(source.topics.some((topic) => topic.key === "tag:revelation" && topic.count === 1));
  assert.ok(source.topics.some((topic) => topic.key === "type:short" && topic.count === 1));
});

test("generateDailyTcthhSlots creates at least one TCTHH slot for each active day", () => {
  const dates = buildPlannerDates("2026-07-06", [1, 3, 5], 1);
  const source = deriveTcthhPlannerSource(
    [
      { id: "idea-1", title: "A", source: "curriculum", series_lane: "Aqeedah", tags: ["curriculum"] },
      { id: "idea-2", title: "B", source: "curriculum", series_lane: "Aqeedah", tags: ["curriculum"] },
    ],
    [],
  );

  const slots = generateDailyTcthhSlots({
    dates,
    items: source.items,
    selectedTopicKeys: ["lane:Aqeedah"],
    seed: 42,
  });

  assert.deepEqual(slots.map((slot) => slot.date), ["2026-07-06", "2026-07-08", "2026-07-10"]);
  assert.ok(slots.every((slot) => slot.slot === 0));
  assert.equal(new Set(slots.map((slot) => slot.item.id)).size, 2);
});

test("generateDailyTcthhSlots returns no slots when no selected topic has matching items", () => {
  const dates = buildPlannerDates("2026-07-06", [1], 1);
  const source = deriveTcthhPlannerSource(
    [{ id: "idea-1", title: "A", source: "curriculum", series_lane: "Aqeedah", tags: ["curriculum"] }],
    [],
  );

  const slots = generateDailyTcthhSlots({
    dates,
    items: source.items,
    selectedTopicKeys: ["lane:Seerah"],
    seed: 42,
  });

  assert.deepEqual(slots, []);
});
