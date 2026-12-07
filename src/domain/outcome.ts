import { formatWhen, getCurrentShift, getSlot } from "./schedule.js";
import type { Outcome, OutcomeReason, WorkplaceSchedule } from "./types.js";
import type { ConfirmationSnapshot } from "./types.js";

/**
 * A shift change is achieved only when the player explicitly confirmed
 * the current arrangement and that slot is actually available.
 * Discarded dates and times are never part of the result.
 */
export function evaluateOutcome(state: ConfirmationSnapshot, schedule: WorkplaceSchedule): Outcome {
  const discarded = state.discarded;

  if (state.current && state.explicitConfirmation) {
    const slot = getSlot(schedule, state.current.slotId);
    if (slot?.available) {
      return { achieved: true, reason: null, finalSlot: state.current, discarded };
    }
    return { achieved: false, reason: "unavailable", finalSlot: null, discarded };
  }

  if (state.current && !state.explicitConfirmation) {
    return { achieved: false, reason: "not_confirmed", finalSlot: null, discarded };
  }

  if (state.confirmedUnavailable) {
    return { achieved: false, reason: "unavailable", finalSlot: null, discarded };
  }

  if (state.sawUnclearDate) {
    return { achieved: false, reason: "unclear_date", finalSlot: null, discarded };
  }

  return { achieved: false, reason: "no_arrangement", finalSlot: null, discarded };
}

const FAILURE_LEAD: Record<OutcomeReason, string> = {
  unclear_date: "No shift change was made. The date and time were not clear.",
  unavailable: "No shift change was made. The requested slot is not available.",
  not_confirmed: "No shift change was made. You did not explicitly confirm a shift change.",
  no_arrangement: "No shift change was made.",
};

export function buildRecap(outcome: Outcome, schedule: WorkplaceSchedule): string {
  const current = formatWhen(getCurrentShift(schedule));
  if (outcome.achieved && outcome.finalSlot) {
    return `Shift change confirmed. Your shift moves from ${current} to ${formatWhen(outcome.finalSlot)}.`;
  }
  const reason = outcome.reason ?? "no_arrangement";
  return `${FAILURE_LEAD[reason]} You are still scheduled for ${current}.`;
}
