import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { judgeUsage, UsageGuard } from "../src/transport/twilio/usage.js";
import { callerTag, CallGate } from "../src/transport/twilio/gate.js";

const key = "fixture-".repeat(5);
const owner = "+15005550101";
const from = "+15005550102";
const tags = callerTag(key, owner);
const config = { code: "02345678", number: "+15005550103", until: 9_000_000 };
const sid = (i: number) => "CA" + String(i).padStart(32, "0");
const quiet = () => {};
function file(t: TestContext, content = "") {
  const dir = mkdtempSync(join(tmpdir(), "fwc-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "usage");
  writeFileSync(path, content, { mode: 0o600 });
  return path;
}
function makeGate(path: string, warn = (_line: string) => {}, cap = async () => true) {
  return new CallGate(key, tags, cap, () => 1, config, judgeUsage(path, warn));
}

test("judge access requires explicit persistent state in the server", t => {
  assert.throws(() => new CallGate(key, tags, async () => true, Date.now, config));
  for (const path of [undefined, "relative", file(t) + ".missing", file(t, "R"), file(t, "AX"),
      file(t, "A".repeat(181)), file(t, "AR".repeat(76))]) assert.throws(() => judgeUsage(path, quiet));
  const path = file(t);
  symlinkSync(path, path + ".link");
  assert.throws(() => judgeUsage(path + ".link", quiet));
  chmodSync(path, 0o644);
  assert.throws(() => judgeUsage(path, quiet));
});

test("sliding limits expire at exact boundaries and rejected calls do not reserve", () => {
  const counts = { A: 0, R: 0 };
  const usage = new UsageGuard(counts, quiet, quiet);
  for (let i = 0; i < 4; i++) assert.ok(usage.admit("a", 0));
  assert.equal(usage.admit("a", 59999), false);
  for (let i = 0; i < 8; i++) assert.ok(usage.admit("other" + i, 59999));
  assert.equal(usage.admit("b", 59999), false);
  assert.ok(usage.admit("b", 60000));
  assert.equal(usage.admit("a", 599999), false);
  assert.ok(usage.admit("a", 600000));
  assert.equal(counts.A, 14);
});

test("one reservation per active SID, even for wrong codes, no caller or digits on disk", async t => {
  const path = file(t);
  const gate = makeGate(path);
  const decide = (i: number, digit?: string) => gate.decide(sid(i), from, digit, config.number);
  assert.equal(await decide(1, "1"), "reject");
  assert.equal(await gate.decide(sid(1), from, undefined, owner), "reject");
  assert.equal(await decide(1), "code");
  assert.equal(await decide(1), "code");
  assert.equal(await decide(1, "00000000"), "hangup");
  for (let i = 2; i <= 4; i++) assert.equal(await decide(i), "code");
  assert.equal(await decide(5), "reject");
  assert.equal(await decide(2, config.code), "ask");
  assert.equal(await decide(2, "1"), "connect");
  assert.equal(readFileSync(path, "utf8"), "AAAAR");
});

test("cumulative admission ceiling survives restart and covers private bypass", async t => {
  const path = file(t, "A".repeat(179));
  const gate = makeGate(path);
  assert.equal(await gate.decide(sid(1), owner), "ask");
  assert.equal(await gate.decide(sid(2), from, undefined, config.number), "reject");
  assert.equal(await gate.decide(sid(1), owner, "1"), "connect");
  assert.equal(await makeGate(path).decide(sid(3), owner), "reject");
});

test("parallel consent callbacks cannot take the last Relay slot twice", async t => {
  const path = file(t, "AR".repeat(74));
  const gate = makeGate(path);
  for (const i of [1, 2]) await gate.decide(sid(i), owner);
  const results = await Promise.all([1, 2].map(i => gate.decide(sid(i), owner, "1")));
  assert.deepEqual(results.sort(), ["connect", "hangup"]);
  assert.equal(makeGate(path).claim(sid(1)), 0);
  assert.equal(await makeGate(path).decide(sid(3), owner), "reject");
});

test("failed duration cap does not spend Relay budget", async t => {
  const path = file(t);
  const gate = makeGate(path, quiet, async () => false);
  await gate.decide(sid(1), owner);
  assert.equal(await gate.decide(sid(1), owner, "1"), "hangup");
  assert.equal(readFileSync(path, "utf8"), "A");
});

test("storage loss stops both consent and admission without retrying or logging secrets", async t => {
  const path = file(t);
  const lines: string[] = [];
  const gate = makeGate(path, line => lines.push(line));
  await gate.decide(sid(1), owner);
  unlinkSync(path);
  assert.equal(await gate.decide(sid(1), owner, "1"), "hangup");
  assert.equal(gate.claim(sid(1)), 0);
  assert.equal(await gate.decide(sid(2), from, undefined, config.number), "reject");
  assert.equal(lines.filter(s => s.includes("storage error")).length, 1);
  for (const value of [owner, from, config.code, tags, sid(1), path]) assert.ok(!lines.join("").includes(value));
});

test("aggregate warnings at 50, 80 and 100 percent only once per counter", t => {
  const logs: string[] = [];
  const path = file(t);
  const usage = judgeUsage(path, line => logs.push(line));
  for (let i = 0; i < 180; i++) {
    assert.ok(usage.admit("tag", i * 600001));
    if (i >= 105) assert.ok(usage.relay());
  }
  assert.equal(usage.relay(), false);
  for (const name of ["admissions", "relay"]) {
    for (const percent of [50, 80, 100])
      assert.equal(logs.filter(s => s.includes(name + " " + percent + "%")).length, 1);
  }
});
