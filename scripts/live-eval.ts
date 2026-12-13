import "dotenv/config";
import { pathToFileURL } from "node:url";
import { runTurn } from "../src/server/engine";
import { createGeminiLlm, type LlmClient } from "../src/server/llm/client";
import { SCENARIOS, checkScenario, scenarioMessages, type Scenario } from "./scenarios";

export interface ScenarioResult {
  name: string;
  passes: number;
  runs: number;
  ok: boolean;
}

export async function runEval(
  llm: LlmClient,
  scenarios: Scenario[],
  runsPerScenario = 3,
  log: (line: string) => void = () => {},
): Promise<{ results: ScenarioResult[]; ok: boolean }> {
  const results: ScenarioResult[] = [];
  for (const scenario of scenarios) {
    let passes = 0;
    for (let run = 1; run <= runsPerScenario; run++) {
      let verdict: { pass: boolean; reason: string };
      try {
        const response = await runTurn(llm, {
          selection: scenario.selection,
          messages: scenarioMessages(scenario),
          ...(scenario.skipQuestions ? { skipQuestions: true } : {}),
        });
        verdict = checkScenario(scenario, response);
      } catch (err) {
        verdict = { pass: false, reason: `error: ${err instanceof Error ? err.message : String(err)}` };
      }
      if (verdict.pass) passes++;
      log(`  ${verdict.pass ? "PASS" : "FAIL"} run ${run}/${runsPerScenario}: ${verdict.reason}`);
    }
    // A scenario fails if it fails in 2 or more of 3 runs (generalised: failures * 3 >= runs * 2).
    const failures = runsPerScenario - passes;
    results.push({ name: scenario.name, passes, runs: runsPerScenario, ok: failures * 3 < runsPerScenario * 2 });
  }
  return { results, ok: results.every((r) => r.ok) };
}

async function main(): Promise<void> {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not set. Set it (e.g. in .env) to run the live eval.");
    process.exit(1);
  }
  const llm = createGeminiLlm();
  console.log(`Live eval against ${process.env.GEMINI_MODEL ?? "default Gemini model"}`);
  const results: ScenarioResult[] = [];
  for (const s of SCENARIOS) {
    console.log(s.name);
    results.push(...(await runEval(llm, [s], 3, console.log)).results);
  }
  const ok = results.every((r) => r.ok);
  console.log("\nSummary");
  for (const r of results) console.log(`  ${r.ok ? "PASS" : "FAIL"} ${r.passes}/${r.runs}  ${r.name}`);
  console.log(ok ? "\nALL SCENARIOS PASSED" : "\nEVAL FAILED");
  process.exit(ok ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
