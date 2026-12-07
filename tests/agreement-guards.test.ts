import assert from "node:assert/strict";
import { test } from "node:test";
import type { CallResult } from "../src/dialogue/session.js";
import { assertOneQuestionPerTurn, runScript } from "./helpers.js";

const SUCCESS = /You're confirmed|I'll update the schedule|Shift change confirmed/;

function assertNoShiftChange(result: CallResult): void {
  assert.equal(result.outcome.achieved, false);
  assert.equal(result.outcome.finalSlot, null);
  assert.match(result.recap, /No shift change was made/);
  assert.doesNotMatch(result.recap, SUCCESS);
}

function immediateReply(result: CallResult, playerSnippet: string): string {
  const index = result.transcript.findIndex((turn) => turn.speaker === "player" && turn.text.includes(playerSnippet));
  assert.ok(index >= 0, `missing player line containing: ${playerSnippet}`);
  const reply = result.transcript.slice(index + 1).find((turn) => turn.speaker === "supervisor");
  assert.ok(reply, `missing supervisor reply after: ${playerSnippet}`);
  return reply.text;
}

test("an unambiguous yes please confirms the offered slot", () => {
  const result = runScript("yes-please");
  assert.equal(result.outcome.achieved, true);
  assert.equal(result.outcome.finalSlot?.date, "2026-12-13");
  assert.equal(result.outcome.finalSlot?.start, "10:00");
  assert.equal(result.outcome.finalSlot?.end, "18:00");
  assert.match(immediateReply(result, "Yes, please"), /You're confirmed for Sunday 13 December 2026, 10:00–18:00/);
  assert.match(result.recap, /Shift change confirmed/);
  assert.match(result.recap, /to Sunday 13 December 2026, 10:00–18:00/);
  assertOneQuestionPerTurn(result);
});

test("yes with don't know is hesitation, not a confirmed shift", () => {
  const result = runScript("hesitation-dont-know");
  const reply = immediateReply(result, "don't know yet");
  assert.doesNotMatch(reply, SUCCESS);
  assertNoShiftChange(result);
  assertOneQuestionPerTurn(result);
});

test("a conditional yes is not a confirmed shift", () => {
  const result = runScript("conditional-yes");
  const reply = immediateReply(result, "if I can get a ride");
  assert.doesNotMatch(reply, SUCCESS);
  assertNoShiftChange(result);
  assertOneQuestionPerTurn(result);
});

test("a different date after yes does not confirm the offered 13th", () => {
  const result = runScript("instead-date");
  const reply = immediateReply(result, "December 20");
  assert.doesNotMatch(reply, SUCCESS);
  assert.doesNotMatch(reply, /13 December/);
  assert.match(reply, /20/);
  assert.match(reply, /not on the roster|What day and hours|Which date|What time/i);
  assertNoShiftChange(result);
  assertOneQuestionPerTurn(result);
});
