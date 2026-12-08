import { Actor } from "nanosaas/common";
import { buildAgent } from "./agent";
import { loadEnv } from "./env";

/**
 * Asks the agent one question and prints its answer.
 *
 *   npm run example -- "¿Qué día vence una factura del 4 de diciembre de 2026 a 5 días hábiles?"
 */
async function main(): Promise<void> {
  loadEnv();
  const message = process.argv.slice(2).join(" ").trim();
  if (!message)
    throw new Error("Write the question after the command, between quotes.");

  const actor = Actor.fromClaims({ userId: "6750a1b2c3d4e5f601234567" });
  if (!actor) throw new Error("Could not build the actor");

  const result = await buildAgent().run({
    input: { message },
    options: {
      modelProvider: "anthropic",
      modelName: process.env.EVAL_MODEL ?? "claude-haiku-5-5",
    },
    actor,
  });

  if (result.error) throw new Error(result.error);
  console.log(result.data?.lastAnswer ?? "(no answer)");
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
