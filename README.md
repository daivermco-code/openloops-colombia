# openloops-colombia

[![npm](https://img.shields.io/npm/v/openloops-colombia)](https://www.npmjs.com/package/openloops-colombia)
[![CI](https://github.com/daivermco-code/openloops-colombia/actions/workflows/ci.yml/badge.svg)](https://github.com/daivermco-code/openloops-colombia/actions/workflows/ci.yml)

Tools and a guardrail for [openloops](https://github.com/jbarcosdev/openloops) agents that work for Colombian businesses.

Most of the agents I build are for small businesses in Colombia, and they keep needing the same things. They need to know whether a NIT is right before it goes on an electronic invoice. They need to know which days are holidays this year, because most of them move. And they need to know when "5 business days" really ends. A model guesses all three, and it guesses wrong often enough to matter. This package gives an openloops agent four tools that compute the answer, and a guard that keeps mobile numbers out of the chat.

```bash
npm install openloops-colombia
```

`openloops` is a peer dependency (`^0.27.0`).

```typescript
import { Agent } from 'openloops/core'
import { AgiLoop } from 'openloops/loops'
import { blockColombianMobile, colombiaTools } from 'openloops-colombia'

const agent = new Agent({
    loop: new AgiLoop(),
    tools: [...colombiaTools],
    guards: [blockColombianMobile],
})

const result = await agent.run({
    input: { message: 'Emití una factura el viernes 4 de diciembre de 2026 a 5 días hábiles. ¿Qué día vence?' },
    actor,
})
// Real answer of claude-haiku-5-5 in the evals:
// "La factura vence el lunes 14 de diciembre de 2026. Para contar los 5 días hábiles desde el
//  viernes 4 de diciembre, se excluyeron los fines de semana y el festivo del martes 8 de
//  diciembre (Día de la Inmaculada Concepción) ..."
```

## What is inside

| Export | Kind | What it does |
| --- | --- | --- |
| `validateNitTool` | Tool `validate_colombian_nit` | Checks the check digit (DV) of a NIT with the DIAN algorithm. Without a DV, it returns the one the NIT should have. |
| `colombianHolidaysTool` | Tool `colombian_holidays` | The 18 public holidays of a year: fixed days, days the Ley Emiliani moves to Monday, and days counted from Easter. |
| `checkBusinessDayTool` | Tool `check_colombian_business_day` | Whether a date is a business day, and if not, whether it is a weekend or which holiday. |
| `addBusinessDaysTool` | Tool `add_colombian_business_days` | Counts business days forward or backward, and lists the holidays it skipped. |
| `colombiaTools` | `Tool[]` | The four tools, to register them at once. |
| `blockColombianMobile` | Input guard | Blocks messages with a Colombian mobile number (`300 123 4567`, `+57 310-555-1234`), like `inputGuards.blockEmail`. |

The functions behind the tools are exported too: `checkNit`, `nitCheckDigit`, `colombianHolidays`, `easterSunday`, `describeDay` and `addBusinessDays`. You can use them without an agent.

Each business day tool takes `saturdaysAreBusinessDays`, which defaults to `false` (Monday to Friday, the rule for legal terms and most offices). Many shops and restaurants also open on Saturday.

## Design decisions

These are the choices that matter when the caller is a model, not a person.

- **Computed, not remembered.** The holidays come from Easter (anonymous Gregorian algorithm) and from the rules of Ley 51 de 1983. There is no table that goes stale. The years from 1984, the first year of the law, to 2199 work the same way.
- **Read-only and local.** All four tools set `destructive: false`, make no network calls and need no keys. So the harness never stops to ask for confirmation, and the tools cannot fail because a service is down.
- **Closed schemas.** Every schema sets `additionalProperties: false`, so the harness rejects an argument the model invents before the handler runs.
- **Errors the model can fix.** Wrong input throws `Validation failed: ...` with the expected format, for example `"07/12/2026" is not a date in the format YYYY-MM-DD`. That wording makes the openloops harness add its note, and the model corrects the call instead of repeating it.
- **An honest "I don't know".** A NIT without a check digit returns `valid: null` and the DV it should have, never `true`. The description says the tool checks the arithmetic, not whether the company exists at the DIAN.
- **Dates without time zones.** A holiday is a calendar day, so dates travel as `YYYY-MM-DD` and the arithmetic runs on UTC midnights. The answer is the same on a server in Bogotá or in Virginia.
- **Bounded work.** `days` is capped at 1000, so a confused model cannot make a tool loop for centuries.
- **The guard errs on the side of privacy, and says where it fails.** It blocks ten digits that start with 3, with or without +57. A NIT, a landline or a longer order number passes. A ten-digit code that starts with 3 would be blocked too, and that trade-off is written here and in the tests.
- **Answers that explain themselves.** `addBusinessDays` returns the holidays it skipped, and `colombianHolidays` returns the original date of each moved holiday. The agent can tell the user why, not only when.

## Tested twice: the functions, and a real agent

**Unit tests** (`npm test`, 44 tests, run in CI on Node 22 and 24) cover:

- the official holiday calendars of 2025 and 2026;
- Easter dates;
- NIT check digits of real companies (DIAN, Bancolombia, Ecopetrol, Davivienda);
- the arguments the harness validates;
- what the guard blocks and lets pass.

**Evals** (`npm run eval`) run each case through a real `Agent` with `AgiLoop`, MongoDB and Claude. Each case checks three things: the answer, the tools that were called, and whether the guard blocked the message without spending a model call. The cases are what a business owner asks: a NIT with a wrong DV, the holidays of June, an invoice due date across the 8 December holiday, a delivery across Holy Week, a business that opens on Saturday, a message with a phone number, and a greeting that needs no tool.

Results of 8 December 2026, 3 runs per case, run in GitHub Actions ([evals.yml](.github/workflows/evals.yml)) with MongoDB as a service. The full reports, with every answer, are in [evals/results](evals/results):

| Model | Runs passed | Cost of the 24 runs | Model calls per question | Seconds per question |
| --- | --- | --- | --- | --- |
| `claude-haiku-5-5` (the default of openloops) | **24 / 24** | $0.021 | 3.0 | 7.8 |
| `claude-sonnet-5-5` | **24 / 24** | $0.264 | 3.1 | 10.7 |

What the numbers say:

- **Haiku is enough for these tools.** Both models were right in every run, and Sonnet cost about 13 times more. That matches the choice of openloops to default to Haiku, and it is what you want from tools: clear enough that the small model uses them well.
- **The guard never spent a model call.** The message with a phone number was blocked in all 6 runs before the model saw it.
- **The harness recovered on its own.** In 1 Haiku run and 3 Sonnet runs the model first returned a response the loop could not parse. openloops recorded it as an `invalid_response` action, the model answered again in the next cycle, and the final answer was right.
- **The first execution found a bug in my checker, not in the agent.** Both models scored 21/24 because `\b` in JavaScript does not treat `í` as a letter, so the check missed answers that started with «Sí». The answers were right. The checks now use Unicode letter classes, and a test with made-up "no" answers made sure they still fail when they should.

To run them:

```bash
docker compose up -d          # MongoDB on localhost:27018
cp .env.example .env          # then set ANTHROPIC_API_KEY
npm run eval                  # 3 runs per case, report in evals/results/
npm run example -- "¿El NIT 800.197.268-4 está bien?"
```

## Releases

Every version is published to npm from GitHub Actions ([publish.yml](.github/workflows/publish.yml)) when a `v*` tag is pushed, after the type check and the tests pass, with `npm publish --provenance`. The package page on npm links each version to the commit and the workflow run that built it.

## License

Apache-2.0, like openloops.

Made by [Daiver Marmolejo](https://github.com/daivermco-code), a full-stack developer in Colombia, with Claude Code as coding agent.
