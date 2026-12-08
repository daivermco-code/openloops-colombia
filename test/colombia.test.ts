import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  addBusinessDaysTool,
  blockColombianMobile,
  checkBusinessDayTool,
  checkNit,
  colombianHolidays,
  colombianHolidaysTool,
  colombiaTools,
  describeDay,
  easterSunday,
  nitCheckDigit,
  validateNitTool,
} from "../src";

const base = { actor: {} as never, sessionId: "s", answerId: "a" };

describe("easterSunday", () => {
  it.each([
    [2024, "2024-03-31"],
    [2025, "2025-04-20"],
    [2026, "2026-04-05"],
    [2038, "2038-04-25"],
  ])("%i", (year, expected) => {
    expect(easterSunday(year).toISOString().slice(0, 10)).toBe(expected);
  });
});

describe("colombianHolidays", () => {
  it("matches the official 2026 calendar", () => {
    expect(colombianHolidays(2026).map((holiday) => holiday.date)).toEqual([
      "2026-01-01",
      "2026-01-12",
      "2026-03-23",
      "2026-04-02",
      "2026-04-03",
      "2026-05-01",
      "2026-05-18",
      "2026-06-08",
      "2026-06-15",
      "2026-06-29",
      "2026-07-20",
      "2026-08-07",
      "2026-08-17",
      "2026-10-12",
      "2026-11-02",
      "2026-11-16",
      "2026-12-08",
      "2026-12-25",
    ]);
  });

  it("matches the official 2025 calendar", () => {
    expect(colombianHolidays(2025).map((holiday) => holiday.date)).toEqual([
      "2025-01-01",
      "2025-01-06",
      "2025-03-24",
      "2025-04-17",
      "2025-04-18",
      "2025-05-01",
      "2025-06-02",
      "2025-06-23",
      "2025-06-30",
      "2025-06-30",
      "2025-07-20",
      "2025-08-07",
      "2025-08-18",
      "2025-10-13",
      "2025-11-03",
      "2025-11-17",
      "2025-12-08",
      "2025-12-25",
    ]);
  });

  it("keeps the original date of a moved holiday", () => {
    const reyes = colombianHolidays(2026).find(
      (holiday) => holiday.name === "Día de los Reyes Magos",
    );
    expect(reyes).toMatchObject({
      date: "2026-01-12",
      originalDate: "2026-01-06",
      weekday: "lunes",
      rule: "moved_to_monday",
    });
  });

  it("does not move a holiday that already falls on Monday", () => {
    const sanPedro = colombianHolidays(2026).find(
      (holiday) => holiday.name === "San Pedro y San Pablo",
    );
    expect(sanPedro?.originalDate).toBeUndefined();
  });

  it("returns copies, so a caller cannot change the cache", () => {
    colombianHolidays(2026)[0].date = "changed";
    expect(colombianHolidays(2026)[0].date).toBe("2026-01-01");
  });

  it.each([1983, 2200, 2026.5])("rejects the year %s", (year) => {
    expect(() => colombianHolidays(year)).toThrow(/Validation failed/);
  });
});

describe("business days", () => {
  it("describes a weekday, a weekend and a holiday", () => {
    expect(describeDay("2026-12-07")).toMatchObject({
      isBusinessDay: true,
      weekday: "lunes",
    });
    expect(describeDay("2026-12-12")).toMatchObject({
      isBusinessDay: false,
      reason: "weekend",
    });
    expect(
      describeDay("2026-12-12", { saturdaysAreBusinessDays: true })
        .isBusinessDay,
    ).toBe(true);
    expect(describeDay("2026-12-08")).toMatchObject({
      isBusinessDay: false,
      reason: "holiday",
    });
  });

  it("skips the weekend and the 8 December holiday", () => {
    const result = addBusinessDays("2026-12-04", 2);
    expect(result.result).toBe("2026-12-09");
    expect(result.skippedHolidays.map((holiday) => holiday.name)).toEqual([
      "Día de la Inmaculada Concepción",
    ]);
  });

  it("crosses Holy Week", () => {
    expect(addBusinessDays("2026-04-01", 1).result).toBe("2026-04-06");
  });

  it("counts backwards", () => {
    expect(addBusinessDays("2026-04-06", -1).result).toBe("2026-04-01");
  });

  it("with 0 days moves a non business day to the next one", () => {
    expect(addBusinessDays("2026-12-25", 0).result).toBe("2026-12-28");
    expect(addBusinessDays("2026-12-28", 0).result).toBe("2026-12-28");
  });

  it.each(["2026-02-30", "07/12/2026", "mañana"])(
    "rejects the date %s",
    (date) => {
      expect(() => addBusinessDays(date, 1)).toThrow(/Validation failed/);
    },
  );

  it("rejects huge or fractional day counts", () => {
    expect(() => addBusinessDays("2026-12-07", 1001)).toThrow(
      /Validation failed/,
    );
    expect(() => addBusinessDays("2026-12-07", 1.5)).toThrow(
      /Validation failed/,
    );
  });
});

describe("NIT", () => {
  it.each([
    ["800197268", 4], // DIAN
    ["890903938", 8], // Bancolombia
    ["899999068", 1], // Ecopetrol
    ["860034313", 7], // Banco Davivienda
  ])("check digit of %s is %i", (nit, digit) => {
    expect(nitCheckDigit(nit)).toBe(digit);
  });

  it("accepts dots, spaces and a hyphen", () => {
    expect(checkNit(" 800.197.268-4 ")).toMatchObject({
      nit: "800197268",
      valid: true,
      formatted: "800.197.268-4",
    });
    expect(checkNit("800197268 - 4").valid).toBe(true);
  });

  it("flags a wrong check digit", () => {
    expect(checkNit("800197268-5")).toMatchObject({
      valid: false,
      checkDigit: 4,
      providedCheckDigit: 5,
    });
  });

  it("without a check digit it says which one it should have", () => {
    expect(checkNit("800197268")).toMatchObject({ valid: null, checkDigit: 4 });
  });

  it.each(["", "abc", "800-197-268", "1234567890123456-1"])(
    "rejects %j",
    (input) => {
      expect(() => checkNit(input)).toThrow(/Validation failed/);
    },
  );
});

describe("tools, as the openloops harness calls them", () => {
  it("exports four read-only tools with valid names", () => {
    expect(colombiaTools).toHaveLength(4);
    for (const tool of colombiaTools) {
      expect(tool.name).toMatch(/^[a-zA-Z0-9_-]{1,64}$/);
      expect(tool.destructive).toBe(false);
      expect(tool.origin).toBe("local");
    }
  });

  it("validates the arguments before running", () => {
    expect(validateNitTool.validate({})).toEqual([
      'Missing required argument "nit"',
    ]);
    expect(colombianHolidaysTool.validate({ year: "2026" })).toHaveLength(1);
    expect(
      addBusinessDaysTool.validate({
        date: "2026-12-07",
        days: 3,
        extra: true,
      }),
    ).toEqual(['Unknown argument "extra"']);
    expect(
      addBusinessDaysTool.validate({ date: "2026-12-07", days: 3 }),
    ).toEqual([]);
  });

  it("returns its result in data", async () => {
    await expect(
      validateNitTool.run({ ...base, nit: "890.903.938-8" }),
    ).resolves.toMatchObject({ data: { valid: true } });
    await expect(
      colombianHolidaysTool.run({ ...base, year: 2026 }),
    ).resolves.toMatchObject({ data: { count: 18 } });
    await expect(
      checkBusinessDayTool.run({ ...base, date: "2026-12-08" }),
    ).resolves.toMatchObject({ data: { reason: "holiday" } });
    await expect(
      addBusinessDaysTool.run({ ...base, date: "2026-12-04", days: 2 }),
    ).resolves.toMatchObject({ data: { result: "2026-12-09" } });
  });
});

describe("blockColombianMobile", () => {
  const run = (message: string) =>
    blockColombianMobile.run({ message } as never);

  it.each([
    "mi cel es 300 123 4567",
    "llámame al +57 310-555-1234",
    "573201234567",
    "WhatsApp: 315.123.4567",
  ])("blocks %j", async (message) => {
    await expect(run(message)).resolves.toMatchObject({ passed: false });
  });

  it.each([
    "NIT 800.197.268-4",
    "pedido 2026120700123",
    "fijo (604) 444 5555",
    "llegan 3 cajas el 2026-12-09",
  ])("lets %j pass", async (message) => {
    await expect(run(message)).resolves.toMatchObject({ passed: true });
  });

  it("can change its reply and keep its name", () => {
    const english = blockColombianMobile.withReply(
      "Please do not share phone numbers.",
    );
    expect(english.name).toBe("block_colombian_mobile");
    expect(english.reply).toBe("Please do not share phone numbers.");
  });
});
