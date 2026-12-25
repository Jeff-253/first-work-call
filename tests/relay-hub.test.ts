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
  assert.match(text, /You're confirmed for Sunday from 10 AM to 6 PM/);
  assert.match(text, /Shift change confirmed/);
  assert.match(text, /You said: Could I change my Saturday shift\?/);
  assert.match(text, /Would it be possible to switch my Saturday shift to Sunday/);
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
  assert.match(spoken, /scheduled for Sunday from 1 PM to 9 PM/);
  assert.doesNotMatch(spoken, /10 AM to 6 PM/);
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
  assert.match(tokens(offer).join("\n"), /10 AM to 6 PM/);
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

function offeredCall() {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  const greeting = hub.ingest("a", setup("CA-a"));
  const offer = hub.ingest("a", prompt("Could I change my Saturday shift?", true));
  assert.match(tokens(offer)[0], /10 AM to 6 PM/);
  return { hub, greeting, offer };
}

function finishCall(hub: ConversationRelayHub, changed: boolean) {
  const closing = hub.ingest("a", prompt("Goodbye.", true));
  assert.deepEqual(closing.at(-1), { type: "end", handoffData: JSON.stringify({ shiftChange: changed }) });
  assert.equal(hub.hasCall("CA-a"), false);
  return tokens(closing).join(" ");
}

test("greeting and offer allow barge-in, terminal speech does not", () => {
  const { hub, greeting, offer } = offeredCall();
  for (const msg of [...greeting, ...offer]) assert.ok(msg.type === "text" && msg.interruptible);
  for (const msg of hub.ingest("a", prompt("Goodbye.", true))) {
    if (msg.type === "text") assert.equal(msg.interruptible, false);
  }
});

test("interrupt metadata and partial words cannot accept a cut-off offer", () => {
  const { hub } = offeredCall();
  for (const event of [
    { type: "interrupt", utteranceUntilInterrupt: "Yes, please" },
    { type: "interrupt" }, prompt("Yes", false), prompt("Yes", true, "interim"), prompt(" ", true),
  ]) assert.deepEqual(hub.ingest("a", event), []);
  const repeat = tokens(hub.ingest("a", prompt("Yes", true)))[0];
  assert.match(repeat, /10 AM to 6 PM.*confirm.*\?/);
  finishCall(hub, false);
});

test("a fresh yes after the repeated offer can confirm", () => {
  const { hub } = offeredCall();
  hub.ingest("a", { type: "interrupt" });
  hub.ingest("a", prompt("Yes", true));
  hub.ingest("a", prompt("Yes, please", true));
  finishCall(hub, true);
});

test("interrupt state never crosses calls", () => {
  const { hub } = offeredCall();
  hub.ingest("b", setup("CA-b"));
  hub.ingest("b", { type: "interrupt" });
  hub.ingest("a", prompt("Yes", true));
  finishCall(hub, true);
});

for (const interrupted of [false, true]) {
  for (const confirmed of [false, true]) {
    test(`counteroffer interrupted=${interrupted}, later consent=${confirmed}`, () => {
      const { hub } = offeredCall();
      if (interrupted) hub.ingest("a", { type: "interrupt" });
      const reply = tokens(hub.ingest("a", prompt("Yes, Sunday 1 pm to 9 pm", true)))[0];
      assert.match(reply, /1 PM to 9 PM.*confirm.*\?/);
      if (confirmed) hub.ingest("a", prompt("Yes, please", true));
      const recap = finishCall(hub, confirmed);
      if (confirmed) assert.match(recap, /Shift change confirmed.*1 PM to 9 PM/);
      else assert.match(recap, /No shift change/);
    });
  }
}

for (const correction of ["Wait!", "Actually", "Yes, Sunday at 3 pm", "Yes, 1 pm to 9 pm",
  "Yes, Sunday 3 pm to 9 pm", "Yes, Sunday 9 am to 5 pm"]) {
  test(`no stale acceptance after: ${correction}`, () => {
    const { hub } = offeredCall();
    hub.ingest("a", prompt("Yes", true));
    hub.ingest("a", { type: "interrupt" });
    hub.ingest("a", prompt(correction, true));
    hub.ingest("a", prompt("Yes", true));
    finishCall(hub, false);
  });
}

for (const ambiguous of ["Yes, Monday", "Yes, one to nine", "Yes, at 3", "Yes, later"]) {
  test(`clarify unresolved schedule: ${ambiguous}`, () => {
    const { hub } = offeredCall();
    const reply = tokens(hub.ingest("a", prompt(ambiguous, true)))[0];
    assert.match(reply, /\?$/);
    hub.ingest("a", prompt("Yes", true));
    finishCall(hub, false);
  });
}

test("fourth call: interrupt, correct, confirm, and teach a different request", () => {
  const { hub, offer } = offeredCall();
  assert.equal(tokens(offer)[0], "I've got an opening on Sunday from 10 AM to 6 PM. Would that work for you?");
  hub.ingest("a", { type: "interrupt" });
  const readback = tokens(hub.ingest("a", prompt("Yes, Sunday 1 PM to 9 PM.", true)));
  assert.deepEqual(readback, ["Got it. Sunday from 1 PM to 9 PM. Can you confirm that?"]);
  const booked = tokens(hub.ingest("a", prompt("Yes, please.", true)));
  assert.deepEqual(booked, ["You're confirmed for Sunday from 1 PM to 9 PM."]);
  const closing = finishCall(hub, true);
  assert.match(closing, /Sunday from 1 PM to 9 PM instead of Saturday/);
  assert.match(closing, /Would it be possible to switch my Saturday shift to Sunday\?/);
  assert.equal(closing.match(/Could I change my Saturday shift/gi)?.length, 1);
  assert.doesNotMatch(closing, /2026|13:00|21:00|10 AM/);
});

test("an unconfirmed call never teaches Sunday as an agreed destination", () => {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  hub.ingest("a", setup("CA-example"));
  hub.ingest("a", prompt("could i change my saturday shift", true));
  const closing = finishCall(hub, false);
  assert.match(closing, /Would it be possible to switch my Saturday shift\?/);
  assert.match(closing, /Saturday from 9 AM to 5 PM/);
  assert.doesNotMatch(closing, /to Sunday/);
});
