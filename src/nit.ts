/**
 * NIT (Número de Identificación Tributaria) of the Colombian tax authority,
 * the DIAN. A NIT is a number of up to 15 digits plus one check digit (dígito
 * de verificación, DV), written as `900.123.456-7`.
 *
 * The DV is a weighted modulo 11: the digits of the number, from right to left,
 * are multiplied by 3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67 and 71.
 * With r the remainder of the sum divided by 11, the DV is r when r is 0 or 1,
 * and 11 - r otherwise.
 */

const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

export const MAX_NIT_DIGITS = WEIGHTS.length;

/** Computes the check digit of a NIT given without its DV. */
export function nitCheckDigit(base: string): number {
  if (!/^\d+$/.test(base) || base.length > MAX_NIT_DIGITS) {
    throw new Error(
      `Validation failed: a NIT has from 1 to ${MAX_NIT_DIGITS} digits before its check digit`,
    );
  }
  let sum = 0;
  for (let index = 0; index < base.length; index += 1) {
    const digit = Number(base[base.length - 1 - index]);
    sum += digit * WEIGHTS[index];
  }
  const remainder = sum % 11;
  return remainder > 1 ? 11 - remainder : remainder;
}

/** `900123456` and `7` become `900.123.456-7`. */
export function formatNit(base: string, checkDigit: number): string {
  const grouped = base.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${grouped}-${checkDigit}`;
}

export interface NitCheck {
  /** The NIT as it was given. */
  input: string;
  /** Digits of the NIT, without dots, spaces or check digit. */
  nit: string;
  checkDigit: number;
  /** The check digit that came in the input, when there was one. */
  providedCheckDigit?: number;
  /**
   * `true` or `false` when the input had a check digit to compare. `null`
   * when it did not: the result then only tells which DV the NIT should have.
   */
  valid: boolean | null;
  formatted: string;
}

/**
 * Checks a NIT written in any common way: `900.123.456-7`, `900123456-7`,
 * `900 123 456 7` is not accepted (the DV must follow a hyphen), and
 * `900123456` is taken as a NIT without its DV.
 */
export function checkNit(input: string): NitCheck {
  const text = String(input).trim();
  const match = /^([\d.\s]+?)(?:\s*-\s*(\d))?$/.exec(text);
  const base = match ? match[1].replace(/[.\s]/g, "") : "";
  if (!match || !/^\d+$/.test(base) || base.length > MAX_NIT_DIGITS) {
    throw new Error(
      `Validation failed: "${text}" is not a NIT. Write it as digits with an optional check digit after a hyphen, such as 900.123.456-7`,
    );
  }
  const checkDigit = nitCheckDigit(base);
  const provided = match[2] === undefined ? undefined : Number(match[2]);
  const result: NitCheck = {
    input: text,
    nit: base,
    checkDigit,
    valid: provided === undefined ? null : provided === checkDigit,
    formatted: formatNit(base, checkDigit),
  };
  if (provided !== undefined) result.providedCheckDigit = provided;
  return result;
}
