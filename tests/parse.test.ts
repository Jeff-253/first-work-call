import assert from "node:assert/strict";
import { test } from "node:test";
import { extractTargetDate, parseTimeRange, parseUtterance } from "../src/dialogue/parse.js";

test("time ranges accept 24-hour and spoken clocks", () => {
  assert.deepEqual(parseTimeRange("13:00 to 21:00"), { start: "13:00", end: "21:00" });
  assert.deepEqual(parseTimeRange("09:00 to 17:00"), { start: "09:00", end: "17:00" });
  assert.deepEqual(parseTimeRange("10:00 to 18:00"), { start: "10:00", end: "18:00" });
  assert.deepEqual(parseTimeRange("1 PM to 9 PM"), { start: "13:00", end: "21:00" });
  assert.deepEqual(parseTimeRange("10 AM to 6 PM"), { start: "10:00", end: "18:00" });
  assert.deepEqual(parseTimeRange("9 AM to 5 PM"), { start: "09:00", end: "17:00" });
});

test("moving Saturday to Sunday keeps Sunday as the target date", () => {
  const line = "I want move my Saturday 12 December shift to Sunday 13 December, 13:00 to 21:00.";
  assert.equal(extractTargetDate(line), "2026-12-13");
  assert.deepEqual(parseTimeRange(line), { start: "13:00", end: "21:00" });
  const parsed = parseUtterance(line);
  assert.equal(parsed.confirm, false);
  assert.equal(parsed.correction, false);
  assert.equal(parsed.query?.date, "2026-12-13");
});

test("a bare Saturday mention is not a new target date", () => {
  assert.equal(extractTargetDate("I need to change my Saturday shift."), null);
  const parsed = parseUtterance("Yes, I confirm the change.");
  assert.equal(parsed.confirm, true);
  assert.equal(parsed.query, null);
});
