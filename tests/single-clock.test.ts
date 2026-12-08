import assert from "node:assert/strict";
import { test } from "node:test";
import type { CallResult } from "../src/dialogue/session.js";
import { assertOneQuestionPerTurn, runScript } from "./helpers.js";

const SUCCESS = /You're confirmed|I'll update the schedule|Shift change confirmed/;
const INVENTED_END = /15:00–23:00|15:00-23:00|3 pm to|3:00 pm to/;

function immediateReply(result: CallResult, playerSnippet: string): string {
  const index = result.transcript.findIndex((turn) => turn.speaker === "player" && turn.text.includes(playerSnippet));
  assert.ok(index >= 0, `missing player line containing: ${playerSnippet}`);
  const reply = result.transcript.slice(index + 1).find((turn) => turn.speaker === "supervisor");
  assert.ok(reply, `missing supervisor reply after: ${playerSnippet}`);
  return reply.text;
}

test("a start time without an end time does not confirm the offer", () => {
  const result = runScript("sunday-at-3pm");
  const reply = immediateReply(result, "at 3 pm");
  assert.doesNotMatch(reply, SUCCESS);
  assert.doesNotMatch(reply, /10:00–18:00/);
  assert.doesNotMatch(reply, INVENTED_END);
  assert.match(reply, /end time/i);
  assert.match(reply, /\?/);
  assert.equal(result.outcome.achieved, false);
  assert.equal(result.outcome.finalSlot, null);
  assert.match(result.recap, /No shift change was made/);
  assert.doesNotMatch(result.recap, SUCCESS);
  assert.doesNotMatch(result.recap, INVENTED_END);
  assertOneQuestionPerTurn(result);
});
