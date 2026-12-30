/**
 * THE ONE PLACE TO CHANGE "TODAY".
 *
 * The task fixes today as Monday 11 January 2027 so that everyone's late /
 * at-risk results can be compared. Change the default below, or run with
 * APP_TODAY=2027-01-15 npm run dev, to see the app on another day.
 */
const DEFAULT_TODAY = "2027-01-11";

export function getToday(): string {
  const value = process.env.APP_TODAY?.trim() || DEFAULT_TODAY;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`APP_TODAY must look like YYYY-MM-DD, got "${value}"`);
  }
  return value;
}

/**
 * Timestamp used for history entries: the configured "today" combined with
 * the real time of day. Using the real clock would stamp changes in
 * December 2026, before most of the orders were even received.
 */
export function appNow(): Date {
  const real = new Date();
  const [y, m, d] = getToday().split("-").map(Number);
  return new Date(
    y,
    m - 1,
    d,
    real.getHours(),
    real.getMinutes(),
    real.getSeconds(),
    real.getMilliseconds(),
  );
}
