// Temporary demo access only. The keypad code is not an account credential.
export interface JudgingWindow {
  code: string;
  until: number;
  number: string;
}
export function judgingWindow(env: NodeJS.ProcessEnv): JudgingWindow | undefined {
  const { FWC_JUDGE_CODE: code, FWC_JUDGE_UNTIL: date, FWC_JUDGE_NUMBER: number } = env;
  if (!code && !date && !number) return;
  if (!code || !/^\d{8}$/.test(code) || !number || !/^\+[1-9]\d{7,14}$/.test(number)
      || !date || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(date)
      || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString() !== date.replace("Z", ".000Z")) {
    throw new Error("Invalid judge configuration. Provide an eight-digit code, E.164 destination and UTC deadline.");
  }
  return { code, until: Date.parse(date), number };
}
