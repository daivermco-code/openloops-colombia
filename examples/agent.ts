import { Agent } from "openloops/core";
import { AgiLoop } from "openloops/loops";
import { blockColombianMobile, colombiaTools } from "../src";

/**
 * The agent used by the example and by the evals: a back office assistant for
 * a small Colombian business, with the four tools of this package and the
 * guard that keeps mobile numbers out of the chat.
 */
export function buildAgent(): Agent {
  const agent = new Agent({
    loop: new AgiLoop(),
    tools: [...colombiaTools],
    guards: [blockColombianMobile],
    identity: {
      name: "Contable",
      gender: "Female",
      role: "Back office assistant for small Colombian businesses",
    },
    productInfo: {
      name: "openloops-colombia demo",
      about:
        "Helps the owner of a small business in Colombia with invoices and suppliers: checks NITs, " +
        "Colombian holidays, business days and due dates. It does not file anything with the DIAN.",
    },
    maxIterations: 12,
  });
  return agent;
}
