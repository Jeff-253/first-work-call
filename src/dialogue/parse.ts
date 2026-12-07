export interface SlotQuery {
  date: string | null;
  start: string | null;
  end: string | null;
}

export interface ParsedUtterance {
  end: boolean;
  reject: boolean;
  confirm: boolean;
  correction: boolean;
  moveShift: boolean;
  vague: boolean;
  /** Target weekday when the player did not give a day number. */
  weekday: string | null;
  query: SlotQuery | null;
}

export function isCompleteQuery(
  query: SlotQuery | null,
): query is { date: string; start: string; end: string } {
  return Boolean(query?.date && query.start && query.end);
}

export function parseTimeRange(text: string): { start: string; end: string } | null {
  const match = text.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:to|–|—|-)\s*(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\b/i,
  );
  if (!match) return null;
  const startMeridiem = meridiem(match[3]);
  const endMeridiem = meridiem(match[6]);
  const start = to24(Number(match[1]), Number(match[2] ?? "0"), startMeridiem, endMeridiem);
  const end = to24(Number(match[4]), Number(match[5] ?? "0"), endMeridiem, startMeridiem);
  if (!start || !end) return null;
  return { start, end };
}

/** Year used when the player names a month and day but no year. The practice calendar is fixed. */
const PRACTICE_YEAR = 2026;

const MONTH_NUMBERS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

const MONTH_PATTERN = Object.keys(MONTH_NUMBERS).sort((left, right) => right.length - left.length).join("|");

interface SpokenDate {
  year: number | null;
  month: number;
  day: number;
  index: number;
}

const HEDGE_PATTERN = /\b(not decided|haven'?t decided|have not decided|undecided|not sure|unsure|not certain|uncertain|maybe|i'?ll think|i will think|let me think|still thinking|haven'?t made up my mind|have not made up my mind|haven'?t chosen|have not chosen|not yet)\b/i;

/**
 * An explicit month and day win over a weekday.
 * "Sunday December 20" stays 20 December, not the Sunday already on the roster.
 */
export function extractTargetDate(text: string): string | null {
  const spoken = chooseSpokenDate(text);
  if (!spoken) return null;
  return toIso(spoken.year ?? PRACTICE_YEAR, spoken.month, spoken.day);
}

/** Weekday used as the target only when the player did not also name a day of the month. */
export function extractTargetWeekday(text: string): string | null {
  if (chooseSpokenDate(text)) return null;
  const match = text.match(/\b(?:to|for|on|meant)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function parseUtterance(raw: string): ParsedUtterance {
  const text = raw.trim();
  const range = parseTimeRange(text);
  const date = extractTargetDate(text);
  const hedged = HEDGE_PATTERN.test(text);
  const query = range || date ? { date, start: range?.start ?? null, end: range?.end ?? null } : null;

  return {
    end: /\b(goodbye|bye|hang up|that's all|that is all)\b/i.test(text),
    reject: /^(no|nope)\b|\b(doesn'?t work|does not work|not that one|not that time|i can'?t|i cannot)\b/i.test(text),
    confirm: !hedged && /\b(i confirm|please confirm|please change it|please book|go ahead|that works|sounds good|i agree|yes please)\b|^yes\b/i.test(text),
    correction: /\b(sorry|i meant|i mean|actually|correction)\b/i.test(text),
    moveShift: /\b(move|change|swap|switch)\b/i.test(text) && /\b(shift|schedule|hours|saturday|sunday)\b/i.test(text),
    vague: hedged || /\b(don'?t know|do not know|sometime|soon|another day|whenever)\b/i.test(text),
    weekday: extractTargetWeekday(text),
    query,
  };
}

function chooseSpokenDate(text: string): SpokenDate | null {
  const dates = spokenDates(text);
  if (dates.length === 0) return null;
  for (const pivot of text.matchAll(/\b(?:to|for|on|meant)\b/gi)) {
    const after = dates.find((date) => date.index > (pivot.index ?? 0));
    if (after) return after;
  }
  return dates[dates.length - 1] ?? null;
}

function spokenDates(text: string): SpokenDate[] {
  const found: SpokenDate[] = [];
  const monthFirst = new RegExp(`\\b(${MONTH_PATTERN})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,?\\s*(\\d{4}))?\\b`, "gi");
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_PATTERN})(?:\\s*,?\\s*(\\d{4}))?\\b`, "gi");
  for (const match of text.matchAll(monthFirst)) {
    pushSpokenDate(found, Number(match[2]), match[1] ?? "", match[3], match.index ?? 0);
  }
  for (const match of text.matchAll(dayFirst)) {
    pushSpokenDate(found, Number(match[1]), match[2] ?? "", match[3], match.index ?? 0);
  }
  found.sort((left, right) => left.index - right.index);
  return found;
}

function pushSpokenDate(found: SpokenDate[], day: number, monthName: string, year: string | undefined, index: number): void {
  const month = MONTH_NUMBERS[monthName.toLowerCase()];
  if (!month || day < 1 || day > 31) return;
  if (found.some((item) => item.day === day && item.month === month && Math.abs(item.index - index) < 4)) return;
  found.push({ year: year ? Number(year) : null, month, day, index });
}

function toIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function meridiem(value: string | undefined): "am" | "pm" | null {
  if (!value) return null;
  const normalized = value.toLowerCase().replace(/\./g, "");
  if (normalized === "am") return "am";
  if (normalized === "pm") return "pm";
  return null;
}

function to24(
  hour: number,
  minute: number,
  own: "am" | "pm" | null,
  inherit: "am" | "pm" | null,
): string | null {
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || minute > 59 || hour > 23) return null;
  if (hour > 12) return formatTime(hour, minute);
  const mer = own ?? inherit;
  let normalized = hour;
  if (mer === "pm" && normalized < 12) normalized += 12;
  if (mer === "am" && normalized === 12) normalized = 0;
  return formatTime(normalized, minute);
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}
