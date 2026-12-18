export interface RelaySetup {
  type: "setup";
  callSid: string;
  sessionId?: string;
  from?: string;
  to?: string;
}

export interface RelayPrompt {
  type: "prompt";
  voicePrompt: string;
  lang?: string;
  last?: boolean;
  turnState?: "start" | "interim" | "end";
}

export interface RelayOther {
  type: "dtmf" | "interrupt" | "info" | "error";
}

export type RelayInbound = RelaySetup | RelayPrompt | RelayOther;

export interface RelayText {
  type: "text";
  token: string;
  last: true;
  interruptible: boolean;
}

export interface RelayEnd {
  type: "end";
  handoffData: string;
}

export type RelayOutbound = RelayText | RelayEnd;

export function parseRelayMessage(raw: unknown): RelayInbound | null {
  const value = typeof raw === "string" ? parseJson(raw) : raw;
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.type === "setup" && typeof record.callSid === "string" && record.callSid.length > 0) {
    return {
      type: "setup",
      callSid: record.callSid,
      sessionId: typeof record.sessionId === "string" ? record.sessionId : undefined,
      from: typeof record.from === "string" ? record.from : undefined,
      to: typeof record.to === "string" ? record.to : undefined,
    };
  }
  if (record.type === "prompt" && typeof record.voicePrompt === "string") {
    const turn = record.turnState;
    return {
      type: "prompt",
      voicePrompt: record.voicePrompt,
      lang: typeof record.lang === "string" ? record.lang : undefined,
      last: record.last === true,
      turnState: turn === "start" || turn === "interim" || turn === "end" ? turn : undefined,
    };
  }
  if (record.type === "dtmf" || record.type === "interrupt" || record.type === "info" || record.type === "error") {
    return { type: record.type };
  }
  return null;
}

export function textToken(token: string, interruptible = true): RelayText {
  return { type: "text", token, last: true, interruptible };
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
