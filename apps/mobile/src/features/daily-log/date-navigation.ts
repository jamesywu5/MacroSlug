/**
 * Helpers for moving between days of the food log. Every date is a local
 * calendar day as a `YYYY-MM-DD` string, the same format as
 * `consumption_date` and `toLocalDateString`.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * Parses a `YYYY-MM-DD` string into a UTC midnight Date. Calendar math runs in
 * UTC so daylight saving changes in the device's time zone can't skip or
 * repeat a day. Returns `null` for malformed or impossible dates.
 */
function parseDate(value: string): Date | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function requireDate(value: string): Date {
  const date = parseDate(value);
  if (!date) throw new RangeError(`Expected a YYYY-MM-DD date, got ${JSON.stringify(value)}`);
  return date;
}

function formatUtcDate(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** `true` only for a real calendar date written as `YYYY-MM-DD`. */
export function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && parseDate(value) !== null;
}

/**
 * The date `days` calendar days after `date` (before it when `days` is negative).
 *
 * @throws RangeError if `date` is not a valid `YYYY-MM-DD` date or `days` is not an integer.
 */
export function shiftDate(date: string, days: number): string {
  if (!Number.isInteger(days)) throw new RangeError(`days must be an integer, got ${days}`);
  const start = requireDate(date);
  return formatUtcDate(
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + days)),
  );
}

/** `true` when `date` is after `today`. */
export function isFutureDate(date: string, today: string): boolean {
  return requireDate(date).getTime() > requireDate(today).getTime();
}

/** `false` on `today` or later, so the log never opens a day that hasn't happened. */
export function canGoToNextDay(date: string, today: string): boolean {
  return requireDate(date).getTime() < requireDate(today).getTime();
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** The first day of `date`'s month, e.g. `2026-12-01` for `2026-12-15`. */
export function getMonthStart(date: string): string {
  return `${formatUtcDate(requireDate(date)).slice(0, 8)}01`;
}

/** The first day of the month `months` months after `date`'s month. */
export function shiftMonth(date: string, months: number): string {
  if (!Number.isInteger(months)) throw new RangeError(`months must be an integer, got ${months}`);
  const start = requireDate(date);
  return formatUtcDate(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1)));
}

/** "December 2026". */
export function formatMonthLabel(date: string): string {
  const parsed = requireDate(date);
  return `${MONTH_NAMES[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
}

/** Enough weeks for any month, so the calendar is the same size for every month. */
export const MONTH_GRID_WEEKS = 6;

/**
 * The days of `date`'s month laid out in weeks starting on Sunday. Always
 * returns 6 weeks of 7 cells, so every month's grid is the same size; cells
 * outside the month are `null`.
 */
export function buildMonthGrid(date: string): (string | null)[][] {
  const first = requireDate(getMonthStart(date));
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  const cells: (string | null)[] = Array.from({ length: first.getUTCDay() }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(formatUtcDate(new Date(Date.UTC(year, month, day))));
  }
  while (cells.length < MONTH_GRID_WEEKS * 7) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** "Today", "Yesterday", "Mon, Nov 30", or "Tue, Dec 30, 2025" for another year. */
export function formatDateLabel(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === shiftDate(today, -1)) return 'Yesterday';
  const parsed = requireDate(date);
  const label = `${WEEKDAYS[parsed.getUTCDay()]}, ${MONTHS[parsed.getUTCMonth()]} ${parsed.getUTCDate()}`;
  return parsed.getUTCFullYear() === requireDate(today).getUTCFullYear()
    ? label
    : `${label}, ${parsed.getUTCFullYear()}`;
}
