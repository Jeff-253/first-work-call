import assert from "node:assert/strict";
import { test } from "node:test";
import { harbourHearthSchedule } from "../src/fixtures/harbour-hearth.js";
import { ConversationRelayHub } from "../src/transport/twilio/hub.js";
import type { RelayOutbound } from "../src/transport/twilio/protocol.js";

function tokens(messages: RelayOutbound[]): string[] {
  return messages.filter((message) => message.type === "text").map((message) => message.token);
}

function setup(callSid: string): { type: "setup"; callSid: string } {
  return { type: "setup", callSid };
}

function prompt(text: string, last: boolean, turnState?: "start" | "interim" | "end"): {
  type: "prompt";
  voicePrompt: string;
  last: boolean;
  turnState?: "start" | "interim" | "end";
} {
  return { type: "prompt", voicePrompt: text, last, turnState };
}

test("a complete call speaks the confirmation, recap, and a real player sentence", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  const spoken: string[] = [];
  const turns = [
    setup("CA-success"),
    prompt("Could I change my Saturday shift?", true),
    prompt("Yes, please.", true),
    prompt("Goodbye.", true),
  ];
  let last: RelayOutbound[] = [];
  for (const turn of turns) {
    last = hub.ingest("socket-a", turn);
    spoken.push(...tokens(last));
  }
  const text = spoken.join("\n");
  assert.match(text, /You're confirmed for Sunday 13 December 2026, 10:00–18:00/);
  assert.match(text, /Shift change confirmed/);
  assert.match(text, /You said: Could I change my Saturday shift\?/);
  assert.match(text, /A more natural way to say that is:/);
  assert.equal(last.at(-1)?.type, "end");
  assert.equal(hub.hasCall("CA-success"), false);
});

test("a caller who does not agree hears that no shift change was made", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("socket-b", setup("CA-no"));
  hub.ingest("socket-b", prompt("Could I change my Saturday shift?", true));
  hub.ingest("socket-b", prompt("Maybe. I'll think about it.", true));
  const closing = hub.ingest("socket-b", prompt("Goodbye.", true));
  const spoken = tokens(closing).join("\n");
  assert.match(spoken, /No shift change was made/);
  assert.doesNotMatch(spoken, /You're confirmed|Shift change confirmed/);
  assert.equal(hub.activeCallCount(), 0);
});

test("changing the time keeps only the corrected slot in the spoken recap", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("socket-c", setup("CA-change"));
  hub.ingest("socket-c", prompt("Please move my Saturday shift to Sunday 13 December, 10:00 to 18:00.", true));
  hub.ingest("socket-c", prompt("Yes, I confirm.", true));
  hub.ingest("socket-c", prompt("Sorry, I meant Sunday 13 December, 13:00 to 21:00.", true));
  hub.ingest("socket-c", prompt("Yes, I confirm that corrected time.", true));
  const closing = hub.ingest("socket-c", prompt("Goodbye.", true));
  const spoken = tokens(closing).join("\n");
  assert.match(spoken, /to Sunday 13 December 2026, 13:00–21:00/);
  assert.doesNotMatch(spoken, /10:00–18:00/);
});

test("partial transcripts do not advance the dialogue", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("socket-d", setup("CA-partial"));
  const interim = hub.ingest("socket-d", prompt("Could I change my Saturday shift?", false, "interim"));
  assert.deepEqual(interim, []);
  const started = hub.ingest("socket-d", prompt("Yes, please.", false, "start"));
  assert.deepEqual(started, []);
  const blank = hub.ingest("socket-d", prompt("   ", true));
  assert.deepEqual(blank, []);
  const offer = hub.ingest("socket-d", prompt("Could I change my Saturday shift?", true, "end"));
  assert.match(tokens(offer).join("\n"), /10:00–18:00/);
  assert.doesNotMatch(tokens(offer).join("\n"), /You're confirmed/);
});

test("disconnect removes the call so a later call does not reuse it", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("socket-e", setup("CA-drop"));
  hub.ingest("socket-e", prompt("Could I change my Saturday shift?", true));
  const closing = hub.disconnect("socket-e");
  assert.match(tokens(closing).join("\n"), /No shift change was made/);
  assert.equal(hub.hasCall("CA-drop"), false);
  hub.ingest("socket-f", setup("CA-drop"));
  const again = hub.ingest("socket-f", prompt("Yes, please.", true));
  assert.match(tokens(again).join("\n"), /Which date and time should I book\?|What do you need today|Could I change|still the offer|Does that work/);
  assert.doesNotMatch(tokens(again).join("\n"), /You're confirmed/);
});

test("two concurrent calls do not share confirmation state", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("left", setup("CA-left"));
  hub.ingest("right", setup("CA-right"));
  hub.ingest("left", prompt("Could I change my Saturday shift?", true));
  hub.ingest("left", prompt("Yes, please.", true));
  const right = hub.ingest("right", prompt("Goodbye.", true));
  const spoken = tokens(right).join("\n");
  assert.match(spoken, /No shift change was made/);
  assert.doesNotMatch(spoken, /You're confirmed|Shift change confirmed/);
  assert.equal(hub.hasCall("CA-left"), true);
  assert.equal(hub.hasCall("CA-right"), false);
});
