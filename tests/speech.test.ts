import assert from "node:assert/strict";
import { test } from "node:test";
import { harbourHearthSchedule as schedule } from "../src/fixtures/harbour-hearth.js";
import { speakRoster, spokenTimes } from "../src/transport/twilio/speech.js";

test("phone times include noon, midnight and non-zero minutes", () => {
  assert.equal(spokenTimes("00:00–12:00, 13:05–21:30"), "12 AM to 12 PM, 1:05 PM to 9:30 PM");
});

test("a roster with two Sundays keeps the dates distinct", () => {
  const sunday = schedule.slots[1];
  const next = { ...sunday, date: "2026-12-20", dateLabel: "Sunday 20 December 2026", id: "later" };
  const roster = { ...schedule, slots: [...schedule.slots, next] };
  assert.equal(speakRoster("Sunday 13 December 2026, 09:00–17:00", roster),
    "Sunday 13 December 2026 from 9 AM to 5 PM");
});
