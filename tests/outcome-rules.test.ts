import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { confirmCurrent, emptyConfirmation, setArrangement } from "../src/domain/confirmation.js";
import { evaluateOutcome } from "../src/domain/outcome.js";
import { getSlot } from "../src/domain/schedule.js";
import { harbourHearthSchedule } from "../src/fixtures/harbour-hearth.js";

function slot(id: string) {
  const found = getSlot(harbourHearthSchedule, id);
  if (!found) throw new Error(`missing slot ${id}`);
  return found;
}

test("outcome rules ignore a replaced slot and require a new confirmation", () => {
  let state = emptyConfirmation();
  state = setArrangement(state, slot("sun-13-1000"));
  state = confirmCurrent(state, true);
  assert.equal(evaluateOutcome(state, harbourHearthSchedule).achieved, true);

  state = setArrangement(state, slot("sun-13-1300"));
  const corrected = evaluateOutcome(state, harbourHearthSchedule);
  assert.equal(corrected.achieved, false);
  assert.equal(corrected.reason, "not_confirmed");
  assert.equal(corrected.finalSlot, null);
  assert.equal(state.current?.start, "13:00");
  assert.equal(state.current?.end, "21:00");
  assert.ok(state.discarded.some((item) => item.start === "10:00"));

  state = confirmCurrent(state, true);
  const saved = evaluateOutcome(state, harbourHearthSchedule);
  assert.equal(saved.achieved, true);
  assert.equal(saved.finalSlot?.start, "13:00");
  assert.equal(saved.finalSlot?.end, "21:00");
  assert.equal(saved.discarded.some((item) => item.start === "13:00"), false);
});

test("outcome rules reject unclear, unavailable, and unconfirmed arrangements", () => {
  const unavailable = confirmCurrent(setArrangement(emptyConfirmation(), slot("sun-13-0900")), false);
  const unavailableOutcome = evaluateOutcome(unavailable, harbourHearthSchedule);
  assert.equal(unavailableOutcome.achieved, false);
  assert.equal(unavailableOutcome.reason, "unavailable");

  const offered = setArrangement(emptyConfirmation(), slot("sun-13-1300"));
  const unconfirmed = evaluateOutcome(offered, harbourHearthSchedule);
  assert.equal(unconfirmed.achieved, false);
  assert.equal(unconfirmed.reason, "not_confirmed");

  const unclear = evaluateOutcome({ ...emptyConfirmation(), sawUnclearDate: true }, harbourHearthSchedule);
  assert.equal(unclear.achieved, false);
  assert.equal(unclear.reason, "unclear_date");
  assert.equal(unclear.finalSlot, null);
});

test("domain modules do not import dialogue, transport, or Twilio", () => {
  const directory = new URL("../src/domain/", import.meta.url);
  for (const file of readdirSync(directory)) {
    const source = readFileSync(new URL(file, directory), "utf8");
    assert.doesNotMatch(source, /dialogue/);
    assert.doesNotMatch(source, /transport/);
    assert.doesNotMatch(source, /twilio/i);
    assert.doesNotMatch(source, /process\.env/);
  }
});
