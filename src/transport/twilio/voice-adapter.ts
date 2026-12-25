import { CallSession } from "../../dialogue/session.js";
import type { CallResult } from "../../dialogue/session.js";
import type { WorkplaceSchedule } from "../../domain/types.js";
import type { SessionAdapter } from "../adapter.js";

/** One Conversation Relay call. It uses the same dialogue session as the CLI. */
export function createTwilioVoiceAdapter(schedule: WorkplaceSchedule): SessionAdapter {
  const session = new CallSession(schedule, "voice");
  return {
    kind: "twilio-voice",
    start: () => session.start(),
    playerSays: (text, interrupted) => session.say(text, interrupted),
    ended: () => session.hasEnded(),
    hangUp: () => session.hangUp(),
    preview: (): CallResult => session.preview(),
    finish: (): CallResult => session.result(),
  };
}
