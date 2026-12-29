import { judgeUsage } from "./usage.js";
import { judgingWindow } from "./judging.js";
import { CallGate, callLimit } from "./gate.js";
import { bindSocket } from "./socket.js";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { WebSocketServer } from "ws";
import { harbourHearthSchedule } from "../../fixtures/harbour-hearth.js";
import { acceptRelayHandshake, handleRelayAction, handleVoiceWebhook } from "./http.js";
import { ConversationRelayHub } from "./hub.js";

/**
 * Local voice entry. It refuses to listen unless TWILIO_AUTH_TOKEN is set,
 * so an unsigned webhook is never accepted. This file is not started by tests.
 */
const authToken = process.env.TWILIO_AUTH_TOKEN ?? "";
const publicWebhookUrl = process.env.TWILIO_WEBHOOK_URL ?? "";
const publicWebsocketUrl = process.env.PUBLIC_WEBSOCKET_URL ?? "";
const actionUrl = process.env.TWILIO_ACTION_URL || undefined;
const port = Number(process.env.PORT ?? "3000");

if (!authToken || !publicWebhookUrl || !publicWebsocketUrl) {
  console.error("Refusing to start. Set TWILIO_AUTH_TOKEN, TWILIO_WEBHOOK_URL, and PUBLIC_WEBSOCKET_URL.");
  console.error("Do not start this server for the local text simulator. Use npm start and npm test instead.");
  process.exit(1);
}

const windowConfig = judgingWindow(process.env);
const gate = new CallGate(process.env.FWC_CALLER_KEY ?? "", process.env.FWC_ALLOWED_TAGS ?? "",
  callLimit(process.env.TWILIO_ACCOUNT_SID ?? "", authToken), Date.now, windowConfig,
  windowConfig ? judgeUsage(process.env.FWC_USAGE_FILE) : undefined);
const hub = new ConversationRelayHub(harbourHearthSchedule);
const server = createServer((request, response) => {
  void routeHttp(request, response).catch(() => { response.writeHead(500).end(); });
});
const sockets = new WebSocketServer({ noServer: true });

server.on("upgrade", (request, socket, head) => {
  const signature = headerValue(request, "x-twilio-signature");
  if (!acceptRelayHandshake(authToken, signature, publicWebsocketUrl)) {
    socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  sockets.handleUpgrade(request, socket, head, (ws) => {
    bindSocket(ws, gate, hub);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Voice webhook listening on 127.0.0.1:${port}. Recording is off. No public deploy was performed.`);
});

async function routeHttp(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (request.method !== "POST") { response.writeHead(405).end(); return; }
  const params = await readForm(request);
  const signature = headerValue(request, "x-twilio-signature");
  const voiceRequest = { signature, publicUrl: publicWebhookUrl, params };
  const result = actionUrl && (url.pathname === "/voice/action" || url.pathname === new URL(actionUrl).pathname)
    ? handleRelayAction({ ...voiceRequest, publicUrl: actionUrl ?? publicWebhookUrl }, authToken)
    : await handleVoiceWebhook(voiceRequest, {
      gate,
      authToken,
      websocketUrl: publicWebsocketUrl,
      actionUrl,
    });
  response.writeHead(result.status, { "content-type": result.contentType });
  response.end(result.body);
}

function headerValue(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

async function readForm(request: IncomingMessage): Promise<Record<string, string>> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString("utf8")));
}
