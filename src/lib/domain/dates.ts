/**
 * Calendar-date helpers working on "YYYY-MM-DD" strings.
 *
 * Everything is done in UTC so the result never depends on the machine's
 * time zone (an IST laptop and a UTC server must agree on what "Monday" is).
 * Working days are Monday to Friday; public holidays are ignored, as the
 * task says.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const d = toUtc(value);
  // Rejects things like 2027-02-30 that Date would silently roll over.
  return toIso(d) === value;
}

function toUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addCalendarDays(iso: string, days: number): string {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

export function isWorkingDay(iso: string): boolean {
  const day = toUtc(iso).getUTCDay(); // 0 = Sunday, 6 = Saturday
  return day !== 0 && day !== 6;
}

/**
 * The date of the n-th working day after `iso` (not counting `iso` itself).
 * addWorkingDays(x, 0) is x. This matches the task's "Day 1 is the first
 * working day after the order is received", including orders received at
 * the weekend: Saturday + 1 working day = Monday.
 */
export function addWorkingDays(iso: string, n: number): string {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`addWorkingDays expects a whole number >= 0, got ${n}`);
  }
  let current = iso;
  let counted = 0;
  while (counted < n) {
    current = addCalendarDays(current, 1);
    if (isWorkingDay(current)) counted++;
  }
  return current;
}

/**
 * Signed number of working days from `from` to `to`.
 *  - positive: `to` is that many working days in the future
 *  - 0: same day (or no working day in between, e.g. Sat -> Sun)
 *  - negative: `to` is in the past; -1 means "one working day late"
 * Counts the working days in the half-open range (earlier, later].
 */
export function workingDaysBetween(from: string, to: string): number {
  if (from === to) return 0;
  const forward = from < to;
  let current = forward ? from : to;
  const end = forward ? to : from;
  let count = 0;
  while (current < end) {
    current = addCalendarDays(current, 1);
    if (isWorkingDay(current)) count++;
  }
  return forward ? count : -count;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-11" -> "Mon 11 Jan 2027" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = toUtc(iso);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "2027-01-11" -> "11 January 2027" (for customers) */
export function formatDateLong(iso: string): string {
  return toUtc(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
