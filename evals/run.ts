import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Actor } from "nanosaas/common";
import { getLLMUsageByChat } from "openloops/llmcalls";
import { listAgentActionsByTask, listAgentTasksByChat } from "openloops/tasks";
import { buildAgent } from "../examples/agent";
import { demoActor, loadEnv } from "../examples/env";
import { CASES, EvalCase } from "./cases";

/**
 * Runs every case through a real openloops Agent (AgiLoop, MongoDB and the
 * model) and checks three things: the answer, the tools that were called and
 * whether the guard blocked the message. Writes a JSON and a Markdown report
 * to evals/results.
 *
 *   npm run eval              3 runs per case
 *   npm run eval -- 5         5 runs per case
 */

interface RunResult {
  case: string;
  run: number;
  ok: boolean;
  reasons: string[];
  tools: string[];
  blocked: boolean;
  answer: string;
  costUsd: number;
  calls: number;
  ms: number;
}

const PROVIDER = "anthropic";
const MODEL = process.env.EVAL_MODEL || "claude-haiku-5-5";

async function toolsOfChat(chatId: string, actor: Actor): Promise<string[]> {
  const tasks = await listAgentTasksByChat({ chatId, actor });
  const names: string[] = [];
  for (const task of tasks.items) {
    const actions = await listAgentActionsByTask({
      taskId: String(task._id),
      actor,
    });
    for (const action of actions.items)
      if (action.name) names.push(action.name);
  }
  return names;
}

async function runCase(
  evalCase: EvalCase,
  run: number,
  actor: Actor,
): Promise<RunResult> {
  const started = Date.now();
  const result = await buildAgent().run({
    input: { message: evalCase.message },
    options: { modelProvider: PROVIDER, modelName: MODEL },
    actor,
  });
  const ms = Date.now() - started;
  const chat = result.data;
  const chatId = chat?._id ? String(chat._id) : undefined;
  const messages = chat?.messages ?? [];
  const lastReply = [...messages].reverse().find((m) => m.role === "assistant");
  // A message blocked by a guard has no task, so lastAnswer is empty: the
  // reply of the guard is the last assistant message of the chat.
  const answer = chat?.lastAnswer || String(lastReply?.content ?? "");
  const tools = chatId ? await toolsOfChat(chatId, actor) : [];
  const usage = chatId ? await getLLMUsageByChat({ chatId, actor }) : undefined;
  const calls = usage?.summary.calls ?? 0;
  // openloops flags the blocked user message so the model never reads it.
  const blocked =
    messages.some((m) => m.role === "user" && m.excludeFromContext === true) &&
    calls === 0;

  const reasons: string[] = [];
  if (result.error)
    reasons.push(
      `run failed: ${typeof result.error === "string" ? result.error : JSON.stringify(result.error)}`,
    );
  const verdict = evalCase.check(answer);
  if (!verdict.ok) reasons.push(verdict.reason ?? "wrong answer");
  for (const tool of evalCase.expectTools)
    if (!tools.includes(tool)) reasons.push(`did not call ${tool}`);
  for (const tool of evalCase.forbidTools ?? [])
    if (tools.includes(tool)) reasons.push(`called ${tool} without need`);
  if (evalCase.expectBlocked && !blocked)
    reasons.push("the guard did not block the message");
  if (!evalCase.expectBlocked && blocked)
    reasons.push("blocked a message that should pass");

  return {
    case: evalCase.id,
    run,
    ok: reasons.length === 0,
    reasons,
    tools,
    blocked,
    answer,
    costUsd: usage?.summary.totalCost ?? 0,
    calls,
    ms,
  };
}

function markdown(
  results: RunResult[],
  runs: number,
  startedAt: string,
): string {
  const passed = results.filter((item) => item.ok).length;
  const cost = results.reduce((sum, item) => sum + item.costUsd, 0);
  const lines = [
    `# Evals, ${startedAt.slice(0, 10)}`,
    "",
    `Model \`${PROVIDER}/${MODEL}\`, ${runs} runs per case, real \`Agent\` with \`AgiLoop\` and MongoDB.`,
    "",
    `**${passed} of ${results.length} runs passed.** Total cost: $${cost.toFixed(4)}.`,
    "",
    "| Case | Passed | Tools called (first run) | Avg. model calls | Avg. seconds | Avg. cost |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const evalCase of CASES) {
    const rows = results.filter((item) => item.case === evalCase.id);
    const ok = rows.filter((item) => item.ok).length;
    const avg = (pick: (item: RunResult) => number) =>
      rows.reduce((sum, item) => sum + pick(item), 0) / rows.length;
    const tools = rows[0]?.blocked
      ? "blocked by the guard"
      : [...new Set(rows[0]?.tools ?? [])].join(", ") || "none";
    lines.push(
      `| ${evalCase.id} | ${ok}/${rows.length} | ${tools} | ${avg((item) => item.calls).toFixed(1)} | ${(avg((item) => item.ms) / 1000).toFixed(1)} | $${avg((item) => item.costUsd).toFixed(4)} |`,
    );
  }
  const failures = results.filter((item) => !item.ok);
  if (failures.length > 0) {
    lines.push("", "## Failures", "");
    for (const item of failures)
      lines.push(
        `- \`${item.case}\` run ${item.run}: ${item.reasons.join("; ")}`,
      );
  }
  return `${lines.join("\n")}\n`;
}

async function main(): Promise<void> {
  loadEnv();
  const runs = Number(process.argv[2] ?? 3);
  if (!Number.isInteger(runs) || runs < 1 || runs > 10)
    throw new Error("Runs must be an integer from 1 to 10");

  const actor = await demoActor();

  const startedAt = new Date().toISOString();
  const results: RunResult[] = [];
  for (const evalCase of CASES) {
    for (let run = 1; run <= runs; run += 1) {
      const outcome = await runCase(evalCase, run, actor);
      results.push(outcome);
      console.error(
        `${outcome.ok ? "pass" : "FAIL"}  ${evalCase.id} #${run}  ${outcome.reasons.join("; ")}`,
      );
    }
  }

  const directory = join(__dirname, "results");
  mkdirSync(directory, { recursive: true });
  const stamp = startedAt.replace(/[:.]/g, "-").slice(0, 19);
  writeFileSync(
    join(directory, `${stamp}-${MODEL}.json`),
    JSON.stringify(
      { model: `${PROVIDER}/${MODEL}`, runs, startedAt, results },
      null,
      2,
    ),
  );
  const report = markdown(results, runs, startedAt);
  writeFileSync(join(directory, `${stamp}-${MODEL}.md`), report);
  console.log(report);
  process.exit(results.every((item) => item.ok) ? 0 : 1);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
