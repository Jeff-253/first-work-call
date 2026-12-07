# Example transcripts

These calls were produced by the local simulator. Player lines are the scripts in `examples/scripts/`. Riley Moss is the fictional supervisor at Harbour & Hearth Café in Toronto. Nothing here was spoken on a real phone.

Replay any script from the repo root:

```bash
npm start -- --script examples/scripts/happy-path.txt
```

## 1. Happy path

Script: `examples/scripts/happy-path.txt`

The player asks to move Saturday 12 December 2026, 09:00–17:00 to Sunday 13 December 2026, 13:00–21:00, then confirms that slot.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: I want move my Saturday 12 December shift to Sunday 13 December, 13:00 to 21:00.

Riley: You want Sunday 13 December 2026, 13:00–21:00. Can you confirm that?

You: Yes, I confirm the change.

Riley: You're confirmed for Sunday 13 December 2026, 13:00–21:00. I'll update the schedule.

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: Shift change confirmed. Your shift moves from Saturday 12 December 2026, 09:00–17:00 to Sunday 13 December 2026, 13:00–21:00.

More natural English:

You said: I want move my Saturday 12 December shift to Sunday 13 December, 13:00 to 21:00.

Try: I'd like to move my Saturday 12 December shift to Sunday 13 December, 13:00 to 21:00.

Outcome: shift change confirmed

## 2. Reject the first offer, then confirm an alternative

Script: `examples/scripts/reject-alternative.txt`

Riley first offers Sunday 13 December 2026, 10:00–18:00. The player rejects it. The saved shift is the alternative, Sunday 13 December 2026, 13:00–21:00.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: I need to change my Saturday shift.

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: No, that time doesn't work for me.

Riley: How about Sunday 13 December 2026, 13:00–21:00?

You: Yes, that works. Please change it.

Riley: You're confirmed for Sunday 13 December 2026, 13:00–21:00. I'll update the schedule.

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: Shift change confirmed. Your shift moves from Saturday 12 December 2026, 09:00–17:00 to Sunday 13 December 2026, 13:00–21:00.

More natural English:

You said: No, that time doesn't work for me.

Try: That time doesn't work for me. Could we look at another time?

Outcome: shift change confirmed

## 3. Wrong time, then a correction

Script: `examples/scripts/correction.txt`

The player first confirms Sunday 13 December 2026, 10:00–18:00, then corrects the time. Only Sunday 13 December 2026, 13:00–21:00 is kept. The 10:00–18:00 arrangement is discarded, and the earlier confirmation does not carry over.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Please move my Saturday shift to Sunday 13 December, 10:00 to 18:00.

Riley: You want Sunday 13 December 2026, 10:00–18:00. Can you confirm that?

You: Yes, I confirm.

Riley: You're confirmed for Sunday 13 December 2026, 10:00–18:00. I'll update the schedule.

You: Sorry, I meant Sunday 13 December, 13:00 to 21:00.

Riley: Got it — only Sunday 13 December 2026, 13:00–21:00. Can you confirm that?

You: Yes, I confirm that corrected time.

Riley: You're confirmed for Sunday 13 December 2026, 13:00–21:00. I'll update the schedule.

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: Shift change confirmed. Your shift moves from Saturday 12 December 2026, 09:00–17:00 to Sunday 13 December 2026, 13:00–21:00.

More natural English:

You said: Sorry, I meant Sunday 13 December, 13:00 to 21:00.

Try: I gave you the wrong time. I meant Sunday 13 December, 13:00 to 21:00.

Outcome: shift change confirmed

## 4. No shift change

A change is saved only when the player explicitly confirms a slot that is actually available. These three calls fail that rule. Each recap says that no shift change was made.

### 4a. The date is unclear

Script: `examples/scripts/unclear.txt`

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: I want move my shift to another time, but I don't know the day.

Riley: Which date and time would you like instead?

You: Sometime soon. I'm not sure.

Riley: I still need a clear date and time. What day and hours do you want?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. The date and time were not clear. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: I want move my shift to another time, but I don't know the day.

Try: I'd like to move my shift to another time, but I don't know the day.

Outcome: no shift change

### 4b. The requested slot is unavailable

Script: `examples/scripts/unavailable.txt`

Sunday 13 December 2026, 09:00–17:00 is on the schedule and is not open. Confirming it does not move the shift.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Please move my Saturday shift to Sunday 13 December, 09:00 to 17:00.

Riley: Sunday 13 December 2026, 09:00–17:00 is unavailable. Do you want a different time?

You: Yes, I confirm Sunday 13 December, 09:00 to 17:00.

Riley: I can't book Sunday 13 December 2026, 09:00–17:00. Do you want a different time?

You: No. Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. The requested slot is not available. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Please move my Saturday shift to Sunday 13 December, 09:00 to 17:00.

Try: Could I move my Saturday shift to Sunday 13 December, 09:00 to 17:00.

Outcome: no shift change

### 4c. The player never explicitly agrees

Script: `examples/scripts/not-confirmed.txt`

Riley offers Sunday 13 December 2026, 10:00–18:00. The player does not agree, so that offer is not saved.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: I need to change my Saturday shift.

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Maybe. I'll think about it.

Riley: Sunday 13 December 2026, 10:00–18:00 is still the offer. Do you want that slot?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. You did not explicitly confirm a shift change. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Maybe. I'll think about it.

Try: I need a little time to think about it. I'll call you back to confirm.

Outcome: no shift change

## 5. Hedged yes

Script: `examples/scripts/hesitation.txt`

"Yes, but I haven't decided yet" is not an agreement. Riley still offers Sunday 13 December 2026, 10:00–18:00, and the shift stays on Saturday.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, but I haven't decided yet.

Riley: Sunday 13 December 2026, 10:00–18:00 is still the offer. Do you want that slot?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. You did not explicitly confirm a shift change. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: no shift change

## 6. A date that is not on the roster

Script: `examples/scripts/off-roster-date.txt`

Sunday 20 December 2026 is not rewritten as 13 December. That date is not on the roster, so nothing is booked.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, Sunday December 20 from 10 am to 6 pm.

Riley: 20 December 2026, 10:00–18:00 is not on the roster. What day and hours do you want?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. The date and time were not clear. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: no shift change

## 7. Correction to a time that is not on the roster

Script: `examples/scripts/correction-off-roster.txt`

The player agrees to 10:00–18:00, then corrects to Sunday 15:00–23:00. That time is not on the roster, and the earlier yes is withdrawn.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes please.

Riley: You're confirmed for Sunday 13 December 2026, 10:00–18:00. I'll update the schedule.

You: Sorry, I meant Sunday from 3 to 11 pm.

Riley: Sunday, 15:00–23:00 is not on the roster. What day and hours do you want?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. The date and time were not clear. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Sorry, I meant Sunday from 3 to 11 pm.

Try: I gave you the wrong time. I meant Sunday from 3 to 11 pm.

Outcome: no shift change

## 8. Yes, but I don't know yet

Script: `examples/scripts/hesitation-dont-know.txt`

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, but I don't know yet.

Riley: Sunday 13 December 2026, 10:00–18:00 is still the offer. Do you want that slot?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. You did not explicitly confirm a shift change. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: no shift change

## 9. Yes, if I can get a ride

Script: `examples/scripts/conditional-yes.txt`

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, if I can get a ride.

Riley: Sunday 13 December 2026, 10:00–18:00 depends on that. Do you want that slot?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. You did not explicitly confirm a shift change. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: no shift change

## 10. Yes, December 20 instead

Script: `examples/scripts/instead-date.txt`

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, December 20 instead.

Riley: 20 December 2026 is not on the roster. What day and hours do you want?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. The date and time were not clear. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: no shift change

## 11. Unambiguous yes, please

Script: `examples/scripts/yes-please.txt`

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, please.

Riley: You're confirmed for Sunday 13 December 2026, 10:00–18:00. I'll update the schedule.

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: Shift change confirmed. Your shift moves from Saturday 12 December 2026, 09:00–17:00 to Sunday 13 December 2026, 10:00–18:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: shift change confirmed

## 12. Yes, Sunday at 3 pm

Script: `examples/scripts/sunday-at-3pm.txt`

A start time with no end time does not book the 10:00–18:00 offer, and no end time is invented.

Riley: Hi Jamie, this is Riley at Harbour & Hearth. What do you need today?

You: Could I change my Saturday shift?

Riley: I can move you to Sunday 13 December 2026, 10:00–18:00. Does that work?

You: Yes, Sunday at 3 pm.

Riley: You said Sunday at 15:00, and that has no end time. What end time do you want?

You: Goodbye.

Riley: Thanks for calling. Take care.

Recap: No shift change was made. You did not explicitly confirm a shift change. You are still scheduled for Saturday 12 December 2026, 09:00–17:00.

More natural English:

You said: Could I change my Saturday shift?

Try: Could I change my Saturday shift, please?

Outcome: no shift change
