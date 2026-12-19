import assert from "node:assert/strict";
import test from "node:test";
import { buildClearCalendarUpdate } from "./clear.js";

test("buildClearCalendarUpdate targets only scheduled non-archived content", () => {
  const result = buildClearCalendarUpdate([
    { id: "scheduled", scheduled_at: "2026-07-07T09:00:00.000Z", archived_at: null, deleted_at: null },
    { id: "draft", scheduled_at: null, archived_at: null, deleted_at: null },
    { id: "archived", scheduled_at: "2026-07-08T09:00:00.000Z", archived_at: "2026-07-01T00:00:00.000Z", deleted_at: null },
    { id: "deleted", scheduled_at: "2026-07-09T09:00:00.000Z", archived_at: null, deleted_at: "2026-07-01T00:00:00.000Z" },
  ]);

  assert.deepEqual(result.ids, ["scheduled"]);
  assert.deepEqual(result.patch, {
    scheduled_at: null,
    day_number: null,
    status: "idea",
  });
});
