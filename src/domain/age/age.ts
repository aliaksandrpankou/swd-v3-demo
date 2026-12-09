// Age as `years;months` (lata;miesiące), computed from the birth date and the examination date.

/** A calendar date without time or time zone. `month` is 1-12. */
export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface Age {
  readonly years: number;
  /** 0-11. */
  readonly months: number;
}

/** Parses `YYYY-MM-DD` (the value of an `<input type="date">`). Returns null for anything else. */
export function parseCalendarDate(text: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function formatCalendarDate(date: CalendarDate): string {
  const pad = (n: number, width: number) => String(n).padStart(width, "0");
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/** Negative when `a` is before `b`, zero when equal, positive when after. */
export function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * THE MONTH-END RULE, kept in this one place: whether the month that ends on the examination date
 * already counts, given the day of the month of the birth.
 *
 * Current rule, an assumption for the demo built from INC-002 rule 11 ("whole months; on the same
 * day of a later month the month already counts"): a month counts once the examination day of the
 * month reaches the birth day of the month. A birth day that the examination month does not have
 * (31 in a 30-day month, 29-31 in February) is reached only on the first day of the next month:
 * - born 31.01: on 28.02 the age is 0;0, on 01.03 it is 0;1;
 * - born 29.02: in a common year the new year of age starts on 01.03, on 28.02 it is still the old one.
 *
 * Alternative, art. 112 of the Polish Civil Code (Kodeks cywilny): a period counted in months or
 * years ends on the day that corresponds by number to the start day, and when that day does not
 * exist in the last month, on the last day of that month. Under it a missing birth day is reached
 * on the last day of the month:
 * - born 31.01: on 28.02 the age is already 0;1;
 * - born 29.02: on 28.02 of a common year the new age has already started.
 * To switch, return `examination.day >= Math.min(birthDay, daysInMonth(examination.year, examination.month))`.
 *
 * Which rule applies is an open question for the client (INC-002 rule 11), not a code decision.
 */
function monthReached(birthDay: number, examination: CalendarDate): boolean {
  return examination.day >= birthDay;
}

/**
 * Whole years and whole months from the birth date to the examination date, or null when the
 * birth date is after the examination date. On the birthday the age is already the new one
 * (`5;0`, never `4;12`). Month ends follow `monthReached` above.
 */
export function ageBetween(birth: CalendarDate, examination: CalendarDate): Age | null {
  if (compareCalendarDates(birth, examination) > 0) return null;
  let totalMonths = (examination.year - birth.year) * 12 + (examination.month - birth.month);
  if (!monthReached(birth.day, examination)) totalMonths -= 1;
  return { years: Math.floor(totalMonths / 12), months: totalMonths % 12 };
}

/** `10;5`. */
export function formatAge(age: Age): string {
  return `${age.years};${age.months}`;
}

export function ageInMonths(age: Age): number {
  return age.years * 12 + age.months;
}

/** The ages a tool is meant for, both bounds included. */
export interface AgeRange {
  readonly min: Age;
  readonly max: Age;
}

export function isAgeInRange(age: Age, range: AgeRange): boolean {
  const months = ageInMonths(age);
  return months >= ageInMonths(range.min) && months <= ageInMonths(range.max);
}

/** `2;0–85;11`, with an en dash. */
export function formatAgeRange(range: AgeRange): string {
  return `${formatAge(range.min)}–${formatAge(range.max)}`;
}
