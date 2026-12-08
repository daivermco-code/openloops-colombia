import { Guard } from "openloops/guardrails";

/**
 * A Colombian mobile number: ten digits that start with 3, with or without the
 * country code (+57 or 57) and with spaces, dots or hyphens between the groups,
 * such as `300 123 4567`, `+57 310-555-1234` or `3201234567`. Landlines and
 * numbers of other countries pass, and so does a longer run of digits.
 */
export const COLOMBIAN_MOBILE =
  /(?<![\d+])(?:\+?57[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/;

/**
 * Blocks messages that contain a Colombian mobile number before the model sees
 * them, in the same way as `inputGuards.blockEmail`. Change the reply with
 * `blockColombianMobile.withReply('...')`.
 */
export const blockColombianMobile = new Guard({
  name: "block_colombian_mobile",
  description: "Blocks messages that contain a Colombian mobile phone number",
  type: "input",
  reply: "Por favor no compartas números de celular en esta conversación.",
  handler: ({ message }) =>
    COLOMBIAN_MOBILE.test(message)
      ? { passed: false, reason: "Colombian mobile number" }
      : { passed: true },
});
