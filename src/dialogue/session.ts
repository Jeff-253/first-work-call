import { confirmCurrent, emptyConfirmation, noteUnclear, rejectCurrent, setArrangement } from "../domain/confirmation.js";
import { buildRecap, evaluateOutcome } from "../domain/outcome.js";
import { findSlot, formatWhen, getSlot, nextOffer } from "../domain/schedule.js";
import type { ConfirmationSnapshot, Outcome, WorkplaceSchedule } from "../domain/types.js";
import type { ShiftSlot } from "../domain/types.js";
import { suggestMoreNatural, type CoachingTip, type TranscriptLine } from "./coaching.js";
import { isCompleteQuery, parseUtterance, type ParsedUtterance } from "./parse.js";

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

  constructor(private readonly schedule: WorkplaceSchedule) {}

  start(): string {
    const player = firstName(this.schedule.playerName);
    const supervisor = firstName(this.schedule.supervisorName);
    const line = `Hi ${player}, this is ${supervisor} at ${this.schedule.speechPlace}. What do you need today?`;
    this.pushSupervisor(line);
    return line;
  }

  say(playerText: string): string {
    if (this.ended) return "This call has already ended.";
    const text = playerText.trim();
    this.transcript.push({ speaker: "player", text });
    const parsed = parseUtterance(text);
    const reply = this.apply(parsed);
    this.pushSupervisor(reply);
    if (parsed.end) this.ended = true;
    return reply;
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

  private apply(parsed: ParsedUtterance): string {
    if (parsed.correction && parsed.query && !isCompleteQuery(parsed.query)) {
      this.confirmation = noteUnclear(this.confirmation);
      return "Which date and time did you mean?";
    }

    if ((parsed.correction || parsed.reject) && isCompleteQuery(parsed.query)) {
      return this.applyNamedSlot(parsed.query.date, parsed.query.start, parsed.query.end, true, false);
    }

    if (isCompleteQuery(parsed.query)) {
      return this.applyNamedSlot(parsed.query.date, parsed.query.start, parsed.query.end, false, parsed.confirm);
    }

    if (parsed.reject) {
      this.confirmation = rejectCurrent(this.confirmation);
      if (parsed.end) return "Thanks for calling. Take care.";
      return this.offerNextOrAsk();
    }

    if (parsed.confirm) {
      return this.applyConfirmation();
    }

    if (parsed.query && !isCompleteQuery(parsed.query)) {
      this.confirmation = noteUnclear(this.confirmation);
      return "What time on that day do you want?";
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

  private applyNamedSlot(date: string, start: string, end: string, corrected: boolean, alsoConfirm: boolean): string {
    const slot = findSlot(this.schedule, date, start, end);
    if (!slot) {
      this.confirmation = noteUnclear(this.confirmation);
      return "I don't have that date and time on the schedule. What day and hours do you want?";
    }
    this.confirmation = setArrangement(this.confirmation, slot);
    if (alsoConfirm) {
      this.confirmation = confirmCurrent(this.confirmation, slot.available);
    }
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
      return `You're confirmed for ${when}. I'll update the schedule.`;
    }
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

function firstName(fullName: string): string {
  return fullName.split(" ")[0] || fullName;
}
