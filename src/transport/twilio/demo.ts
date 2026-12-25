import { harbourHearthSchedule } from "../../fixtures/harbour-hearth.js";
import { ConversationRelayHub } from "./hub.js";
import type { RelayOutbound } from "./protocol.js";

const scenarios: Array<{ title: string; lines: string[]; interruptBefore?: number }> = [
  {
    title: "Successful shift change",
    lines: ["Could I change my Saturday shift?", "Yes, please.", "Goodbye."],
  },
  {
    title: "Player did not agree",
    lines: ["Could I change my Saturday shift?", "Maybe. I'll think about it.", "Goodbye."],
  },
  {
    title: "Player changes the time",
    lines: [
      "Please move my Saturday shift to Sunday 13 December, 10:00 to 18:00.",
      "Yes, I confirm.",
      "Sorry, I meant Sunday 13 December, 13:00 to 21:00.",
      "Yes, I confirm that corrected time.",
      "Goodbye.",
    ],
  },
  {
    title: "Caller interrupts the morning offer and proposes the afternoon",
    interruptBefore: 1,
    lines: ["Could I change my Saturday shift?", "Yes, Sunday 1 pm to 9 pm", "Yes, please.", "Goodbye."],
  },
  {
    title: "Language help, scheduling conflict and spoken hours",
    interruptBefore: 3,
    lines: ["Help me phrase my request in English", "I have a scheduling conflict at work",
      "Please say those times again", "Sunday one p.m. to nine p.m.", "Yes, please.", "Goodbye."],
  },
  {
    title: "Partial speech is ignored",
    lines: [],
  },
];

for (const [index, scenario] of scenarios.entries()) {
  const hub = new ConversationRelayHub(harbourHearthSchedule);
  const sid = `CA-demo-${index}`;
  console.log(`\n=== ${scenario.title} ===`);
  print(hub.ingest(sid, { type: "setup", callSid: sid }));
  if (scenario.title.startsWith("Partial")) {
    print(hub.ingest(sid, { type: "prompt", voicePrompt: "Yes, please.", last: false, turnState: "interim" }));
    console.log("(no tokens for the partial transcript)");
    print(hub.ingest(sid, { type: "prompt", voicePrompt: "Could I change my Saturday shift?", last: true }));
    print(hub.disconnect(sid));
    continue;
  }
  for (const [turn, line] of scenario.lines.entries()) {
    if (turn === scenario.interruptBefore) {
      console.log("(caller interrupts)");
      print(hub.ingest(sid, { type: "interrupt" }));
    }
    console.log(`Caller: ${line}`);
    print(hub.ingest(sid, { type: "prompt", voicePrompt: line, last: true }));
  }
}

function print(messages: RelayOutbound[]): void {
  for (const message of messages) {
    if (message.type === "text") console.log(`Riley: ${message.token}`);
    else console.log(`Relay: end ${message.handoffData}`);
  }
}
