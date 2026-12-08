/**
 * Calendar dates without time zones.
 *
 * A Colombian holiday is a calendar day, not an instant, so every date here is
 * a plain `YYYY-MM-DD` string and the arithmetic runs on UTC midnights. That
 * keeps the results the same on a server in Bogotá, in Virginia or in Tokyo.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Parses `YYYY-MM-DD` into a UTC date, or throws if the day does not exist. */
export function parseIsoDate(value: string): Date {
  const match = ISO_DATE.exec(value.trim());
  if (!match) {
    throw new Error(
      `Validation failed: "${value}" is not a date in the format YYYY-MM-DD`,
    );
  }
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Validation failed: "${value}" is not a real calendar day`);
  }
  return date;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** 0 is Sunday and 6 is Saturday, as in `Date.prototype.getUTCDay`. */
export function weekday(date: Date): number {
  return date.getUTCDay();
}

const WEEKDAY_NAMES_ES = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

export function weekdayNameEs(date: Date): string {
  return WEEKDAY_NAMES_ES[weekday(date)];
}
