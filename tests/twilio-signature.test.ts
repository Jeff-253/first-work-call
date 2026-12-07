import assert from "node:assert/strict";
import { test } from "node:test";
import { handleRelayAction, handleVoiceWebhook, acceptRelayHandshake } from "../src/transport/twilio/http.js";
import { computeTwilioSignature } from "../src/transport/twilio/signature.js";

const token = "test-auth-token";
const webhookUrl = "https://example.com/voice";
const socketUrl = "wss://example.com/relay";
const params = { CallSid: "CA111", From: "+15005550100", To: "+15005550199" };

test("the voice webhook rejects a missing or invalid signature", () => {
  const missing = handleVoiceWebhook(
    { signature: undefined, publicUrl: webhookUrl, params },
    { authToken: token, websocketUrl: socketUrl },
  );
  assert.equal(missing.status, 403);
  assert.doesNotMatch(missing.body, /ConversationRelay/);

  const forged = handleVoiceWebhook(
    { signature: "not-a-signature", publicUrl: webhookUrl, params },
    { authToken: token, websocketUrl: socketUrl },
  );
  assert.equal(forged.status, 403);
});

test("a valid signature returns Conversation Relay TwiML without recording", () => {
  const signature = computeTwilioSignature(token, webhookUrl, params);
  const response = handleVoiceWebhook(
    { signature, publicUrl: webhookUrl, params },
    { authToken: token, websocketUrl: socketUrl, actionUrl: "https://example.com/voice/action" },
  );
  assert.equal(response.status, 200);
  assert.match(response.body, /<ConversationRelay url="wss:\/\/example.com\/relay"/);
  assert.match(response.body, /partialPrompts="true"/);
  assert.doesNotMatch(response.body, /<Record|record="/i);
  assert.equal(acceptRelayHandshake(token, computeTwilioSignature(token, socketUrl), socketUrl), true);
  assert.equal(acceptRelayHandshake(token, undefined, socketUrl), false);
});

test("the connect action also rejects an unsigned request", () => {
  const response = handleRelayAction(
    { signature: undefined, publicUrl: "https://example.com/voice/action", params },
    token,
  );
  assert.equal(response.status, 403);
});
