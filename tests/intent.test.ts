import { test } from "node:test";
import assert from "node:assert/strict";
import { predictIntent } from "../src/dialogue/intent.js";
import { ConversationRelayHub } from "../src/transport/twilio/hub.js";
import { harbourHearthSchedule } from "../src/fixtures/harbour-hearth.js";

test("held-out paraphrases and low-evidence input", () => {
  assert.equal(predictIntent("My working hours clash with school"), "reschedule");
  assert.equal(predictIntent("Please say those times again"), "repeat");
  assert.equal(predictIntent("Help me phrase my request in English"), "coach");
  assert.equal(predictIntent("Orange bicycle"), "other");
  assert.equal(predictIntent("shift shift shift"), "other");
});

test("Relay uses local model, then explicit confirmation after a new time", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("a", { type: "setup", callSid: "one" });
  function say(voicePrompt: string) {
    const [m] = hub.ingest("a", { type: "prompt", voicePrompt, last: true });
    assert.ok(m.type === "text");
    return m.token;
  }
  assert.match(say("Help me phrase my request in English"), /Try saying/);
  assert.match(say("I have a scheduling conflict at work"), /10 AM to 6 PM/);
  hub.ingest("a", { type: "interrupt" });
  assert.match(say("Please say those times again"), /10 AM to 6 PM/);
  assert.match(say("Yes, Sunday 1 PM to 9 PM"), /1 PM to 9 PM.*confirm/);
  assert.match(say("Could you repeat those hours"), /1 PM to 9 PM.*confirm/);
  assert.match(say("Yes, please"), /confirmed.*1 PM to 9 PM/);
});

test("spoken hours require fresh consent while ambiguous hours remain unresolved", () => {
  for (const hours of ["one p.m. to nine p.m.", "one PM to nine PM", "one p m to nine p m", "one to nine"]) {
    const hub = new ConversationRelayHub(harbourHearthSchedule);
    hub.ingest("a", { type: "setup", callSid: "call" });
    const turn = (voicePrompt: string) => hub.ingest("a", { type: "prompt", voicePrompt, last: true });
    turn("Could I change my Saturday shift?");
    hub.ingest("a", { type: "interrupt" });
    const [response] = turn("Yes, Sunday " + hours);
    assert.ok(response.type === "text");
    assert.doesNotMatch(response.token, /confirmed/);
    if (hours !== "one to nine") assert.match(response.token, /1 PM to 9 PM.*confirm/);
    else assert.doesNotMatch(response.token, /1 PM to 9 PM/);
  }
});
