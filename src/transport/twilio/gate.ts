import type { UsageGuard } from "./usage.js";
import type { JudgingWindow } from "./judging.js";
import { createHmac } from "node:crypto";

export const LIMIT = 120;
export function callerTag(key: string, from: string): string {
  return createHmac("sha256", key).update(from).digest("hex");
}

type Entry = { caller: string; deadline: number; judge: boolean; phase: "code" | "waiting" | "setting" | "ready" | "used" };
export class CallGate {
  private entries = new Map<string, Entry>();
  private allowed: Set<string>;
  constructor(
    private key: string, tags: string,
    private cap: (sid: string) => Promise<boolean>,
    private clock = Date.now,
    private judging?: JudgingWindow,
    private usage?: UsageGuard,
  ) {
    if (judging && !usage) throw new Error("Judge mode requires a usage guard");
    this.allowed = new Set(tags.split(",").map(t => t.trim()));
    if (key.length < 32 || [...this.allowed].some(t => !/^[a-f0-9]{64}$/.test(t))) {
      throw new Error("Configure FWC_CALLER_KEY and FWC_ALLOWED_TAGS before starting");
    }
  }

  async decide(sid: string, from: string, digit?: string, to?: string): Promise<"code"|"reject"|"ask"|"hangup"|"connect"> {
    if (!/^CA[a-fA-F0-9]{32}$/.test(sid) || !/^\+[1-9]\d{7,14}$/.test(from)) return "reject";
    const caller = callerTag(this.key, from);
    const judge = !this.allowed.has(caller);
    const now = this.clock();
    if (judge && (!this.judging || to !== this.judging.number || now >= this.judging.until)) return "reject";
    for (const [id, item] of this.entries) if (item.deadline <= now) this.entries.delete(id);
    const entry = this.entries.get(sid);
    if (!entry) {
      if (digit !== undefined || this.entries.size >= 64) return "reject";
      if (this.usage && !this.usage.admit(caller, now)) return "reject";
      const deadline = Math.min(now + LIMIT * 1000, judge ? this.judging!.until : Infinity);
      this.entries.set(sid, { caller, judge, deadline, phase: judge ? "code" : "waiting" });
      if (judge) return "code";
      return "ask";
    }
    if (caller !== entry.caller || judge !== entry.judge) return "hangup";
    if (entry.phase === "code") {
      if (digit === undefined) return "code";
      entry.phase = "used";
      if (!this.judging || digit !== this.judging.code) return "hangup";
      entry.phase = "waiting";
      return "ask";
    }
    if (entry.phase !== "waiting") return "hangup";
    if (digit === undefined) return "ask";
    entry.phase = "used";
    if (digit !== "1") return "hangup";
    entry.phase = "setting";
    try {
      if (!(await this.cap(sid)) || this.clock() >= entry.deadline) return "hangup";
    } catch { return "hangup"; }
    if (this.usage && !this.usage.relay()) return "hangup";
    entry.phase = "ready";
    return "connect";
  }

  claim(sid: string): number {
    const entry = this.entries.get(sid);
    if (entry?.phase !== "ready" || entry.deadline <= this.clock()) return 0;
    entry.phase = "used";
    return entry.deadline;
  }
}

// Update an existing inbound call only. No dial, retry or redirect.
export function callLimit(account: string, token: string, send = fetch) {
  if (!/^AC[a-fA-F0-9]{32}$/.test(account)) throw new Error("Invalid TWILIO_ACCOUNT_SID");
  return async (sid: string): Promise<boolean> => {
    if (!/^CA[a-fA-F0-9]{32}$/.test(sid)) return false;
    const response = await send("https://api.twilio.com/2010-04-01/Accounts/" + account + "/Calls/" + sid + ".json", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(4000),
      headers: { Authorization: "Basic " + Buffer.from(account + ":" + token).toString("base64") },
      body: new URLSearchParams({ TimeLimit: String(LIMIT) }),
    });
    if (!response.ok) { await response.body?.cancel(); return false; }
    const call = await response.json() as { sid?: string; account_sid?: string; direction?: string };
    return call.sid === sid && call.account_sid === account && call.direction === "inbound";
  };
}
