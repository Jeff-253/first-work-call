import { closeSync, constants, fstatSync, fsyncSync, openSync, readFileSync, writeSync } from "node:fs";
import { isAbsolute } from "node:path";

// Single-process service. Each byte is a reservation, not a billing record.
// Never create a fresh budget implicitly after a restart or storage failure.
const limits = { A: 180, R: 75 };
type Kind = keyof typeof limits;
type Recent = { tag: string; at: number };
type Warn = (message: string) => void;

export function judgeUsage(path: string | undefined, warn: Warn = console.warn): UsageGuard {
  if (!path || !isAbsolute(path)) throw new Error("Set FWC_USAGE_FILE to an absolute path");
  const filename = path;
  const flags = constants.O_RDWR | constants.O_APPEND | constants.O_NOFOLLOW | constants.O_NONBLOCK;
  const fd = openSync(path, flags);
  const original = fstatSync(fd);
  let history: string;
  try {
    if (!original.isFile() || original.nlink !== 1 || (original.mode & 0o777) !== 0o600 ||
        original.size > limits.A + limits.R) throw new Error("Invalid usage file or permissions");
    history = readFileSync(fd, "latin1");
  } finally { closeSync(fd); }
  const counts = { A: 0, R: 0 };
  for (const mark of history) {
    if ((mark !== "A" && mark !== "R") || ++counts[mark] > limits[mark] || counts.R > counts.A)
      throw new Error("Invalid usage history");
  }

  function append(mark: Kind): void {
    const file = openSync(filename, flags);
    try {
      const info = fstatSync(file);
      if (info.dev !== original.dev || info.ino !== original.ino || info.nlink !== 1 ||
          (info.mode & 0o777) !== 0o600 || info.size !== counts.A + counts.R)
        throw new Error("Usage file changed");
      if (writeSync(file, mark) !== 1) throw new Error("Incomplete usage write");
      fsyncSync(file);
    } finally { closeSync(file); }
  }
  warn(`FWC usage at startup: admissions=${counts.A}/${limits.A} relay=${counts.R}/${limits.R}`);
  return new UsageGuard(counts, append, warn);
}

export class UsageGuard {
  private recent: Recent[] = [];
  private blocked = false;
  private nextWarning = -Infinity;

  constructor(private counts: Record<Kind, number>, private append: (mark: Kind) => void,
              private warn: Warn) {}

  admit(tag: string, now: number): boolean {
    this.recent = this.recent.filter(item => item.at > now - 600_000);
    if (this.recent.filter(item => item.tag === tag).length >= 4 ||
        this.recent.filter(item => item.at > now - 60_000).length >= 12) {
      if (now >= this.nextWarning) {
        this.warn("FWC incoming rate limit reached");
        this.nextWarning = now + 60_000;
      }
      return false;
    }
    if (this.counts.R >= limits.R || !this.reserve("A")) return false;
    this.recent.push({ tag, at: now });
    return true;
  }

  relay(): boolean {
    return this.counts.R < this.counts.A && this.reserve("R");
  }

  private reserve(kind: Kind): boolean {
    if (this.blocked || this.counts[kind] >= limits[kind]) return false;
    try { this.append(kind); }
    catch {
      this.blocked = true;
      this.warn("FWC usage storage error. New admissions and Relay connections stopped.");
      return false;
    }
    const used = ++this.counts[kind];
    for (const percent of [50, 80, 100]) {
      if (used === Math.ceil(limits[kind] * percent / 100)) {
        const name = kind === "A" ? "admissions" : "relay";
        this.warn(`FWC ${name} ${percent}% (${used}/${limits[kind]})`);
      }
    }
    return true;
  }
}
