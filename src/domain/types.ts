/** Fixed calendar date, YYYY-MM-DD. Never derived from the system clock. */
export type IsoDate = string;

/** 24-hour time, HH:MM. */
export type TimeHHMM = string;

export interface ShiftSlot {
  id: string;
  date: IsoDate;
  dateLabel: string;
  weekday: string;
  start: TimeHHMM;
  end: TimeHHMM;
  timeLabel: string;
  /** False when the slot cannot be booked as the new shift. */
  available: boolean;
}

/**
 * Fictional workplace schedule. Dialogue code may read it, but only
 * domain functions decide whether a shift change is allowed.
 */
export interface WorkplaceSchedule {
  workplace: string;
  speechPlace: string;
  city: string;
  playerName: string;
  supervisorName: string;
  currentShiftId: string;
  /** Offers spoken when the player does not name a slot, in order. */
  offerOrder: readonly string[];
  slots: readonly ShiftSlot[];
}

/** The only arrangement still on the table. Earlier ones are discarded. */
export interface Arrangement {
  slotId: string;
  date: IsoDate;
  dateLabel: string;
  start: TimeHHMM;
  end: TimeHHMM;
  timeLabel: string;
}

export interface ConfirmationSnapshot {
  current: Arrangement | null;
  explicitConfirmation: boolean;
  discarded: Arrangement[];
  sawUnclearDate: boolean;
  /** True once the player explicitly confirmed a slot that cannot be booked. */
  confirmedUnavailable: boolean;
}

export type OutcomeReason =
  | "unclear_date"
  | "unavailable"
  | "not_confirmed"
  | "no_arrangement";

export interface Outcome {
  achieved: boolean;
  reason: OutcomeReason | null;
  /** Set only when the change is achieved. Otherwise null. */
  finalSlot: Arrangement | null;
  discarded: Arrangement[];
}
