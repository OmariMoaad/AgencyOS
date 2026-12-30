const none = "–";
export const money = (n: number | null | undefined, digits?: number) =>
  n == null ? none : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits ?? (Math.abs(n) < 100 ? 2 : 0), minimumFractionDigits: digits ?? (Math.abs(n) < 100 && !Number.isInteger(n) ? 2 : 0) }).format(n);
/** Short form for axes and tight spaces: $240K. */
export const moneyShort = (n: number | null | undefined) => (n == null ? none : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(n));
export const num = (n: number | null | undefined) => (n == null ? none : new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(n));
export const compact = (n: number | null | undefined) => (n == null ? none : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n));
export const pct = (n: number | null | undefined, digits = 0) => (n == null ? none : `${(n * 100).toFixed(digits)}%`);
export const times = (n: number | null | undefined) => (n == null ? none : `${n.toFixed(2)}×`);
export const timestamp = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
