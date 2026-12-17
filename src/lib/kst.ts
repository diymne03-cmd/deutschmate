// Single source of truth for every "today" / day boundary / quiet-hours decision.
// Korea has no DST, so a fixed +9h offset is exact. Dates are "YYYY-MM-DD" strings, same as Postgres `date`.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** KST calendar date containing the instant `at`. */
export function kstDate(at: Date = new Date()): string {
  return new Date(at.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

export function kstToday(): string {
  return kstDate();
}

/** KST hour (0–23) of the instant `at`. */
export function kstHour(at: Date = new Date()): number {
  return new Date(at.getTime() + KST_OFFSET_MS).getUTCHours();
}

/** Calendar arithmetic on a "YYYY-MM-DD" date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** True for a real calendar date in "YYYY-MM-DD" form (rejects 2026-02-30). Use on untrusted input. */
export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Hour is inside [start, end) in KST, wrapping past midnight when start > end. start === end means "off". */
export function isQuietHour(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

export function isQuietNow(
  profile: { quiet_start_hour: number; quiet_end_hour: number },
  at: Date = new Date(),
): boolean {
  return isQuietHour(kstHour(at), profile.quiet_start_hour, profile.quiet_end_hour);
}
