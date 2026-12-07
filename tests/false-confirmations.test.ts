import assert from "node:assert/strict";
import { test } from "node:test";
import { confirmCurrent, emptyConfirmation, setArrangement, withdrawCurrent } from "../src/domain/confirmation.js";
import { evaluateOutcome } from "../src/domain/outcome.js";
import { getSlot } from "../src/domain/schedule.js";
import { extractTargetDate, parseUtterance } from "../src/dialogue/parse.js";
import type { CallResult } from "../src/dialogue/session.js";
import { harbourHearthSchedule } from "../src/fixtures/harbour-hearth.js";
import { assertOneQuestionPerTurn, runScript } from "./helpers.js";

const SUCCESS = /You're confirmed|I'll update the schedule|Shift change confirmed/;

function assertNoShiftChange(result: CallResult): void {
  assert.equal(result.outcome.achieved, false);
  assert.equal(result.outcome.finalSlot, null);
  assert.match(result.recap, /No shift change was made/);
  assert.doesNotMatch(result.recap, SUCCESS);
}

function assertOfferedTenToSix(result: CallResult): void {
  const offer = result.transcript.find(
    (turn) => turn.speaker === "supervisor" && turn.text.includes("Sunday 13 December 2026, 10:00–18:00"),
  );
  assert.ok(offer, "supervisor should offer Sunday 13 December 2026, 10:00–18:00");
}

function supervisorLinesAfter(result: CallResult, playerSnippet: string): string[] {
  const index = result.transcript.findIndex((turn) => turn.speaker === "player" && turn.text.includes(playerSnippet));
  assert.ok(index >= 0, `missing player line containing: ${playerSnippet}`);
  return result.transcript.slice(index + 1).filter((turn) => turn.speaker === "supervisor").map((turn) => turn.text);
}

test("withdrawing a confirmed slot leaves no shift change", () => {
  const slot = getSlot(harbourHearthSchedule, "sun-13-1000");
  if (!slot) throw new Error("missing Sunday 10:00 slot");
  const confirmed = confirmCurrent(setArrangement(emptyConfirmation(), slot), true);
  assert.equal(evaluateOutcome(confirmed, harbourHearthSchedule).achieved, true);
  const withdrawn = evaluateOutcome(withdrawCurrent(confirmed), harbourHearthSchedule);
  assert.equal(withdrawn.achieved, false);
  assert.equal(withdrawn.finalSlot, null);
});

test("a hedged yes is not confirmation", () => {
  const parsed = parseUtterance("Yes, but I haven't decided yet.");
  assert.equal(parsed.confirm, false);
  assert.equal(parsed.vague, true);

  const result = runScript("hesitation");
  assertOfferedTenToSix(result);
  assertNoShiftChange(result);
  for (const turn of result.transcript) {
    if (turn.speaker === "supervisor") assert.doesNotMatch(turn.text, SUCCESS);
  }
  assertOneQuestionPerTurn(result);
});

test("a spoken date off the roster is not rewritten onto the offer", () => {
  assert.equal(extractTargetDate("Yes, Sunday December 20 from 10 am to 6 pm."), "2026-12-20");

  const result = runScript("off-roster-date");
  assertOfferedTenToSix(result);
  assertNoShiftChange(result);
  const replies = supervisorLinesAfter(result, "December 20");
  assert.ok(replies.length > 0);
  for (const reply of replies) {
    assert.doesNotMatch(reply, SUCCESS);
    assert.doesNotMatch(reply, /13 December/);
  }
  assert.match(replies.join(" "), /20/);
  assert.match(replies.join(" "), /not on the roster|What day and hours|Which date/i);
  assertOneQuestionPerTurn(result);
});

test("a correction to a slot off the roster withdraws the earlier confirmation", () => {
  const result = runScript("correction-off-roster");
  assertOfferedTenToSix(result);
  assertNoShiftChange(result);
  const replies = supervisorLinesAfter(result, "3 to 11");
  assert.ok(replies.length > 0);
  for (const reply of replies) {
    assert.doesNotMatch(reply, SUCCESS);
    assert.doesNotMatch(reply, /10:00–18:00/);
  }
  assert.match(replies.join(" "), /not on the roster|What day and hours|Which date/i);
  assertOneQuestionPerTurn(result);
});
