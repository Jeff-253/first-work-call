import type { WebSocket } from "ws";
import type { CallGate } from "./gate.js";
import type { ConversationRelayHub } from "./hub.js";
import { parseRelayMessage } from "./protocol.js";

export function bindSocket(ws: WebSocket, gate: CallGate, hub: ConversationRelayHub): void {
  const socketId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  // Optional, anonymous diagnostics. Measures app handling only, not audio latency.
  const timing = process.env.FWC_RELAY_TIMING === "1";
  const started = performance.now();
  let deadline = 0;
  let timer = setTimeout(() => ws.terminate(), 5000);
  ws.on("error", () => ws.terminate());
  ws.on("message", (data) => {
    const message = parseRelayMessage(data.toString());
    if (!deadline) {
      if (message?.type !== "setup" || !(deadline = gate.claim(message.callSid))) return ws.terminate();
      clearTimeout(timer);
      timer = setTimeout(() => {
        hub.disconnect(socketId);
        if (ws.readyState === ws.OPEN) {
          ws.send(JSON.stringify({ type: "end" }));
          ws.close();
        }
      }, Math.max(0, deadline - Date.now()));
    } else if (message?.type === "setup" || Date.now() >= deadline) {
      return ws.terminate();
    }
    const received = performance.now();
    const outbound = hub.ingest(socketId, message);
    for (const item of outbound) ws.send(JSON.stringify(item));
    if (timing && (message?.type === "interrupt" || outbound.length > 0)) {
      console.info(JSON.stringify({
        event: message?.type === "interrupt" ? "relay_interrupt" : "reply_queued",
        elapsedMs: Math.round(received - started),
        appMs: Math.round(performance.now() - received),
      }));
    }
  });
  ws.on("close", () => {
    clearTimeout(timer);
    hub.disconnect(socketId);
  });
}
