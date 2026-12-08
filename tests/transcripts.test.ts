import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runScript } from "./helpers.js";

const recorded = readFileSync(new URL("../examples/transcripts.md", import.meta.url), "utf8");

test("recorded transcripts match the local simulator", () => {
  const scripts = [
    "happy-path",
    "reject-alternative",
    "correction",
    "unclear",
    "unavailable",
    "not-confirmed",
    "hesitation",
    "off-roster-date",
    "correction-off-roster",
    "hesitation-dont-know",
    "conditional-yes",
    "instead-date",
    "yes-please",
    "sunday-at-3pm",
  ];
  for (const name of scripts) {
    const result = runScript(name);
    for (const line of result.transcript) {
      assert.ok(recorded.includes(line.text), `examples/transcripts.md is missing a ${name} line: ${line.text}`);
    }
    assert.ok(recorded.includes(result.recap), `examples/transcripts.md is missing the ${name} recap`);
    assert.ok(recorded.includes(result.coaching.original), `examples/transcripts.md is missing the ${name} player sentence`);
    assert.ok(recorded.includes(result.coaching.suggestion), `examples/transcripts.md is missing the ${name} suggestion`);
  }
  assert.match(recorded, /Happy path/);
  assert.match(recorded, /No shift change/);
});
