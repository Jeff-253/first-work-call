import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import type { CallResult } from "../src/dialogue/session.js";
import { harbourHearthSchedule } from "../src/fixtures/harbour-hearth.js";
import { createLocalTextAdapter } from "../src/transport/local-text.js";
import type { SessionAdapter } from "../src/transport/adapter.js";

export function loadScript(name: string): string[] {
  const path = new URL(`../examples/scripts/${name}.txt`, import.meta.url);
  return readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

export function startScript(name: string): { adapter: SessionAdapter; lines: string[] } {
  const lines = loadScript(name);
  const adapter = createLocalTextAdapter(harbourHearthSchedule);
  adapter.start();
  return { adapter, lines };
}

export function runScript(name: string): CallResult {
  const { adapter, lines } = startScript(name);
  for (const line of lines) {
    if (adapter.ended()) break;
    adapter.playerSays(line);
  }
  return adapter.finish();
}

export function assertOneQuestionPerTurn(result: CallResult): void {
  for (const turn of result.transcript) {
    if (turn.speaker !== "supervisor") continue;
    const questions = turn.text.match(/\?/g)?.length ?? 0;
    assert.ok(questions <= 1, `Supervisor asked ${questions} questions: ${turn.text}`);
  }
}

export function assertCoachingUsesPlayerLine(result: CallResult): void {
  const playerLines = result.transcript.filter((turn) => turn.speaker === "player").map((turn) => turn.text);
  assert.ok(result.coaching.original.length > 0);
  assert.ok(playerLines.includes(result.coaching.original));
  assert.notEqual(result.coaching.suggestion, result.coaching.original);
  assert.equal(Object.hasOwn(result.coaching, "score"), false);
  assert.equal(Object.hasOwn(result.coaching, "pronunciationScore"), false);
}
