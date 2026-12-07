import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCoachingUsesPlayerLine, assertOneQuestionPerTurn, startScript } from "./helpers.js";

test("a later correction replaces the earlier date and time", () => {
  const { adapter, lines } = startScript("correction");
  const [wrong, confirmWrong, correction, confirmRight, goodbye] = lines;
  if (!wrong || !confirmWrong || !correction || !confirmRight || !goodbye) {
    throw new Error("correction script is incomplete");
  }

  adapter.playerSays(wrong);
  adapter.playerSays(confirmWrong);
  adapter.playerSays(correction);

  const midway = adapter.preview();
  assert.equal(midway.outcome.achieved, false);
  assert.equal(midway.outcome.reason, "not_confirmed");
  assert.equal(midway.outcome.finalSlot, null);
  assert.equal(midway.pending?.date, "2026-12-13");
  assert.equal(midway.pending?.start, "13:00");
  assert.equal(midway.pending?.end, "21:00");
  assert.ok(midway.outcome.discarded.some((slot) => slot.start === "10:00" && slot.end === "18:00"));
  assert.equal(midway.outcome.discarded.some((slot) => slot.start === "13:00"), false);

  adapter.playerSays(confirmRight);
  adapter.playerSays(goodbye);
  const result = adapter.finish();

  assert.equal(result.outcome.achieved, true);
  assert.equal(result.outcome.finalSlot?.date, "2026-12-13");
  assert.equal(result.outcome.finalSlot?.start, "13:00");
  assert.equal(result.outcome.finalSlot?.end, "21:00");
  assert.equal(result.outcome.finalSlot?.timeLabel, "13:00–21:00");
  assert.ok(result.outcome.discarded.some((slot) => slot.start === "10:00" && slot.end === "18:00"));
  assert.equal(result.outcome.discarded.some((slot) => slot.start === "13:00"), false);
  assert.match(result.recap, /to Sunday 13 December 2026, 13:00–21:00\./);
  assert.doesNotMatch(result.recap, /10:00–18:00/);
  assertCoachingUsesPlayerLine(result);
  assert.match(result.coaching.original, /^Sorry, I meant Sunday 13 December, 13:00 to 21:00\.$/);
  assertOneQuestionPerTurn(result);
});
