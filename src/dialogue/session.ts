import { predictIntent } from "./intent.js";
import { confirmCurrent, emptyConfirmation, noteUnclear, rejectCurrent, setArrangement, withdrawCurrent } from "../domain/confirmation.js";
import { buildRecap, evaluateOutcome } from "../domain/outcome.js";
import { dateFromWeekday, findSlot, formatWhen, getSlot, nextOffer, rosterHasDate } from "../domain/schedule.js";
import type { ConfirmationSnapshot, Outcome, WorkplaceSchedule } from "../domain/types.js";
import type { ShiftSlot } from "../domain/types.js";
import { suggestMoreNatural, type CoachingTip, type TranscriptLine } from "./coaching.js";
import { parseUtterance, type ParsedUtterance } from "./parse.js";

export interface CallResult {
  outcome: Outcome;
  /** Slot on the table, including one the player has not confirmed yet. */
  pending: ConfirmationSnapshot["current"];
  recap: string;
  coaching: CoachingTip;
  transcript: TranscriptLine[];
}

/**
 * Turn-taking only. Availability, confirmation, and the final outcome
 * are decided by the domain modules.
 */
export class CallSession {
  private confirmation: ConfirmationSnapshot = emptyConfirmation();
  private transcript: TranscriptLine[] = [];
  private ended = false;
  private unclearAsks = 0;

  constructor(private readonly schedule: WorkplaceSchedule, private readonly mode: "text" | "voice" = "text") {}

  start(): string {
    const player = firstName(this.schedule.playerName);
    const supervisor = firstName(this.schedule.supervisorName);
    const line = this.mode === "voice"
      ? `Hi ${player}, it's ${supervisor} at ${this.schedule.speechPlace}. How can I help?`
      : `Hi ${player}, this is ${supervisor} at ${this.schedule.speechPlace}. What do you need today?`;
    this.pushSupervisor(line);
    return line;
  }

  say(playerText: string, interrupted = false): string {
    if (this.ended) return "This call has already ended.";
    const text = playerText.trim();
    this.transcript.push({ speaker: "player", text });
    const parsed = parseUtterance(text);
    const reply = this.assist(text, parsed) ?? this.apply(parsed, interrupted);
    this.pushSupervisor(reply);
    if (parsed.end) this.ended = true;
    return reply;
  }

  private assist(text: string, p: ParsedUtterance): string | undefined {
    if (p.end || p.query || p.weekday || p.conditional || p.uncertain || p.contrast
        || p.correction || p.reject || p.vague || /\d/.test(text)) return;
    const intent = predictIntent(text);
    const current = this.confirmation.current;
    if (intent === "repeat") {
      const slot = current && getSlot(this.schedule, current.slotId);
      if (!slot) return "We're practising a shift change. Which shift would you like to move?";
      if (this.confirmation.explicitConfirmation) return "You already confirmed " + formatWhen(slot) + ".";
      return this.promptForSlot(slot, false);
    }
    if (intent === "coach") {
      return current
        ? "Try asking, Could you repeat the hours? Now you try."
        : "Try saying, Could I change my Saturday shift? Now you try.";
    }
    if (intent === "reschedule" && !p.moveShift && !p.confirm && !current) return this.offerNextOrAsk();
    return undefined;
  }

  hangUp(): void {
    if (this.ended) return;
    this.ended = true;
    this.pushSupervisor("Thanks for calling. Take care.");
  }

  hasEnded(): boolean {
    return this.ended;
  }

  preview(): CallResult {
    return this.buildResult();
  }

  result(): CallResult {
    if (!this.ended) this.hangUp();
    return this.buildResult();
  }

  private apply(parsed: ParsedUtterance, interrupted: boolean): string {
    const requested = this.resolveRequest(parsed);

    if (parsed.correction && requested.kind === "partial") {
      this.confirmation = withdrawCurrent(this.confirmation);
      this.confirmation = noteUnclear(this.confirmation);
      return "Which date and time did you mean?";
    }

    if (requested.kind === "complete" && requested.date && requested.start && requested.end) {
      return this.applyNamedSlot(
        {
          date: requested.date,
          start: requested.start,
          end: requested.end,
          explicitDate: requested.explicitDate,
          weekday: requested.weekday,
        },
        parsed.correction,
        parsed.confirm && !parsed.correction && !interrupted,
      );
    }

    if (requested.kind === "partial") {
      return this.replyToPartial(requested);
    }

    if (parsed.reject) {
      this.confirmation = rejectCurrent(this.confirmation);
      if (parsed.end) return "Thanks for calling. Take care.";
      return this.offerNextOrAsk();
    }

    if (parsed.contrast) {
      this.confirmation = noteUnclear(this.confirmation);
      if (this.confirmation.current) this.confirmation = withdrawCurrent(this.confirmation);
      return "Which date and time would you like instead?";
    }

    if ((parsed.uncertain || parsed.conditional) && this.confirmation.current) {
      return this.holdOffer(parsed.conditional);
    }

    if (parsed.correction) {
      this.confirmation = withdrawCurrent(this.confirmation);
      return "What day and hours did you mean?";
    }

    if (parsed.confirm && interrupted && this.confirmation.current) {
      // The caller may have heard only part of the offer. Repeat it in full.
      const slot = getSlot(this.schedule, this.confirmation.current.slotId);
      if (slot) return this.promptForSlot(slot, false);
    }

    if (parsed.confirm) {
      return this.applyConfirmation();
    }

    if (parsed.vague) {
      this.confirmation = noteUnclear(this.confirmation);
      if (this.confirmation.current && !this.confirmation.explicitConfirmation) {
        return "No problem. Do you want to confirm that slot?";
      }
      this.unclearAsks += 1;
      return this.unclearAsks > 1
        ? "I still need a clear date and time. What day and hours do you want?"
        : "Which date and time would you like instead?";
    }

    if (parsed.moveShift) {
      return this.offerNextOrAsk();
    }

    if (parsed.end) return "Thanks for calling. Take care.";

    this.confirmation = noteUnclear(this.confirmation);
    this.unclearAsks += 1;
    return this.unclearAsks > 1
      ? "I still need a clear date and time. What day and hours do you want?"
      : "Which date and time would you like instead?";
  }

  private replyToPartial(requested: ResolvedRequest): string {
    const namedDate = requested.explicitDate ?? requested.date;
    const current = this.confirmation.current;
    if (current && (requested.start || current.date !== namedDate)) {
      this.confirmation = withdrawCurrent(this.confirmation);
    }
    this.confirmation = noteUnclear(this.confirmation);
    if (requested.start && !requested.end) {
      const when = describeOpenClock(requested);
      return `You said ${when}, and that has no end time. What end time do you want?`;
    }
    if (requested.explicitDate && !rosterHasDate(this.schedule, requested.explicitDate)) {
      return `${formatIsoDate(requested.explicitDate)} is not on the roster. What day and hours do you want?`;
    }
    if (requested.date && !requested.start) {
      return `What time on ${this.labelForDate(requested.date)} do you want?`;
    }
    if (!requested.date && requested.start && requested.end) {
      return `Which date should I use for ${requested.start}–${requested.end}?`;
    }
    return "Which date and time would you like instead?";
  }

  private holdOffer(conditional: boolean): string {
    const pending = this.confirmation.current;
    if (this.confirmation.explicitConfirmation) this.confirmation = withdrawCurrent(this.confirmation);
    this.confirmation = noteUnclear(this.confirmation);
    if (!pending) return "Which date and time would you like instead?";
    const when = formatWhen(pending);
    return conditional
      ? `${when} depends on that. Do you want that slot?`
      : `${when} is still the offer. Do you want that slot?`;
  }

  private labelForDate(date: string): string {
    return this.schedule.slots.find((slot) => slot.date === date)?.dateLabel ?? formatIsoDate(date);
  }

  private resolveRequest(parsed: ParsedUtterance): ResolvedRequest {
    const start = parsed.query?.start ?? null;
    const end = parsed.query?.end ?? null;
    const explicitDate = parsed.query?.date ?? null;
    const date = explicitDate ?? (parsed.weekday ? dateFromWeekday(this.schedule, parsed.weekday) : null);
    if (date && start && end) {
      return { kind: "complete", date, start, end, explicitDate, weekday: parsed.weekday };
    }
    if (date || start || end || parsed.weekday) {
      return { kind: "partial", date, start, end, explicitDate, weekday: parsed.weekday };
    }
    return { kind: "none", date: null, start: null, end: null, explicitDate: null, weekday: null };
  }

  private applyNamedSlot(requested: SpokenSlot, corrected: boolean, alsoConfirm: boolean): string {
    const slot = findSlot(this.schedule, requested.date, requested.start, requested.end);
    if (!slot) {
      const current = this.confirmation.current;
      const different = !current
        || current.date !== requested.date
        || current.start !== requested.start
        || current.end !== requested.end;
      if (corrected || different) this.confirmation = withdrawCurrent(this.confirmation);
      this.confirmation = noteUnclear(this.confirmation);
      return `${describeRequest(requested)} is not on the roster. What day and hours do you want?`;
    }
    // A yes that introduces a different shift is a proposal, never an acceptance.
    const previous = this.confirmation.current;
    const changed = previous !== null && previous.slotId !== slot.id;
    this.confirmation = setArrangement(this.confirmation, slot);
    if (alsoConfirm && !changed) this.confirmation = confirmCurrent(this.confirmation, slot.available);
    return this.promptForSlot(slot, corrected);
  }

  private applyConfirmation(): string {
    const pending = this.confirmation.current;
    if (!pending) return "Which date and time should I book?";
    const slot = getSlot(this.schedule, pending.slotId);
    if (!slot) {
      this.confirmation = noteUnclear(this.confirmation);
      return "Which date and time should I book?";
    }
    this.confirmation = confirmCurrent(this.confirmation, slot.available);
    return this.promptForSlot(slot, false);
  }

  private offerNextOrAsk(): string {
    const skip = this.confirmation.discarded.map((item) => item.slotId);
    if (this.confirmation.current) skip.push(this.confirmation.current.slotId);
    const offer = nextOffer(this.schedule, skip);
    if (!offer) return "I don't have another open slot. What day and time do you want?";
    const firstOffer = skip.length === 0;
    this.confirmation = setArrangement(this.confirmation, offer);
    const when = formatWhen(offer);
    if (this.mode === "voice" && firstOffer) return `I've got an opening on ${when}. Would that work for you?`;
    return firstOffer ? `I can move you to ${when}. Does that work?` : `How about ${when}?`;
  }

  private promptForSlot(slot: ShiftSlot, corrected: boolean): string {
    const when = formatWhen(slot);
    if (!slot.available) {
      if (this.confirmation.explicitConfirmation) {
        return `I can't book ${when}. Do you want a different time?`;
      }
      const because = slot.id === this.schedule.currentShiftId
        ? `${when} is already your shift, so there is no change.`
        : `${when} is unavailable.`;
      return corrected
        ? `Got it — only ${when}, and that slot is unavailable. Do you want a different time?`
        : `${because} Do you want a different time?`;
    }
    if (this.confirmation.explicitConfirmation) {
      if (this.mode === "voice") return `You're confirmed for ${when}.`;
      return `You're confirmed for ${when}. I'll update the schedule.`;
    }
    if (this.mode === "voice") return `Got it. ${when}. Can you confirm that?`;
    return corrected
      ? `Got it — only ${when}. Can you confirm that?`
      : `You want ${when}. Can you confirm that?`;
  }

  private pushSupervisor(text: string): void {
    const questions = text.match(/\?/g)?.length ?? 0;
    if (questions > 1) {
      throw new Error(`Supervisor asked more than one question: ${text}`);
    }
    this.transcript.push({ speaker: "supervisor", text });
  }

  private buildResult(): CallResult {
    const outcome = evaluateOutcome(this.confirmation, this.schedule);
    return {
      outcome,
      pending: this.confirmation.current,
      recap: buildRecap(outcome, this.schedule),
      coaching: suggestMoreNatural(this.transcript),
      transcript: this.transcript.map((line) => ({ ...line })),
    };
  }
}

interface ResolvedRequest {
  kind: "complete" | "partial" | "none";
  date: string | null;
  start: string | null;
  end: string | null;
  explicitDate: string | null;
  weekday: string | null;
}

interface SpokenSlot {
  date: string;
  start: string;
  end: string;
  explicitDate: string | null;
  weekday: string | null;
}

const MONTH_LABELS = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function describeOpenClock(requested: ResolvedRequest): string {
  const clock = requested.start ?? "";
  if (requested.weekday) return `${capitalize(requested.weekday)} at ${clock}`;
  if (requested.explicitDate) return `${formatIsoDate(requested.explicitDate)} at ${clock}`;
  return clock;
}

function describeRequest(requested: SpokenSlot): string {
  const time = `${requested.start}–${requested.end}`;
  if (requested.explicitDate) return `${formatIsoDate(requested.explicitDate)}, ${time}`;
  if (requested.weekday) return `${capitalize(requested.weekday)}, ${time}`;
  return time;
}

function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  const label = MONTH_LABELS[Number(month)] ?? month;
  return `${Number(day)} ${label} ${year}`;
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function firstName(fullName: string): string {
  return fullName.split(" ")[0] || fullName;
}
