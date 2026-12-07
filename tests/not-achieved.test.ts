import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCoachingUsesPlayerLine, assertOneQuestionPerTurn, runScript } from "./helpers.js";

test("an unclear date does not change the shift", () => {
  const result = runScript("unclear");

  assert.equal(result.outcome.achieved, false);
  assert.equal(result.outcome.reason, "unclear_date");
  assert.equal(result.outcome.finalSlot, null);
  assert.match(result.recap, /No shift change was made/);
  assert.match(result.recap, /not clear/);
  assert.match(result.recap, /Saturday 12 December 2026, 09:00–17:00/);
  assert.doesNotMatch(result.recap, /Shift change confirmed/);
  assertCoachingUsesPlayerLine(result);
  assertOneQuestionPerTurn(result);
});

test("confirming an unavailable slot does not change the shift", () => {
  const result = runScript("unavailable");

  assert.equal(result.outcome.achieved, false);
  assert.equal(result.outcome.reason, "unavailable");
  assert.equal(result.outcome.finalSlot, null);
  assert.match(result.recap, /No shift change was made/);
  assert.match(result.recap, /not available/);
  assert.match(result.recap, /still scheduled for Saturday 12 December 2026, 09:00–17:00/);
  assert.doesNotMatch(result.recap, /Shift change confirmed/);
  assert.doesNotMatch(result.recap, /Sunday 13 December 2026, 09:00–17:00/);
  assertCoachingUsesPlayerLine(result);
  assertOneQuestionPerTurn(result);
});

test("a shift stays unchanged when the player never explicitly agrees", () => {
  const result = runScript("not-confirmed");

  assert.equal(result.outcome.achieved, false);
  assert.equal(result.outcome.reason, "not_confirmed");
  assert.equal(result.outcome.finalSlot, null);
  assert.equal(result.pending?.start, "10:00");
  assert.match(result.recap, /No shift change was made/);
  assert.match(result.recap, /did not explicitly confirm/);
  assert.doesNotMatch(result.recap, /Shift change confirmed/);
  assert.doesNotMatch(result.recap, /13:00–21:00/);
  assertCoachingUsesPlayerLine(result);
  assertOneQuestionPerTurn(result);
});
