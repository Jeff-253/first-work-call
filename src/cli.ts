import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";
import { harbourHearthSchedule } from "./fixtures/harbour-hearth.js";
import type { CallResult } from "./dialogue/session.js";
import { createLocalTextAdapter } from "./transport/local-text.js";

const schedule = harbourHearthSchedule;
const adapter = createLocalTextAdapter(schedule);

console.log("First Work Call (第一通工作电话) — local simulator");
console.log("This round does not place a phone call and does not use Twilio.");
console.log(`${schedule.workplace}, ${schedule.city}. You are ${schedule.playerName}.`);
console.log(`Your supervisor is ${schedule.supervisorName}. Type goodbye to end.\n`);
console.log(`Riley: ${adapter.start()}`);

const scriptFlag = process.argv.indexOf("--script");
if (scriptFlag >= 0) {
  const file = process.argv[scriptFlag + 1];
  if (!file) {
    console.error("Usage: npm start -- --script examples/scripts/happy-path.txt");
    process.exit(1);
  }
  const lines = readScript(file);
  for (const line of lines) {
    if (adapter.ended()) break;
    console.log(`You: ${line}`);
    console.log(`Riley: ${adapter.playerSays(line)}`);
  }
  printResult(adapter.finish());
} else {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.setPrompt("You: ");
  rl.prompt();
  rl.on("line", (line) => {
    const text = line.trim();
    if (!text) {
      rl.prompt();
      return;
    }
    console.log(`Riley: ${adapter.playerSays(text)}`);
    if (adapter.ended()) {
      rl.close();
      return;
    }
    rl.prompt();
  });
  rl.on("close", () => {
    printResult(adapter.finish());
  });
}

function readScript(file: string): string[] {
  const source = readFileSync(file, "utf8");
  return source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

function printResult(result: CallResult): void {
  console.log("\n--- Recap ---");
  console.log(result.recap);
  console.log("\n--- More natural English ---");
  if (result.coaching.original) {
    console.log(`You said: ${result.coaching.original}`);
    console.log(`Try: ${result.coaching.suggestion}`);
  } else {
    console.log(result.coaching.suggestion);
  }
  console.log(`\nOutcome: ${result.outcome.achieved ? "shift change confirmed" : "no shift change"}`);
}
