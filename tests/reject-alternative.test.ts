import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCoachingUsesPlayerLine, assertOneQuestionPerTurn, runScript } from "./helpers.js";

test("rejecting the first offer keeps the confirmed alternative", () => {
  const result = runScript("reject-alternative");

  assert.equal(result.outcome.achieved, true);
  assert.equal(result.outcome.finalSlot?.date, "2026-12-13");
  assert.equal(result.outcome.finalSlot?.start, "13:00");
  assert.equal(result.outcome.finalSlot?.end, "21:00");
  assert.ok(result.outcome.discarded.some((slot) => slot.start === "10:00" && slot.end === "18:00"));
  assert.match(result.recap, /to Sunday 13 December 2026, 13:00–21:00\./);
  assert.doesNotMatch(result.recap, /10:00–18:00/);
  assert.ok(
    result.transcript.some((turn) => turn.speaker === "supervisor" && turn.text.includes("10:00–18:00")),
  );
  assert.ok(
    result.transcript.some((turn) => turn.speaker === "supervisor" && turn.text.includes("How about Sunday 13 December 2026, 13:00–21:00")),
  );
  assertCoachingUsesPlayerLine(result);
  assertOneQuestionPerTurn(result);
});
