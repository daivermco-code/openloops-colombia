import { addDays, toIsoDate, weekday, weekdayNameEs } from "./dates";

/**
 * Colombian public holidays (días festivos), as set by Ley 51 de 1983, the
 * "Ley Emiliani". Three kinds of days:
 *
 * - fixed: always on their date;
 * - moved: when they do not fall on a Monday they move to the next Monday;
 * - Easter based: counted from Easter Sunday; some of them also move to Monday.
 */

export const FIRST_SUPPORTED_YEAR = 1984;
export const LAST_SUPPORTED_YEAR = 2199;

export type HolidayRule = "fixed" | "moved_to_monday" | "easter";

export interface Holiday {
  /** `YYYY-MM-DD` of the day off. */
  date: string;
  /** Spanish name, as it is written on Colombian calendars. */
  name: string;
  /** English name, for agents and users that do not read Spanish. */
  nameEn: string;
  rule: HolidayRule;
  /** The date of the celebration before the Ley Emiliani moved it, when it moved. */
  originalDate?: string;
  /** Spanish name of the day of the week, such as `lunes`. */
  weekday: string;
}

interface FixedDay {
  month: number;
  day: number;
  name: string;
  nameEn: string;
  moves: boolean;
}

const FIXED_DAYS: FixedDay[] = [
  {
    month: 1,
    day: 1,
    name: "Año Nuevo",
    nameEn: "New Year's Day",
    moves: false,
  },
  {
    month: 1,
    day: 6,
    name: "Día de los Reyes Magos",
    nameEn: "Epiphany",
    moves: true,
  },
  {
    month: 3,
    day: 19,
    name: "Día de San José",
    nameEn: "Saint Joseph's Day",
    moves: true,
  },
  {
    month: 5,
    day: 1,
    name: "Día del Trabajo",
    nameEn: "Labour Day",
    moves: false,
  },
  {
    month: 6,
    day: 29,
    name: "San Pedro y San Pablo",
    nameEn: "Saints Peter and Paul",
    moves: true,
  },
  {
    month: 7,
    day: 20,
    name: "Día de la Independencia",
    nameEn: "Independence Day",
    moves: false,
  },
  {
    month: 8,
    day: 7,
    name: "Batalla de Boyacá",
    nameEn: "Battle of Boyacá",
    moves: false,
  },
  {
    month: 8,
    day: 15,
    name: "La Asunción de la Virgen",
    nameEn: "Assumption of Mary",
    moves: true,
  },
  {
    month: 10,
    day: 12,
    name: "Día de la Raza",
    nameEn: "Columbus Day",
    moves: true,
  },
  {
    month: 11,
    day: 1,
    name: "Día de Todos los Santos",
    nameEn: "All Saints' Day",
    moves: true,
  },
  {
    month: 11,
    day: 11,
    name: "Independencia de Cartagena",
    nameEn: "Independence of Cartagena",
    moves: true,
  },
  {
    month: 12,
    day: 8,
    name: "Día de la Inmaculada Concepción",
    nameEn: "Immaculate Conception",
    moves: false,
  },
  {
    month: 12,
    day: 25,
    name: "Navidad",
    nameEn: "Christmas Day",
    moves: false,
  },
];

interface EasterDay {
  /** Days after Easter Sunday of the celebration itself. */
  offset: number;
  name: string;
  nameEn: string;
  moves: boolean;
}

const EASTER_DAYS: EasterDay[] = [
  { offset: -3, name: "Jueves Santo", nameEn: "Maundy Thursday", moves: false },
  { offset: -2, name: "Viernes Santo", nameEn: "Good Friday", moves: false },
  {
    offset: 39,
    name: "Ascensión del Señor",
    nameEn: "Ascension Day",
    moves: true,
  },
  { offset: 60, name: "Corpus Christi", nameEn: "Corpus Christi", moves: true },
  {
    offset: 68,
    name: "Sagrado Corazón de Jesús",
    nameEn: "Sacred Heart",
    moves: true,
  },
];

/** Easter Sunday of a Gregorian year (anonymous Gregorian algorithm). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

/** The same day when it is a Monday, otherwise the next Monday. */
function nextMonday(date: Date): Date {
  const daysToMonday = (8 - weekday(date)) % 7;
  return addDays(date, daysToMonday);
}

function assertSupportedYear(year: number): void {
  if (
    !Number.isInteger(year) ||
    year < FIRST_SUPPORTED_YEAR ||
    year > LAST_SUPPORTED_YEAR
  ) {
    throw new Error(
      `Validation failed: year must be an integer from ${FIRST_SUPPORTED_YEAR} (first year of the Ley Emiliani) to ${LAST_SUPPORTED_YEAR}`,
    );
  }
}

function buildHoliday(
  celebration: Date,
  moves: boolean,
  rule: HolidayRule,
  name: string,
  nameEn: string,
): Holiday {
  const dayOff = moves ? nextMonday(celebration) : celebration;
  const holiday: Holiday = {
    date: toIsoDate(dayOff),
    name,
    nameEn,
    rule,
    weekday: weekdayNameEs(dayOff),
  };
  if (dayOff.getTime() !== celebration.getTime()) {
    holiday.originalDate = toIsoDate(celebration);
  }
  return holiday;
}

const cache = new Map<number, readonly Holiday[]>();

/** The 18 public holidays of a year in Colombia, sorted by date. */
export function colombianHolidays(year: number): Holiday[] {
  assertSupportedYear(year);
  const cached = cache.get(year);
  if (cached) return cached.map((holiday) => ({ ...holiday }));

  const easter = easterSunday(year);
  const holidays: Holiday[] = [
    ...FIXED_DAYS.map((day) =>
      buildHoliday(
        new Date(Date.UTC(year, day.month - 1, day.day)),
        day.moves,
        day.moves ? "moved_to_monday" : "fixed",
        day.name,
        day.nameEn,
      ),
    ),
    ...EASTER_DAYS.map((day) =>
      buildHoliday(
        addDays(easter, day.offset),
        day.moves,
        "easter",
        day.name,
        day.nameEn,
      ),
    ),
  ].sort((left, right) => left.date.localeCompare(right.date));

  cache.set(
    year,
    Object.freeze(holidays.map((holiday) => Object.freeze({ ...holiday }))),
  );
  return holidays;
}

/** The holidays that fall on a date (usually none, rarely two). */
export function holidaysOn(isoDate: string): Holiday[] {
  const year = Number(isoDate.slice(0, 4));
  return colombianHolidays(year).filter((holiday) => holiday.date === isoDate);
}
