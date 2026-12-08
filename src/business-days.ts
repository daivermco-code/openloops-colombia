import {
  addDays,
  parseIsoDate,
  toIsoDate,
  weekday,
  weekdayNameEs,
} from "./dates";
import { Holiday, holidaysOn } from "./holidays";

export interface BusinessDayOptions {
  /**
   * Counts Saturdays as business days. Off by default: for legal terms and
   * most offices in Colombia a business day (día hábil) runs Monday to Friday.
   */
  saturdaysAreBusinessDays?: boolean;
}

export interface DayInfo {
  date: string;
  weekday: string;
  isBusinessDay: boolean;
  /** Why it is not a business day, when it is not. */
  reason?: "weekend" | "holiday";
  holidays: Holiday[];
}

/** Upper bound so a model cannot make the agent loop over centuries. */
export const MAX_BUSINESS_DAYS = 1000;

export function describeDay(
  isoDate: string,
  options: BusinessDayOptions = {},
): DayInfo {
  const date = parseIsoDate(isoDate);
  const iso = toIsoDate(date);
  const holidays = holidaysOn(iso);
  const day = weekday(date);
  const isWeekend =
    day === 0 || (day === 6 && !options.saturdaysAreBusinessDays);
  const info: DayInfo = {
    date: iso,
    weekday: weekdayNameEs(date),
    isBusinessDay: !isWeekend && holidays.length === 0,
    holidays,
  };
  if (holidays.length > 0) info.reason = "holiday";
  else if (isWeekend) info.reason = "weekend";
  return info;
}

export interface AddBusinessDaysResult {
  start: string;
  days: number;
  result: string;
  weekday: string;
  /** Holidays that were skipped on the way, so the answer can be explained. */
  skippedHolidays: Holiday[];
}

/**
 * Moves `days` business days from `start`: forward when positive, backward when
 * negative. The start day itself is never counted, as in "within 5 business
 * days of the invoice". With 0 it returns the start when it is a business day,
 * or the next business day when it is not.
 */
export function addBusinessDays(
  start: string,
  days: number,
  options: BusinessDayOptions = {},
): AddBusinessDaysResult {
  if (!Number.isInteger(days) || Math.abs(days) > MAX_BUSINESS_DAYS) {
    throw new Error(
      `Validation failed: days must be an integer from -${MAX_BUSINESS_DAYS} to ${MAX_BUSINESS_DAYS}`,
    );
  }
  let current = parseIsoDate(start);
  const step = days < 0 ? -1 : 1;
  let remaining = Math.abs(days);
  const skipped = new Map<string, Holiday>();

  const visit = (date: Date): boolean => {
    const info = describeDay(toIsoDate(date), options);
    for (const holiday of info.holidays)
      skipped.set(`${holiday.date}|${holiday.name}`, holiday);
    return info.isBusinessDay;
  };

  if (remaining === 0) {
    while (!visit(current)) current = addDays(current, 1);
  }
  while (remaining > 0) {
    current = addDays(current, step);
    if (visit(current)) remaining -= 1;
  }

  return {
    start: toIsoDate(parseIsoDate(start)),
    days,
    result: toIsoDate(current),
    weekday: weekdayNameEs(current),
    skippedHolidays: [...skipped.values()],
  };
}
