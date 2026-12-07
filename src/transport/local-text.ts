import { CallSession } from "../dialogue/session.js";
import type { CallResult } from "../dialogue/session.js";
import type { WorkplaceSchedule } from "../domain/types.js";
import type { SessionAdapter } from "./adapter.js";

export function createLocalTextAdapter(schedule: WorkplaceSchedule): SessionAdapter {
  const session = new CallSession(schedule);
  return {
    kind: "local-text",
    start: () => session.start(),
    playerSays: (text: string) => session.say(text),
    ended: () => session.hasEnded(),
    hangUp: () => session.hangUp(),
    preview: (): CallResult => session.preview(),
    finish: (): CallResult => session.result(),
  };
}
