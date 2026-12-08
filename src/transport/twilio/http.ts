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
}

/**
 * Production inbound Voice webhook. Unsigned and invalid signatures are rejected.
 */
export function handleVoiceWebhook(request: VoiceHttpRequest, config: VoiceHttpConfig): VoiceHttpResponse {
  if (!isValidTwilioSignature(config.authToken, request.signature, request.publicUrl, request.params)) {
    return { status: 403, contentType: "text/plain; charset=utf-8", body: "Invalid Twilio signature" };
  }
  return {
    status: 200,
    contentType: "text/xml; charset=utf-8",
    body: conversationRelayTwiml({ websocketUrl: config.websocketUrl, actionUrl: config.actionUrl }),
  };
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
