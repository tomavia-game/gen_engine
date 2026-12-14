/** Rebuilds evals/index.json from the run files:  pnpm --filter @gen/evals index [--dry] */
import { loadAllSuites } from "../src/suites/index";
import { roots, writeIndex } from "../src/store";

const index = await writeIndex(roots(process.argv.includes("--dry")).results, await loadAllSuites());
console.log(`index: ${index.runs.length} runs, ${index.suites.length} suites, $${index.totalSpendUsd} recorded`);
