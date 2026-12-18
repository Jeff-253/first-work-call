import type { CallResult } from "../dialogue/session.js";

/**
 * Session boundary shared by the keyboard simulator and Conversation Relay.
 * `local-text` is the CLI. `twilio-voice` is one isolated phone call.
 * The relay hub validates Twilio signatures before a live socket is accepted.
 */
export type SessionKind = "local-text" | "twilio-voice";

export interface SessionAdapter {
  readonly kind: SessionKind;
  start(): string;
  playerSays(text: string, interrupted?: boolean): string;
  ended(): boolean;
  hangUp(): void;
  preview(): CallResult;
  finish(): CallResult;
}
