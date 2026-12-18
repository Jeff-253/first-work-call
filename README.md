# First Work Call (第一通工作电话)

Local practice for English learners who have just arrived in Canada and need to rehearse a work phone call.

The keyboard simulator runs offline. The separate voice service handles inbound practice calls and updates their duration limit via Twilio.

## Scene

You are Jamie Ellison, a new team member at the fictional Harbour & Hearth Café in Toronto. You call your supervisor, Riley Moss, to move a Saturday shift to Sunday. Riley is a gender-neutral fictional name. The conversation is in English and is meant to last about two or three minutes. This round has this one scene.

You can type freely. There is no button menu. Riley asks one question at a time and may offer another time if you say no. If you correct a date or time, only the corrected arrangement is kept. The shift changes only when you explicitly confirm a slot that is actually open. After the call, you get a recap and one more natural wording of a sentence you said. Pronunciation is not scored.

## Fixed schedule

Dates are fixtures, so the recap does not depend on today's date.

| Shift | Status |
| --- | --- |
| Saturday 12 December 2026, 09:00–17:00 | Your current shift |
| Sunday 13 December 2026, 09:00–17:00 | Unavailable |
| Sunday 13 December 2026, 10:00–18:00 | Available. Riley offers this first if you do not name a time. |
| Sunday 13 December 2026, 13:00–21:00 | Available alternative |

## Install

Requires Node.js 20 or newer.

```bash
npm install
```

## Start

From the repo root:

```bash
npm start
```

Type your lines at the `You:` prompt. Type `goodbye` to hang up.

Replay a recorded player script:

```bash
npm start -- --script examples/scripts/happy-path.txt
```

Replay every example:

```bash
npm run demo
```

## Test

```bash
npm test
```

Optional type check:

```bash
npm run typecheck
```

## 本地模拟

Install and run with no API key and no network. Node.js 20 or newer is required.

```bash
npm install
npm test
npm run typecheck
npm start
npm run demo
npm run demo:relay
```

`npm start` is the keyboard simulator. `npm run demo` replays the text scripts, including `examples/scripts/sunday-at-3pm.txt`. `npm run demo:relay` feeds simulated Conversation Relay messages through the voice adapter. Neither command places a phone call.

The voice process is separate from the text simulator:

```bash
npm run voice
```

That command runs `tsx src/transport/twilio/server.ts`. It reads variables already present in the process environment. It does not load a `.env` file. Writing values into `.env` does nothing until those variables are exported in the same shell.

### Restricted inbound test

Use a single process and a protected environment file. Set TWILIO_AUTH_TOKEN,
TWILIO_ACCOUNT_SID, TWILIO_WEBHOOK_URL (exact public HTTPS POST URL),
PUBLIC_WEBSOCKET_URL (WSS), FWC_CALLER_KEY and FWC_ALLOWED_TAGS.
TWILIO_ACTION_URL is optional. PORT defaults to 3000. Missing gate settings
prevent startup. Stage new settings before restarting, and retain the previous
release for rollback.

Generate a separate random key (32 random bytes as hex). Each allowed tag is
HMAC-SHA256 of the exact caller ID in E.164 format including +, using the
hex key as UTF-8 text, output as lowercase hex. Separate tags with commas.
On a trusted Bash terminal, write a fresh single-caller configuration to a
**new private file** (never commit it). Do not enable shell tracing.

```bash
set +x
umask 077
read -rs -p 'Test caller (+countrycode...): ' caller
printf '%s' "$caller" | node --input-type=module -e '
import {randomBytes,createHmac} from "node:crypto";
import {readFileSync} from "node:fs";
const from=readFileSync(0,"utf8");
if (!/^\+[1-9]\d{7,14}$/.test(from)) process.exit(1);
const key=randomBytes(32).toString("hex");
console.log("FWC_CALLER_KEY="+key);
console.log("FWC_ALLOWED_TAGS="+createHmac("sha256",key).update(from).digest("hex"));
' > caller.env.private
unset caller
```

Move both lines securely into the protected service configuration, remove
the temporary file and keep all credentials off Git. Caller ID can be spoofed.
Only enable routing during a supervised test window. Use a dedicated number.
Get informed consent in advance and retain a separate minimal consent record.
Review [Twilio onboarding](https://www.twilio.com/docs/voice/conversationrelay/onboarding)
before enabling live traffic.

Signed inbound POST → caller check → spoken disclosure → DTMF 1 on the
same URL → update the existing inbound Call with TimeLimit=120 → Relay.
Allow outbound HTTPS to api.twilio.com. A failed update ends the call.
Only one WebSocket setup can claim the approved CallSid. A local timer
also ends Relay 120 seconds after the first webhook, including consent time.
No automatic dialing. No app audio recording or transcript storage.
This does not cap total charges across calls. Check actual call duration and
cost after a supervised test. Live carrier behavior remains unverified.

## Verification

- **本地模拟验证** — the text CLI, the automated tests, and the simulated Conversation Relay scenarios run on this machine with no API key and no network.
- **真机尚未验证** — not verified on a real phone or a live Twilio call.

## Example transcripts

Recorded dialogues for the four required situations live in [examples/transcripts.md](examples/transcripts.md).

| Situation | Player script |
| --- | --- |
| 1. Happy path: Saturday moves to Sunday 13:00–21:00 | [examples/scripts/happy-path.txt](examples/scripts/happy-path.txt) |
| 2. Player rejects the first offer, then confirms the alternative | [examples/scripts/reject-alternative.txt](examples/scripts/reject-alternative.txt) |
| 3. Player corrects a wrong time; only the correction is kept | [examples/scripts/correction.txt](examples/scripts/correction.txt) |
| 4. Unclear date, unavailable slot, or no explicit agreement | [examples/scripts/unclear.txt](examples/scripts/unclear.txt), [examples/scripts/unavailable.txt](examples/scripts/unavailable.txt), [examples/scripts/not-confirmed.txt](examples/scripts/not-confirmed.txt) |
| Hedged yes, then goodbye | [examples/scripts/hesitation.txt](examples/scripts/hesitation.txt) |
| A date that is not on the roster | [examples/scripts/off-roster-date.txt](examples/scripts/off-roster-date.txt) |
| Correction to a time that is not on the roster | [examples/scripts/correction-off-roster.txt](examples/scripts/correction-off-roster.txt) |
| Yes, but the player does not know yet | [examples/scripts/hesitation-dont-know.txt](examples/scripts/hesitation-dont-know.txt) |
| Yes, only if a condition is met | [examples/scripts/conditional-yes.txt](examples/scripts/conditional-yes.txt) |
| Yes, but a different date | [examples/scripts/instead-date.txt](examples/scripts/instead-date.txt) |
| Unambiguous yes, please | [examples/scripts/yes-please.txt](examples/scripts/yes-please.txt) |

Situation 4 is three short calls, one for each way a change can fail. Each recap says that no shift change was made. A hedged yes, a date that is not on the roster, and a correction that was never re-confirmed also end with no shift change.

## Layout

Shift data, confirmation state, and outcome rules stay separate from dialogue.

| Path | Role |
| --- | --- |
| `src/domain/` | Schedule lookup, confirmation state, and the rule that a change counts only after an explicit confirmation of an available slot |
| `src/dialogue/` | Parsing, one-question turns, recap text, and the English suggestion |
| `src/fixtures/harbour-hearth.ts` | Fictional café, people, and the fixed December 2026 shifts |
| `src/transport/adapter.ts` | Session adapter interface for `local-text` and `twilio-voice` |
| `src/transport/local-text.ts` | Keyboard adapter used by the CLI and the tests |
| `src/transport/twilio/` | Conversation Relay webhook, signature check, and per-call session hub |
| `src/cli.ts` | Local command-line entry |

`.env.example` is comments only. `npm run voice` does not read that file or a filled `.env`. It reads variables already exported in the environment. Do not commit real tokens or webhook URLs.

## Fictional data

Harbour & Hearth Café, Jamie Ellison, and Riley Moss are invented. The schedule is invented. Do not add real employee names, phone numbers, or workplace schedules.

### Barge-in smoke test

Run `npm run demo:relay` offline. In the interruption scenario, ask to change
Saturday's shift. Cut off the morning offer with “Yes, Sunday 1 pm to 9 pm”.
Expect the supervisor to read back 13:00–21:00 and ask for confirmation.
Only a new “Yes, please” should confirm it. Repeat but hang up before saying
yes and expect no change. A bare yes during an interrupted offer triggers
a full read-back. Wait for it to finish before confirming.

The simulator injects the interrupt event. It cannot verify live audio cutoff,
speech recognition, or Twilio billing. For a live check, verify those separately
and listen for the final recap. Closing speech is intentionally non-interruptible.
