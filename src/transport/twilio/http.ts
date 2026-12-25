import type { CallGate } from "./gate.js";
import { conversationRelayTwiml, emptyTwiml } from "./twiml.js";
import { isValidTwilioSignature } from "./signature.js";

export interface VoiceHttpRequest {
  signature: string | undefined;
  /** Public URL Twilio signed. It must match the console Voice URL exactly. */
  publicUrl: string;
  params: Readonly<Record<string, string>>;
}

export interface VoiceHttpResponse {
  status: number;
  contentType: string;
  body: string;
}

export interface VoiceHttpConfig {
  authToken: string;
  websocketUrl: string;
  actionUrl?: string;
  gate: CallGate;
}

/**
 * Production inbound Voice webhook. Unsigned and invalid signatures are rejected.
 */
export async function handleVoiceWebhook(request: VoiceHttpRequest, config: VoiceHttpConfig): Promise<VoiceHttpResponse> {
  if (!isValidTwilioSignature(config.authToken, request.signature, request.publicUrl, request.params)) {
    return { status: 403, contentType: "text/plain; charset=utf-8", body: "Invalid Twilio signature" };
  }
  const { From, CallSid, Digits } = request.params;
  const decision = await config.gate.decide(CallSid ?? "", From ?? "", Digits, request.params.To);
  const xml = (body: string) => ({ status: 200, contentType: "text/xml; charset=utf-8", body });
  if (decision === "reject") return xml('<Response><Reject reason="rejected"/></Response>');
  if (decision === "hangup") return xml("<Response><Hangup/></Response>");
  if (decision === "code") {
    return xml('<Response><Gather input="dtmf" numDigits="8" method="POST" timeout="10" finishOnKey="">' +
      '<Say>Welcome to First Work Call. Enter your eight digit demo code.</Say></Gather><Hangup/></Response>');
  }
  if (decision === "ask") {
    // Without an action URL, Gather posts to this same signed webhook.
    return xml('<Response><Say>This is an AI English practice call. Twilio and its providers process your speech in real time. This app does not record audio. Please use fictional details.</Say>' +
      '<Gather input="dtmf" numDigits="1" method="POST" timeout="5" finishOnKey="">' +
      '<Say>Press one to agree and start, or hang up to decline.</Say></Gather><Hangup/></Response>');
  }
  return xml(conversationRelayTwiml({ websocketUrl: config.websocketUrl, actionUrl: config.actionUrl }));
}

/** Connect action callback. Also requires a valid signature and does not record. */
export function handleRelayAction(request: VoiceHttpRequest, authToken: string): VoiceHttpResponse {
  if (!isValidTwilioSignature(authToken, request.signature, request.publicUrl, request.params)) {
    return { status: 403, contentType: "text/plain; charset=utf-8", body: "Invalid Twilio signature" };
  }
  return { status: 200, contentType: "text/xml; charset=utf-8", body: emptyTwiml() };
}

/** WebSocket handshake. Conversation Relay sends X-Twilio-Signature on the upgrade request. */
export function acceptRelayHandshake(
  authToken: string,
  signature: string | undefined,
  publicWebsocketUrl: string,
): boolean {
  return isValidTwilioSignature(authToken, signature, publicWebsocketUrl);
}
