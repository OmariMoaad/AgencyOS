// shortcut: every "day" is a UTC day, switch to the organization timezone when a client needs local-day reporting.
export const DAY_MS = 86_400_000;
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => isoDay(new Date(Date.parse(day) + n * DAY_MS));
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
export const today = () => isoDay(new Date());

export interface Range { from: string; to: string }
/** The last `days` complete days, so a half-finished today never looks like a drop. */
export const lastDays = (days: number, now = today()): Range => ({ from: addDays(now, -days), to: addDays(now, -1) });
/** The range of equal length right before this one. */
export const previousRange = ({ from, to }: Range): Range => {
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
};
