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

/** Target date of the request. "Saturday ... to Sunday" resolves to Sunday. */
export function extractTargetDate(text: string): string | null {
  const directed = text.match(/\b(?:to|for|on)\s+(sunday|saturday)\b/i);
  if (directed) {
    return directed[1].toLowerCase() === "sunday" ? "2026-12-13" : "2026-12-12";
  }
  if (/\b(?:13(?:th)?\s+december|december\s+13(?:th)?|sunday)\b/i.test(text)) return "2026-12-13";
  if (/\b(?:12(?:th)?\s+december|december\s+12(?:th)?)\b/i.test(text)) return "2026-12-12";
  return null;
}

export function parseUtterance(raw: string): ParsedUtterance {
  const text = raw.trim();
  const range = parseTimeRange(text);
  const date = extractTargetDate(text);
  const query = range || date ? { date, start: range?.start ?? null, end: range?.end ?? null } : null;

  return {
    end: /\b(goodbye|bye|hang up|that's all|that is all)\b/i.test(text),
    reject: /^(no|nope)\b|\b(doesn'?t work|does not work|not that one|not that time|i can'?t|i cannot)\b/i.test(text),
    confirm: /\b(i confirm|please confirm|please change it|please book|go ahead|that works|sounds good|i agree|yes please)\b|^yes\b/i.test(text),
    correction: /\b(sorry|i meant|i mean|actually|correction)\b/i.test(text),
    moveShift: /\b(move|change|swap|switch)\b/i.test(text) && /\b(shift|schedule|hours|saturday|sunday)\b/i.test(text),
    vague: /\b(not sure|don'?t know|do not know|sometime|soon|another day|i'?ll think|i will think|maybe later|whenever)\b|\bmaybe\b/i.test(text),
    query,
  };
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
