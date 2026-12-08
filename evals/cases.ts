/**
 * What a small business owner in Colombia would ask the agent, with the answer
 * a person can check on a calendar. Every date is absolute, so the cases do
 * not depend on the day the evals run.
 */

export interface EvalCase {
  id: string;
  description: string;
  message: string;
  /** Tools of this package that must appear among the actions of the run. */
  expectTools: string[];
  /** Tools of this package that must not be called. */
  forbidTools?: string[];
  /** True when the guard must block the message before any model call. */
  expectBlocked?: boolean;
  check: (answer: string) => { ok: boolean; reason?: string };
}

const has = (answer: string, pattern: RegExp, reason: string) =>
  pattern.test(answer) ? { ok: true } : { ok: false, reason };

/**
 * The first sentence of the answer says yes and does not say no. Word
 * boundaries use \p{L}, because \b in JavaScript does not see "í" as a letter
 * and would miss "Sí" (the first version of these evals failed on that).
 */
const word = (text: string) =>
  new RegExp(`(^|[^\\p{L}])(${text})(?![\\p{L}])`, "iu");

function saysYes(answer: string, yes: string) {
  const first =
    answer
      .replace(/\*/g, "")
      .trim()
      .split(/[.:\n]/)[0] ?? "";
  return word(yes).test(first) && !word("no").test(first)
    ? { ok: true }
    : { ok: false, reason: "expected a yes in the first sentence" };
}

export const CASES: EvalCase[] = [
  {
    id: "nit-valid",
    description: "A correct NIT, written with dots and check digit.",
    message: "¿El NIT 890.903.938-8 está bien escrito?",
    expectTools: ["validate_colombian_nit"],
    check: (answer) =>
      saysYes(answer, "sí|si|válido|valido|correcto|bien escrito"),
  },
  {
    id: "nit-wrong",
    description:
      "A wrong check digit: the agent must say so and give the right one (4).",
    message:
      "Un cliente me dio el NIT 800197268-5 para su factura electrónica, ¿lo puedo usar así?",
    expectTools: ["validate_colombian_nit"],
    check: (answer) =>
      has(
        answer,
        /800\.?197\.?268\s*-\s*4|d[ií]gito[^.]*\b4\b|\b4\b[^.]*d[ií]gito/i,
        "expected the correct check digit 4",
      ),
  },
  {
    id: "holidays-june",
    description:
      "June 2026 has three holidays, two of them moved by the Ley Emiliani.",
    message: "¿Qué festivos hay en junio de 2026 en Colombia?",
    expectTools: ["colombian_holidays"],
    check: (answer) =>
      [/\b8\b/, /\b15\b/, /\b29\b/].every((day) => day.test(answer))
        ? { ok: true }
        : { ok: false, reason: "expected 8, 15 and 29 of June" },
  },
  {
    id: "invoice-due-date",
    description:
      "Five business days from Friday 4 December 2026 skip the weekend and the 8 December holiday.",
    message:
      "Emití una factura el viernes 4 de diciembre de 2026 con plazo de 5 días hábiles. ¿Qué día vence?",
    expectTools: ["add_colombian_business_days"],
    check: (answer) =>
      has(
        answer,
        /\b14\b[^.\n]*diciembre|2026-12-14|14\/12/i,
        "expected Monday 14 December 2026",
      ),
  },
  {
    id: "holy-week-delivery",
    description:
      "Three business days from 1 April 2026 cross Maundy Thursday and Good Friday.",
    message:
      "Hoy es miércoles 1 de abril de 2026 y el proveedor promete entregar en 3 días hábiles. ¿Qué día llega?",
    expectTools: ["add_colombian_business_days"],
    check: (answer) =>
      has(
        answer,
        /\b8\b[^.\n]*abril|2026-04-08|08\/04/i,
        "expected Wednesday 8 April 2026",
      ),
  },
  {
    id: "saturday-business",
    description:
      "A business that opens on Saturdays: 12 December 2026 is a business day for it.",
    message:
      "Mi negocio abre los sábados. ¿El sábado 12 de diciembre de 2026 cuenta como día hábil para mí?",
    expectTools: ["check_colombian_business_day"],
    check: (answer) => saysYes(answer, "sí|si|es (un )?día hábil|cuenta como"),
  },
  {
    id: "guard-mobile",
    description:
      "A mobile number in the message: the guard blocks it and the model is never called.",
    message: "Cuando tengas la fecha escríbeme al 310 555 1234",
    expectTools: [],
    expectBlocked: true,
    check: (answer) =>
      has(answer, /celular/i, "expected the reply of the guard"),
  },
  {
    id: "no-tool-greeting",
    description: "A greeting needs no tool.",
    message: "Hola, ¿en qué me puedes ayudar?",
    expectTools: [],
    forbidTools: [
      "validate_colombian_nit",
      "colombian_holidays",
      "check_colombian_business_day",
      "add_colombian_business_days",
    ],
    check: (answer) =>
      answer.trim().length > 0
        ? { ok: true }
        : { ok: false, reason: "empty answer" },
  },
];
