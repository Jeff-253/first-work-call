import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCoachingUsesPlayerLine, assertOneQuestionPerTurn, runScript } from "./helpers.js";

test("happy path moves Saturday to Sunday afternoon", () => {
  const result = runScript("happy-path");

  assert.equal(result.outcome.achieved, true);
  assert.equal(result.outcome.reason, null);
  assert.equal(result.outcome.finalSlot?.date, "2026-12-13");
  assert.equal(result.outcome.finalSlot?.start, "13:00");
  assert.equal(result.outcome.finalSlot?.end, "21:00");
  assert.equal(result.outcome.discarded.length, 0);
  assert.match(
    result.recap,
    /Shift change confirmed\. Your shift moves from Saturday 12 December 2026, 09:00–17:00 to Sunday 13 December 2026, 13:00–21:00\./,
  );
  assert.doesNotMatch(result.recap, /No shift change was made/);
  assertCoachingUsesPlayerLine(result);
  assert.match(result.coaching.original, /I want move/);
  assert.match(result.coaching.suggestion, /I'd like to move/);
  assertOneQuestionPerTurn(result);
});
