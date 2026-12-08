import { BaseParams, Tool } from "openloops/tools";
import {
  addBusinessDays,
  describeDay,
  MAX_BUSINESS_DAYS,
} from "./business-days";
import {
  colombianHolidays,
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
} from "./holidays";
import { checkNit } from "./nit";

export const validateNitTool = new Tool({
  name: "validate_colombian_nit",
  description:
    "Checks the check digit (dígito de verificación, DV) of a Colombian NIT, the tax id of the DIAN. " +
    "Give the NIT as the user wrote it, such as 900.123.456-7. With a DV it says whether the NIT is valid; " +
    "without one it returns the DV the NIT should have. It only checks the arithmetic, it does not ask the DIAN whether the company exists.",
  destructive: false,
  parameters: {
    type: "object",
    properties: {
      nit: {
        type: "string",
        description:
          "The NIT, with or without dots and with or without the check digit after a hyphen",
      },
    },
    required: ["nit"],
    additionalProperties: false,
  },
  handler: async (params: BaseParams & { nit: string }) => ({
    data: checkNit(params.nit),
  }),
});

export const colombianHolidaysTool = new Tool({
  name: "colombian_holidays",
  description:
    "Lists the public holidays (días festivos) of Colombia for a year, with the days the Ley Emiliani moves to Monday " +
    "and the ones counted from Easter. Use it instead of guessing: most holidays change date every year.",
  destructive: false,
  parameters: {
    type: "object",
    properties: {
      year: {
        type: "integer",
        description: `Year from ${FIRST_SUPPORTED_YEAR} to ${LAST_SUPPORTED_YEAR}`,
      },
    },
    required: ["year"],
    additionalProperties: false,
  },
  handler: async (params: BaseParams & { year: number }) => {
    const holidays = colombianHolidays(params.year);
    return { data: { year: params.year, count: holidays.length, holidays } };
  },
});

export const checkBusinessDayTool = new Tool({
  name: "check_colombian_business_day",
  description:
    "Says whether a date is a business day (día hábil) in Colombia, and if not, whether it is a weekend or which holiday it is.",
  destructive: false,
  parameters: {
    type: "object",
    properties: {
      date: { type: "string", description: "Date as YYYY-MM-DD" },
      saturdaysAreBusinessDays: {
        type: "boolean",
        description:
          "True when the business works on Saturdays. Defaults to false (Monday to Friday)",
      },
    },
    required: ["date"],
    additionalProperties: false,
  },
  handler: async (
    params: BaseParams & { date: string; saturdaysAreBusinessDays?: boolean },
  ) => ({
    data: describeDay(params.date, {
      saturdaysAreBusinessDays: params.saturdaysAreBusinessDays,
    }),
  }),
});

export const addBusinessDaysTool = new Tool({
  name: "add_colombian_business_days",
  description:
    "Counts business days in Colombia from a date, skipping weekends and Colombian holidays: due dates, delivery times, " +
    "legal terms. The start day is not counted. Use a negative number to count backwards.",
  destructive: false,
  parameters: {
    type: "object",
    properties: {
      date: { type: "string", description: "Start date as YYYY-MM-DD" },
      days: {
        type: "integer",
        description: `Business days to add, from -${MAX_BUSINESS_DAYS} to ${MAX_BUSINESS_DAYS}`,
      },
      saturdaysAreBusinessDays: {
        type: "boolean",
        description:
          "True when the business works on Saturdays. Defaults to false (Monday to Friday)",
      },
    },
    required: ["date", "days"],
    additionalProperties: false,
  },
  handler: async (
    params: BaseParams & {
      date: string;
      days: number;
      saturdaysAreBusinessDays?: boolean;
    },
  ) => ({
    data: addBusinessDays(params.date, params.days, {
      saturdaysAreBusinessDays: params.saturdaysAreBusinessDays,
    }),
  }),
});

/** Every tool of the package, to register them in one call. */
export const colombiaTools: readonly Tool[] = Object.freeze([
  validateNitTool,
  colombianHolidaysTool,
  checkBusinessDayTool,
  addBusinessDaysTool,
]);
