export interface RelayTwimlOptions {
  websocketUrl: string;
  actionUrl?: string;
}

/**
 * Inbound Voice TwiML for Conversation Relay.
 * Recording is left off. No <Record> noun and no record attribute.
 */
export function conversationRelayTwiml(options: RelayTwimlOptions): string {
  const action = options.actionUrl ? ` action="${escapeXml(options.actionUrl)}"` : "";
  const url = escapeXml(options.websocketUrl);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `  <Connect${action}>`,
    `    <ConversationRelay url="${url}" transcriptionLanguage="en-US" ttsLanguage="en-US" interruptible="speech" partialPrompts="true"/>`,
    "  </Connect>",
    "</Response>",
  ].join("\n");
}

export function emptyTwiml(): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<Response></Response>';
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
