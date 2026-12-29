import { UsageGuard } from "../src/transport/twilio/usage.js";
import { CallGate, callerTag, callLimit } from "../src/transport/twilio/gate.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { handleRelayAction, handleVoiceWebhook, acceptRelayHandshake } from "../src/transport/twilio/http.js";
import { computeTwilioSignature } from "../src/transport/twilio/signature.js";

const token = "test-auth-token";
const webhookUrl = "https://example.com/voice";
const socketUrl = "wss://example.com/relay";
const params = { CallSid: "CA" + "1".repeat(32), From: "+15005550100", To: "+15005550199" };

test("the voice webhook rejects a missing or invalid signature", async () => {
  const missing = await handleVoiceWebhook(
    { signature: undefined, publicUrl: webhookUrl, params },
    { gate: makeGate(), authToken: token, websocketUrl: socketUrl },
  );
  assert.equal(missing.status, 403);
  assert.doesNotMatch(missing.body, /ConversationRelay/);

  const forged = await handleVoiceWebhook(
    { signature: "not-a-signature", publicUrl: webhookUrl, params },
    { gate: makeGate(), authToken: token, websocketUrl: socketUrl },
  );
  assert.equal(forged.status, 403);
});

test("a valid signature returns Conversation Relay TwiML without recording", async () => {
  const gate = makeGate();
  const ask = await post(gate, params);
  assert.match(ask.body, /AI English.*real time.*Gather input="dtmf".*Press one.*<Hangup/);
  assert.doesNotMatch(ask.body, /ConversationRelay/);
  const accepted = { ...params, Digits: "1" };
  const signature = computeTwilioSignature(token, webhookUrl, accepted);
  const response = await handleVoiceWebhook(
    { signature, publicUrl: webhookUrl, params: accepted },
    { gate, authToken: token, websocketUrl: socketUrl, actionUrl: "https://example.com/voice/action" },
  );
  assert.equal(response.status, 200);
  assert.match(response.body, /<ConversationRelay url="wss:\/\/example.com\/relay"/);
  assert.match(response.body, /partialPrompts="true"/);
  assert.doesNotMatch(response.body, /<Record|record="/i);
  assert.equal(acceptRelayHandshake(token, computeTwilioSignature(token, socketUrl), socketUrl), true);
  assert.equal(acceptRelayHandshake(token, undefined, socketUrl), false);
});

test("the connect action also rejects an unsigned request", async () => {
  const response = handleRelayAction(
    { signature: undefined, publicUrl: "https://example.com/voice/action", params },
    token,
  );
  assert.equal(response.status, 403);
});

const key = "test".repeat(10);
const tags = callerTag(key, params.From);
const makeGate = () => new CallGate(key, tags, async () => true);
function post(gate: CallGate, data: Record<string, string>) {
  return handleVoiceWebhook({
    publicUrl: webhookUrl, params: data, signature: computeTwilioSignature(token, webhookUrl, data),
  }, { gate, authToken: token, websocketUrl: socketUrl });
}

test("invalid or missing gate settings fail closed", () => {
  assert.throws(() => new CallGate(key, "", async () => true));
  assert.throws(() => new CallGate("", tags, async () => true));
  assert.throws(() => callLimit("bad", token));
});

for (const From of ["anonymous", "", "+15005550102"]) {
  test("reject non-listed caller " + From, async () => {
    assert.match((await post(makeGate(), { ...params, From })).body, /<Reject/);
  });
}

test("pressing 1 requires the same signed caller and pending call", async () => {
  const other = "+15005550103";
  const gate = new CallGate(key, tags + "," + callerTag(key, other), async () => true);
  const ok = { ...params, Digits: "1" };
  assert.match((await post(gate, ok)).body, /Reject/);
  await post(gate, params);
  assert.match((await post(gate, { ...ok, From: other })).body, /Hangup/);
  assert.match((await post(gate, { ...ok, CallSid: "CA" + "3".repeat(32) })).body, /Reject/);
  assert.equal(gate.claim(params.CallSid), 0);
});

test("wrong digit ends the challenge without a REST call", async () => {
  let calls = 0;
  const gate = new CallGate(key, tags, async () => { calls++; return true; });
  await post(gate, params);
  for (const Digits of ["2", "1"]) assert.match((await post(gate, { ...params, Digits })).body, /Hangup/);
  assert.equal(calls, 0);
});

test("limit is fixed at first webhook, claimed once and never refreshed", async () => {
  let now = 100;
  const gate = new CallGate(key, tags, async () => true, () => now);
  await post(gate, params);
  now += 20000;
  await post(gate, params);
  const ok = { ...params, Digits: "1" };
  const results = await Promise.all([post(gate, ok), post(gate, ok)]);
  assert.equal(results.filter(r => r.body.includes("ConversationRelay")).length, 1);
  assert.equal(gate.claim(params.CallSid), 120100);
  assert.equal(gate.claim(params.CallSid), 0);
});

test("late setup cannot enter Relay", async () => {
  let now = 100;
  const gate = new CallGate(key, tags, async () => true, () => now);
  await post(gate, params);
  await post(gate, { ...params, Digits: "1" });
  now += 120000;
  assert.equal(gate.claim(params.CallSid), 0);
});

test("failed or unreachable duration API never starts Relay", async () => {
  for (const cap of [async () => false, async () => { throw new Error(); }]) {
    const gate = new CallGate(key, tags, cap);
    await post(gate, params);
    assert.match((await post(gate, { ...params, Digits: "1" })).body, /Hangup/);
    assert.equal(gate.claim(params.CallSid), 0);
  }
});

test("REST request targets only the existing inbound call, capped at 120 seconds", async () => {
  const account = "AC" + "0".repeat(32);
  const limit = callLimit(account, token, async (url, options) => {
    assert.equal(url, "https://api.twilio.com/2010-04-01/Accounts/" + account + "/Calls/" + params.CallSid + ".json");
    assert.equal(options?.method, "POST");
    assert.equal(options?.redirect, "error");
    assert.equal(String(options?.body), "TimeLimit=120");
    return Response.json({ sid: params.CallSid, account_sid: account, direction: "inbound" });
  });
  assert.equal(await limit(params.CallSid), true);
  assert.equal(await limit("../"), false);
});

import { EventEmitter } from "node:events";
import type { WebSocket } from "ws";
import { bindSocket } from "../src/transport/twilio/socket.js";
import { ConversationRelayHub } from "../src/transport/twilio/hub.js";
import { harbourHearthSchedule } from "../src/fixtures/harbour-hearth.js";

test("socket stops exactly at the original deadline, including consent time", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
  const gate = makeGate();
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  const sent: string[] = [];
  const socket = Object.assign(new EventEmitter(), {
    OPEN: 1, readyState: 1,
    send: (line: string) => sent.push(JSON.parse(line).type),
    close: () => sent.push("closed"),
    terminate: () => sent.push("terminated"),
  });
  await post(gate, params);
  t.mock.timers.tick(10000);
  await post(gate, { ...params, Digits: "1" });
  bindSocket(socket as unknown as WebSocket, gate, hub);
  socket.emit("message", JSON.stringify({ type: "setup", callSid: params.CallSid }));
  t.mock.timers.tick(109999);
  assert.deepEqual(sent, ["text"]);
  t.mock.timers.tick(1);
  assert.deepEqual(sent, ["text", "end", "closed"]);
  assert.equal(hub.activeCallCount(), 0);
});

test("optional relay timing reports real interrupt messages without caller data", async t => {
  const previous = process.env.FWC_RELAY_TIMING;
  process.env.FWC_RELAY_TIMING = "1";
  t.after(() => {
    if (previous === undefined) delete process.env.FWC_RELAY_TIMING;
    else process.env.FWC_RELAY_TIMING = previous;
  });
  const events: string[] = [];
  t.mock.method(console, "info", (line: string) => events.push(line));
  const gate = makeGate();
  await post(gate, params);
  await post(gate, { ...params, Digits: "1" });
  const socket = Object.assign(new EventEmitter(), { send() {}, terminate() {} });
  bindSocket(socket as unknown as WebSocket, gate, new ConversationRelayHub(harbourHearthSchedule));
  socket.emit("message", JSON.stringify({ type: "setup", callSid: params.CallSid }));
  socket.emit("message", JSON.stringify({ type: "interrupt", utteranceUntilInterrupt: "private" }));
  socket.emit("message", JSON.stringify({ type: "prompt", voicePrompt: "private", last: false }));
  socket.emit("close");
  assert.deepEqual(events.map(line => JSON.parse(line).event), ["reply_queued", "relay_interrupt"]);
  for (const line of events) assert.deepEqual(Object.keys(JSON.parse(line)).sort(), ["appMs", "elapsedMs", "event"]);
});

import { judgingWindow } from "../src/transport/twilio/judging.js";
const visitor = { ...params, From: "+15005550102" };
const windowConfig = {
  FWC_JUDGE_CODE: "02718435", FWC_JUDGE_NUMBER: visitor.To, FWC_JUDGE_UNTIL: "2027-02-17T01:00:00Z",
};
const demoWindow = judgingWindow(windowConfig)!;
const now = demoWindow.until - 3600000;
function judgeGate(cap = async () => true, clock = () => now) {
  return new CallGate(key, tags, cap, clock, demoWindow,
    new UsageGuard({ A: 0, R: 0 }, () => {}, () => {}));
}

test("judge requires signed code, separate consent, duration cap and one-time socket claim", async () => {
  let updates = 0;
  const gate = judgeGate(async () => { updates++; return true; });
  assert.match((await post(gate, visitor)).body, /numDigits="8".*demo code/);
  assert.equal(gate.claim(visitor.CallSid), 0);
  const prompt = await post(gate, { ...visitor, Digits: demoWindow.code });
  assert.match(prompt.body, /Press one/);
  assert.ok(!prompt.body.includes(demoWindow.code));
  assert.equal(gate.claim(visitor.CallSid), 0);
  assert.equal(updates, 0);
  assert.match((await post(gate, { ...visitor, Digits: "1" })).body, /ConversationRelay/);
  assert.equal(updates, 1);
  assert.equal(gate.claim(visitor.CallSid), now + 120000);
  assert.equal(gate.claim(visitor.CallSid), 0);
});
test("private callers keep their original consent flow", async () => {
  assert.match((await post(judgeGate(), params)).body, /Press one/);
});
test("wrong or early input cannot skip code or retry a failed call", async () => {
  const gate = judgeGate();
  assert.match((await post(gate, { ...visitor, Digits: demoWindow.code })).body, /Reject/);
  await post(gate, visitor);
  for (const Digits of ["1", demoWindow.code, "1"]) {
    assert.match((await post(gate, { ...visitor, Digits })).body, /Hangup/);
  }
  assert.equal(gate.claim(visitor.CallSid), 0);
});
test("expired window and wrong destination reject visitors", async () => {
  let clock = now;
  const gate = judgeGate(async () => true, () => clock);
  assert.match((await post(gate, { ...visitor, To: params.From })).body, /Reject/);
  await post(gate, visitor);
  await post(gate, { ...visitor, Digits: demoWindow.code });
  clock = demoWindow.until;
  assert.match((await post(gate, { ...visitor, Digits: "1" })).body, /Reject/);
  assert.match((await post(gate, visitor)).body, /Reject/);
});
test("failed duration cap denies judges too", async () => {
  const gate = judgeGate(async () => false);
  await post(gate, visitor);
  await post(gate, { ...visitor, Digits: demoWindow.code });
  assert.match((await post(gate, { ...visitor, Digits: "1" })).body, /Hangup/);
  assert.equal(gate.claim(visitor.CallSid), 0);
});
test("judge mode defaults off and validates complete configuration", () => {
  assert.equal(judgingWindow({}), undefined);
  assert.throws(() => judgingWindow({ FWC_JUDGE_CODE: "1" }));
  assert.throws(() => judgingWindow({ ...windowConfig, FWC_JUDGE_UNTIL: "2027-02-30T00:00:00Z" }));
  assert.throws(() => judgingWindow({ ...windowConfig, FWC_JUDGE_NUMBER: "example" }));
});

test("signed fifth judge call is rejected before the keypad prompt", async () => {
  const gate = judgeGate();
  for (let i = 1; i <= 5; i++) {
    const data = { ...visitor, CallSid: "CA" + String(i).padStart(32, "0") };
    const { body } = await post(gate, data);
    if (i < 5) {
      assert.match(body, /<Gather/);
      assert.match((await post(gate, data)).body, /<Gather/);
    } else {
      assert.match(body, /<Reject/);
      assert.doesNotMatch(body, /Gather|Say|ConversationRelay/);
    }
  }
});
