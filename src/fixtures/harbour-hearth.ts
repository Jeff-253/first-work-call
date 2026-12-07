import type { WorkplaceSchedule } from "../domain/types.js";

/**
 * Fictional Toronto café. Names, shifts, and the workplace are invented.
 * Dates are fixed so recaps and tests do not depend on the clock.
 */
export const harbourHearthSchedule: WorkplaceSchedule = {
  workplace: "Harbour & Hearth Café",
  speechPlace: "Harbour & Hearth",
  city: "Toronto",
  playerName: "Jamie Ellison",
  supervisorName: "Riley Moss",
  currentShiftId: "sat-12-0900",
  offerOrder: ["sun-13-1000", "sun-13-1300"],
  slots: [
    {
      id: "sat-12-0900",
      date: "2026-12-12",
      dateLabel: "Saturday 12 December 2026",
      weekday: "Saturday",
      start: "09:00",
      end: "17:00",
      timeLabel: "09:00–17:00",
      available: false,
    },
    {
      id: "sun-13-0900",
      date: "2026-12-13",
      dateLabel: "Sunday 13 December 2026",
      weekday: "Sunday",
      start: "09:00",
      end: "17:00",
      timeLabel: "09:00–17:00",
      available: false,
    },
    {
      id: "sun-13-1000",
      date: "2026-12-13",
      dateLabel: "Sunday 13 December 2026",
      weekday: "Sunday",
      start: "10:00",
      end: "18:00",
      timeLabel: "10:00–18:00",
      available: true,
    },
    {
      id: "sun-13-1300",
      date: "2026-12-13",
      dateLabel: "Sunday 13 December 2026",
      weekday: "Sunday",
      start: "13:00",
      end: "21:00",
      timeLabel: "13:00–21:00",
      available: true,
    },
  ],
};
