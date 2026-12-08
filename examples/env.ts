import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { configure } from "nanosaas/common";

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
