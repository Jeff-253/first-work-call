import type { CallResult } from "../../dialogue/session.js";
import type { WorkplaceSchedule } from "../../domain/types.js";
import type { SessionAdapter } from "../adapter.js";
import { parseRelayMessage, textToken, type RelayOutbound } from "./protocol.js";
import { createTwilioVoiceAdapter } from "./voice-adapter.js";

interface LiveCall {
  callSid: string;
  adapter: SessionAdapter;
  closingSent: boolean;
  interrupted: boolean;
}

/**
 * One Conversation Relay socket maps to one CallSid.
 * Partial transcripts are ignored. Nothing here is written to disk.
 */
export class ConversationRelayHub {
  private readonly calls = new Map<string, LiveCall>();
  private readonly sockets = new Map<string, string>();

  constructor(private readonly schedule: WorkplaceSchedule) {}

  ingest(socketId: string, raw: unknown): RelayOutbound[] {
    const message = parseRelayMessage(raw);
    if (!message) return [];
    if (message.type === "setup") return this.openCall(socketId, message.callSid);
    // Relay stops playback. The interrupt contains supervisor audio, not caller intent.
    if (message.type === "interrupt") {
      const call = this.liveFor(socketId);
      if (call) call.interrupted = true;
      return [];
    }
    if (message.type !== "prompt") return [];
    if (message.last !== true || message.turnState === "start" || message.turnState === "interim") return [];
    const text = message.voicePrompt.trim();
    if (!text) return [];
    const live = this.liveFor(socketId);
    if (!live || live.closingSent) return [];
    const reply = live.adapter.playerSays(text, live.interrupted);
    live.interrupted = false;
    const spoken: RelayOutbound[] = [textToken(reply, !live.adapter.ended())];
    if (live.adapter.ended()) spoken.push(...this.closeCall(live));
    return spoken;
  }

  disconnect(socketId: string): RelayOutbound[] {
    const callSid = this.sockets.get(socketId);
    if (!callSid) return [];
    this.sockets.delete(socketId);
    if ([...this.sockets.values()].includes(callSid)) return [];
    const live = this.calls.get(callSid);
    this.calls.delete(callSid);
    if (!live || live.closingSent) return [];
    return this.closingSpeech(live.adapter.finish());
  }

  hasCall(callSid: string): boolean {
    return this.calls.has(callSid);
  }

  activeCallCount(): number {
    return this.calls.size;
  }

  private openCall(socketId: string, callSid: string): RelayOutbound[] {
    this.sockets.set(socketId, callSid);
    const existing = this.calls.get(callSid);
    if (existing) return [];
    const adapter = createTwilioVoiceAdapter(this.schedule);
    const greeting = adapter.start();
    this.calls.set(callSid, { callSid, adapter, closingSent: false, interrupted: false });
    return [textToken(greeting)];
  }

  private liveFor(socketId: string): LiveCall | undefined {
    const callSid = this.sockets.get(socketId);
    if (!callSid) return undefined;
    return this.calls.get(callSid);
  }

  private closeCall(live: LiveCall): RelayOutbound[] {
    const speech = this.closingSpeech(live.adapter.finish());
    live.closingSent = true;
    this.calls.delete(live.callSid);
    for (const [socketId, callSid] of [...this.sockets]) {
      if (callSid === live.callSid) this.sockets.delete(socketId);
    }
    return speech;
  }

  private closingSpeech(result: CallResult): RelayOutbound[] {
    const coaching = result.coaching.original
      ? `You said: ${result.coaching.original} A more natural way to say that is: ${result.coaching.suggestion}`
      : result.coaching.suggestion;
    return [
      textToken(result.recap, false),
      textToken(coaching, false),
      { type: "end", handoffData: JSON.stringify({ shiftChange: result.outcome.achieved }) },
    ];
  }
}
