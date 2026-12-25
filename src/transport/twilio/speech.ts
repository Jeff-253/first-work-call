import type { CallResult } from "../../dialogue/session.js";
import { getCurrentShift } from "../../domain/schedule.js";
import type { WorkplaceSchedule } from "../../domain/types.js";

// Keep the written roster, parser and CLI in 24-hour time.
export function spokenTimes(text: string): string {
  return text.replace(/(\d\d:\d\d)–(\d\d:\d\d)/g, "$1 to $2")
    .replace(/\b([01]\d|2[0-3]):([0-5]\d)\b/g, (_, hour: string, minutes: string) => {
      const h = Number(hour);
      return (h % 12 || 12) + (minutes === "00" ? "" : ":" + minutes) + (h < 12 ? " AM" : " PM");
    });
}

export function speakRoster(text: string, schedule: WorkplaceSchedule): string {
  for (const slot of schedule.slots) {
    // Never collapse two different Sundays into one option.
    const ambiguous = schedule.slots.some(s => s.weekday === slot.weekday && s.date !== slot.date);
    const day = ambiguous ? slot.dateLabel : slot.weekday;
    text = text.replaceAll(slot.dateLabel + ", ", day + " from ");
    if (!ambiguous) text = text.replaceAll(slot.dateLabel, day);
  }
  return spokenTimes(text);
}

export function spokenRecap(result: CallResult, schedule: WorkplaceSchedule): string {
  const { achieved, finalSlot } = result.outcome;
  if (!achieved || !finalSlot) return speakRoster(result.recap, schedule);
  const from = getCurrentShift(schedule);
  const when = finalSlot.dateLabel + ", " + finalSlot.timeLabel;
  return speakRoster("Shift change confirmed. You're now scheduled for " + when + " instead of " + from.dateLabel + ".", schedule);
}

export function spokenCoaching({ coaching, outcome }: CallResult): string {
  const original = coaching.original.trim();
  if (!original) return "Try asking: " + coaching.suggestion;
  const question = /^(?:can|could|may) i (?:change|move|switch|swap) my saturday shift[?.!]*$/i;
  if (question.test(original)) {
    const destination = outcome.finalSlot?.dateLabel.startsWith("Sunday ") ? " to Sunday" : "";
    const quote = original.replace(/[?.!]*$/, "?");
    return `You said: ${quote} That was clear and polite. You could also ask: Would it be possible to switch my Saturday shift${destination}?`;
  }
  // A punctuation change or an appended "please" isn't a useful spoken lesson.
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/( please)+$/, "");
  if (key(original) === key(coaching.suggestion)) {
    return outcome.achieved
      ? "To double-check the time, try asking: Could you read that shift back to me?"
      : "To ask about other shifts, try saying: What other times are available?";
  }
  return spokenTimes("You said: " + original + " Another way to say it is: " + coaching.suggestion);
}
