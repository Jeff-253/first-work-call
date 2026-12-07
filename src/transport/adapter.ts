import type { CallResult } from "../dialogue/session.js";

/**
 * Session boundary for a later Twilio Voice round.
 * `local-text` is the keyboard simulator used now.
 * `twilio-voice` is reserved: a future adapter would pass transcribed
 * caller speech into the same turn methods. This round does not implement it,
 * place calls, or read credentials.
 */
export type SessionKind = "local-text" | "twilio-voice";

export interface SessionAdapter {
  readonly kind: SessionKind;
  start(): string;
  playerSays(text: string): string;
  ended(): boolean;
  hangUp(): void;
  preview(): CallResult;
  finish(): CallResult;
}
