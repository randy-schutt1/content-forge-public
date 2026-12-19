import assert from "node:assert/strict";
import test from "node:test";
import { parseParam, serializeParam, parseState, buildQuery } from "./use-url-state.js";

test("serializeParam omits values at their default (returns null)", () => {
  assert.equal(serializeParam("all", "all"), null);
  assert.equal(serializeParam(1, 1), null);
  assert.equal(serializeParam([], []), null);
  assert.equal(serializeParam(false, false), null);
});

test("serializeParam encodes non-defaults", () => {
  assert.equal(serializeParam("posted", "all"), "posted");
  assert.equal(serializeParam(3, 1), "3");
  assert.equal(serializeParam(["a", "b"], []), "a,b");
  assert.equal(serializeParam(true, false), "1");
});

test("parseParam round-trips each type against its default", () => {
  assert.deepEqual(parseParam("a,b", []), ["a", "b"]);
  assert.deepEqual(parseParam(null, []), []);
  assert.equal(parseParam("3", 1), 3);
  assert.equal(parseParam(null, 1), 1);
  assert.equal(parseParam("1", false), true);
  assert.equal(parseParam(null, false), false);
  assert.equal(parseParam("claude", ""), "claude");
});

test("parseState + buildQuery is a stable round-trip", () => {
  const defaults = { q: "", status: [] as string[], page: 1, fav: false };
  const params = new URLSearchParams("q=claude&status=draft,scheduled&page=2&fav=1");
  const state = parseState(params, defaults);
  assert.deepEqual(state, { q: "claude", status: ["draft", "scheduled"], page: 2, fav: true });
  // Re-serializing yields an equivalent query (order-independent).
  const rebuilt = new URLSearchParams(buildQuery(state, defaults));
  assert.equal(rebuilt.get("q"), "claude");
  assert.equal(rebuilt.get("status"), "draft,scheduled");
  assert.equal(rebuilt.get("page"), "2");
  assert.equal(rebuilt.get("fav"), "1");
});

test("buildQuery drops defaulted keys and preserves unknown params", () => {
  const defaults = { q: "", page: 1 };
  const preserve = new URLSearchParams("new=1");
  const qs = buildQuery({ q: "", page: 1 }, defaults, preserve);
  const parsed = new URLSearchParams(qs);
  assert.equal(parsed.get("q"), null); // default omitted
  assert.equal(parsed.get("page"), null); // default omitted
  assert.equal(parsed.get("new"), "1"); // unknown preserved
});
