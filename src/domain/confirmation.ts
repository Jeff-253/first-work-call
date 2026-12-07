import type { Arrangement, ConfirmationSnapshot, ShiftSlot } from "./types.js";

export function emptyConfirmation(): ConfirmationSnapshot {
  return {
    current: null,
    explicitConfirmation: false,
    discarded: [],
    sawUnclearDate: false,
    confirmedUnavailable: false,
  };
}

function toArrangement(slot: ShiftSlot): Arrangement {
  return {
    slotId: slot.id,
    date: slot.date,
    dateLabel: slot.dateLabel,
    start: slot.start,
    end: slot.end,
    timeLabel: slot.timeLabel,
  };
}

/**
 * Put this slot on the table and drop any previous one.
 * A correction clears an earlier confirmation, so only the new slot can be saved.
 */
export function setArrangement(state: ConfirmationSnapshot, slot: ShiftSlot): ConfirmationSnapshot {
  const next = toArrangement(slot);
  const discarded = [...state.discarded];
  if (state.current && state.current.slotId !== next.slotId) {
    discarded.push(state.current);
  }
  return {
    ...state,
    current: next,
    explicitConfirmation: false,
    discarded,
  };
}

export function confirmCurrent(state: ConfirmationSnapshot, slotAvailable: boolean): ConfirmationSnapshot {
  if (!state.current) return state;
  return {
    ...state,
    explicitConfirmation: true,
    confirmedUnavailable: state.confirmedUnavailable || !slotAvailable,
  };
}

/**
 * A later correction drops the arrangement on the table, including a yes
 * that was given before the player changed the date or time.
 */
export function withdrawCurrent(state: ConfirmationSnapshot): ConfirmationSnapshot {
  const withdrawn = rejectCurrent(state);
  if (!withdrawn.explicitConfirmation) return withdrawn;
  return { ...withdrawn, explicitConfirmation: false };
}

export function rejectCurrent(state: ConfirmationSnapshot): ConfirmationSnapshot {
  if (!state.current) return state;
  return {
    ...state,
    discarded: [...state.discarded, state.current],
    current: null,
    explicitConfirmation: false,
  };
}

export function noteUnclear(state: ConfirmationSnapshot): ConfirmationSnapshot {
  if (state.sawUnclearDate) return state;
  return { ...state, sawUnclearDate: true };
}
