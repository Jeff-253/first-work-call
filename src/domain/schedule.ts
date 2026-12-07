import type { ShiftSlot, WorkplaceSchedule } from "./types.js";

export function getSlot(schedule: WorkplaceSchedule, slotId: string): ShiftSlot | undefined {
  return schedule.slots.find((slot) => slot.id === slotId);
}

export function getCurrentShift(schedule: WorkplaceSchedule): ShiftSlot {
  const slot = getSlot(schedule, schedule.currentShiftId);
  if (!slot) {
    throw new Error(`Current shift ${schedule.currentShiftId} is missing from the schedule.`);
  }
  return slot;
}

/**
 * A weekday with no day number maps to a roster date only when that weekday
 * occurs on exactly one date. An explicit day number is never rewritten here.
 */
export function rosterHasDate(schedule: WorkplaceSchedule, date: string): boolean {
  return schedule.slots.some((slot) => slot.date === date);
}

export function dateFromWeekday(schedule: WorkplaceSchedule, weekday: string): string | null {
  const dates = new Set(
    schedule.slots
      .filter((slot) => slot.weekday.toLowerCase() === weekday.toLowerCase())
      .map((slot) => slot.date),
  );
  if (dates.size !== 1) return null;
  return [...dates][0] ?? null;
}

export function findSlot(
  schedule: WorkplaceSchedule,
  date: string,
  start: string,
  end: string,
): ShiftSlot | null {
  return schedule.slots.find((slot) => slot.date === date && slot.start === start && slot.end === end) ?? null;
}

/** Next bookable offer, skipping slots the player already set aside. */
export function nextOffer(schedule: WorkplaceSchedule, skipIds: readonly string[]): ShiftSlot | null {
  for (const id of schedule.offerOrder) {
    if (skipIds.includes(id)) continue;
    const slot = getSlot(schedule, id);
    if (slot?.available) return slot;
  }
  return null;
}

export function formatWhen(slot: { dateLabel: string; timeLabel: string }): string {
  return `${slot.dateLabel}, ${slot.timeLabel}`;
}
