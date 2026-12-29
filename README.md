# First Work Call

Phone and offline practice for English learners who have just arrived in Canada and need to rehearse a work phone call.

The keyboard simulator runs offline. The separate voice service handles inbound practice calls and updates their duration limit via Twilio.

## Scene

You are Jamie Ellison, a new team member at the fictional Harbour & Hearth Café in Toronto. You call your supervisor, Riley Moss, to move a Saturday shift to Sunday. Riley is a gender-neutral fictional name. The conversation is in English and is meant to last up to two minutes. This round has this one scene.

You can type freely. There is no button menu. Riley asks one question at a time and may offer another time if you say no. If you correct a date or time, only the corrected arrangement is kept. The shift changes only when you explicitly confirm a slot that is actually open. After the call, you get a recap and one more natural wording of a sentence you said. Pronunciation is not scored.

## Fixed schedule

Dates are fixtures, so the recap does not depend on today's date.

| Shift | Status |
| --- | --- |
| Saturday 12 December 2026, 09:00–17:00 | Your current shift |
| Sunday 13 December 2026, 09:00–17:00 | Unavailable |
| Sunday 13 December 2026, 10:00–18:00 | Available. Riley offers this first if you do not name a time. |
| Sunday 13 December 2026, 13:00–21:00 | Available alternative |

## Run the demo

Use Node.js 22 and npm. Install dependencies once with network access. The tests, keyboard practice and Relay simulation then run offline without credentials.

```sh
npm ci
npm run typecheck
npm test
npm run demo:relay
npm start
```

Type "Goodbye" to finish. Run `npm run demo` to replay the scripted examples.

## Try the phone exercise

Use the project number and temporary demo code supplied separately by the organizer or operator. The demo line is closed unless explicitly enabled. Normal carrier charges may apply.

1. Call from a phone that sends caller ID. Enter the eight digits if prompted. After the speech processing notice, press 1 to agree or hang up. Use fictional details only.
2. After Riley greets you, try “Help me phrase my request in English.” Then say “I have a scheduling conflict at work.”
3. Ask “Please say those times again.” Interrupt the offer with “Sunday one PM to nine PM.”
4. Check the new hours before saying “Yes, please.” Say “Goodbye” and stay on for the recap and a language tip.

## How Riley responds

Twilio Voice sends a signed inbound webhook. After consent, ConversationRelay streams speech events over a secure WebSocket. The session hub tracks interruptions per call and waits for final transcripts. A local TypeScript dialogue manager combines an intent classifier, schedule resolution and explicit confirmation. Relay speaks the response.

[The classifier](src/dialogue/intent.ts) trains a multinomial Naive Bayes model once on 32 short, fictional English examples. It routes requests for language help, a repeat or a shift change. It uses unique known words, additive smoothing, equal class priors and a minimum likelihood margin. Low evidence falls back to the dialogue rules. This is a small scenario-specific model. It can miss unfamiliar phrasing and has no independent accuracy benchmark. It never confirms a shift or chooses hours. No external language-model account is needed.

[CallSession](src/dialogue/session.ts) handles times and agreement. A changed offer requires a fresh yes. “One PM to nine PM” has explicit hours. “One to nine” needs clarification. A bare yes that cuts off a proposal triggers a readback. The fictional schedule lives in memory. Each call starts fresh.

## Voice operator setup

Use a dedicated Twilio Voice number with ConversationRelay enabled. Install development dependencies too, since the voice service uses tsx. Run one process behind a TLS reverse proxy. Forward the public HTTPS POST route and WSS upgrade route to the loopback listener. Preserve form bodies and the Twilio signature header. Point the number's incoming Voice webhook at the exact configured HTTPS URL using POST only after a dry run. No outbound dialer is included.

`npm run voice` reads the exported environment, not a dotenv file. See [.env.example](.env.example).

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
cost after a supervised test. See [Verification](#verification) for the live judge-mode test.

### Optional judge window

Keep the existing private settings. Add all four variables together only on a separate supervised instance.

- `FWC_JUDGE_NUMBER` is the dedicated Twilio destination in E.164 form. It must match the signed To field.
- `FWC_JUDGE_CODE` is a new eight-digit string generated privately. Use a disposable code unique to this demo. Twilio may retain keypad input in its request records. Never reuse an account PIN or publish the code.
- `FWC_JUDGE_UNTIL` is an absolute UTC deadline in YYYY-MM-DDTHH:mm:ssZ format. Set it to cover the full authorized judging window.
- `FWC_USAGE_FILE` is the absolute path to a persistent, private usage file. Existing judge deployments need this fourth setting before restart. Private mode without a judge window requires no change.

Only the allowlisted test callers bypass the demo code. Other callers need a valid E.164 caller ID, the correct destination and the code before the separate consent prompt. A bad code ends the call. The code and consent time count towards the local 120-second deadline. At expiry new visitor calls are rejected. To disable immediately, remove the webhook, remove all four judge settings, restart and verify an unlisted caller is rejected. Restore the prior configuration if verification fails.

### Judge usage safeguards

Run exactly one process with one writer. Before enabling routing, provision a private persistent directory outside the repository, writable inside the service sandbox. For example, under systemd use `StateDirectory=fwc-judge` and `StateDirectoryMode=0700` in the service section. Set `FWC_USAGE_FILE=/var/lib/fwc-judge/usage`. As the service user, with the variable exported, initialize it **once** in the prepared directory:

```sh
node --input-type=module -e 'import {writeFileSync} from "node:fs"; writeFileSync(process.env.FWC_USAGE_FILE, "", {flag:"wx",mode:0o600})'
```

Never truncate, rotate or recreate this file on startup or rollback. Test in the same sandbox with a separate disposable file and offline fixtures before opening the webhook. Missing or invalid state prevents judge startup. A write failure blocks new admissions and Relay reservations. Disconnect routing and investigate before restarting.

- Before prompting, allow up to four calls per caller in ten minutes and twelve total per minute. These rolling limits use in-memory caller tags and reset on restart.
- Across restarts, allow up to 180 admissions (including wrong codes) and 75 Relay reservations (after consent and duration checks, before connecting). Both limits include allowlisted calls on this instance. Each reservation appends just one byte, A or R. Failed connections still count. Either exhausted budget blocks new calls, including legitimate judges.
- Service logs report counters on startup and warn at 50%, 80% and 100%. Monitor them and set separate billing alerts. These counts do not cap dollar charges. Answered calls can cost money before code entry. Keep an operator able to disconnect routing. Do not publish logs, webhook bodies, caller IDs or recordings.

## Verification

On December 26, 2026, an 81-second Twilio loopback call tested the judge path with a scripted synthetic caller. The caller entered the eight-digit demo code and pressed 1 after the notice. The test used a separate recording-enabled demo configuration. The operator restored the previous configuration and closed the test line afterward.

1. Jamie asked for help phrasing a request. Riley modelled a question. Jamie then said, “I have a scheduling conflict at work.” Riley began offering Sunday morning.
2. Jamie interrupted with “Sunday, 1 PM to 9 PM.” The test log recorded `relay_interrupt`. Riley read back the revised hours and asked for confirmation.
3. Only after “Yes, please” did Riley confirm the fictional shift. After “Goodbye,” the recap preserved the new hours and suggested “Could you read that shift back to me?”

The test harness timed the interruption. This run verified the live call flow with synthetic speech. It did not measure performance across human accents or independent phone networks. The [offline smoke test](#barge-in-smoke-test) exercises additional confirmation cases without placing a call.

## License

[MIT](LICENSE) © 2026 Ke Yang. Use fictional data only.

## Example transcripts

Examples of four situations live in [examples/transcripts.md](examples/transcripts.md).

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
