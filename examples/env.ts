import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Actor, configure } from "nanosaas/common";
import { Scope } from "nanosaas/db";
import { syncExternalUser } from "nanosaas/users";

/**
 * The user the demo talks as. openloops loads the profile of the actor on every
 * run, so the user must exist: this creates it the first time and reuses it.
 */
export async function demoActor(): Promise<Actor> {
  const { user } = await syncExternalUser({
    externalId: "openloops-colombia-demo",
    payload: { firstName: "Demo" },
    // The demo user has no real email: nanosaas gives it a placeholder.
    placeholderDomain: "example.invalid",
    // Provisioning from the backend, not a request of a signed-in person.
    scope: Scope.system("demo user of the openloops-colombia example"),
  });
  const actor = Actor.fromClaims({ userId: String(user._id) });
  if (!actor) throw new Error("Could not build the actor of the demo user");
  return actor;
}

/**
 * Loads `.env` (openloops never does it for you) and configures nanosaas with
 * the `openloops` prefix, so the variables are OPENLOOPS_DB_URI and so on.
 */
export function loadEnv(): void {
  const file = join(__dirname, "..", ".env");
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (!match || process.env[match[1]] !== undefined) continue;
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  configure({ appName: "openloops" });

  const missing = ["OPENLOOPS_DB_URI", "ANTHROPIC_API_KEY"].filter(
    (name) => !process.env[name],
  );
  if (missing.length > 0) {
    throw new Error(
      `Missing ${missing.join(" and ")}. Copy .env.example to .env and fill it in.`,
    );
  }
}
