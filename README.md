# First Work Call (第一通工作电话)

Local practice for English learners who have just arrived in Canada and need to rehearse a work phone call.

This round is a **local simulator only**. You type what you would say. A fictional supervisor answers in short English. The app does not place phone calls, connect to Twilio, buy a number, or call any network API.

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

The voice process is separate and stays off unless you configure it:

```bash
npm run voice
```

Without `TWILIO_AUTH_TOKEN`, `TWILIO_WEBHOOK_URL`, and `PUBLIC_WEBSOCKET_URL`, that command exits and does not listen. It does not accept unsigned webhooks.

## 真机尚未验证

A real inbound call has not been placed. This phase does not buy a number, upgrade an account, deploy a public server, or submit the hackathon entry.

### What Jeff configures before the first real call

1. Create or open the Twilio account. A trial account cannot use Conversation Relay. See the limitation note below.
2. Accept the Predictive and Generative AI/ML Features Addendum in Voice settings: [Conversation Relay onboarding](https://www.twilio.com/docs/voice/conversationrelay/onboarding).
3. Choose a public `https://` webhook URL and a public `wss://` URL. Put them in an uncommitted `.env` copied from `.env.example`.
4. Put `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` in that `.env`. The auth token is used only to validate `X-Twilio-Signature` on the Voice webhook and the WebSocket handshake.
5. Point a TwiML App or phone number Voice webhook at `POST` `TWILIO_WEBHOOK_URL`. The signed URL must match that value exactly.
6. Set `PUBLIC_WEBSOCKET_URL` to the same `wss://` URL returned in the TwiML `<ConversationRelay>` noun.
7. Optionally set `TWILIO_ACTION_URL` for the `<Connect action>` callback. That route also checks the signature.
8. Run `npm run voice` only on the machine that should receive those requests. Do not commit the filled `.env`.

Calls are not recorded. Raw transcripts are not written to disk. Each `CallSid` has its own dialogue session. Only a final caller transcript (`prompt.last === true`) advances the scene. Before the relay session ends, Riley speaks the shift recap and one more natural wording of a sentence the caller actually said.

### Trial account limit

Conversation Relay is not available on a Twilio trial, so a first real inbound Conversation Relay call cannot be completed on a trial account.

- Devpost rules: "Some Twilio features, including Conversation Relay, are not available on trial accounts." [https://twilio.devpost.com/rules](https://twilio.devpost.com/rules)
- Trial terms list 75 voice minutes, and list Conversation Relay only under post-upgrade free units (30), not under the trial unit table. [https://www.twilio.com/docs/usage/trials](https://www.twilio.com/docs/usage/trials)
- Onboarding also requires accepting the AI/ML addendum before `<ConversationRelay>` can be used. [https://www.twilio.com/docs/voice/conversationrelay/onboarding](https://www.twilio.com/docs/voice/conversationrelay/onboarding)

Lowest-cost path, not taken here: request the free hackathon promo code described in the Devpost rules, then apply it when upgrading the trial. After an upgrade, Twilio's trial page says Conversation Relay includes 30 post-upgrade free units, and the first month of a US Local or US/Canada toll-free number is free. This project did not upgrade, buy a number, or redeem a code.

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
| `src/transport/adapter.ts` | Session adapter interface. `local-text` is implemented. `twilio-voice` is reserved and has no implementation |
| `src/transport/local-text.ts` | Keyboard adapter used by the CLI and the tests |
| `src/cli.ts` | Local command-line entry |

A later Twilio Voice round can implement the same `SessionAdapter` and pass transcribed speech into it. Copy `.env.example` only in that later round. Those variables are comments, they are not read, and this repo has no secrets.

## Fictional data

Harbour & Hearth Café, Jamie Ellison, and Riley Moss are invented. The schedule is invented. Do not add real employee names, phone numbers, or workplace schedules.
