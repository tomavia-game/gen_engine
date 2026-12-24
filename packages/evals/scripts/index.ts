import { loadAllSuites } from "../src/suites/index";
import { roots, writeIndex } from "../src/store";

const index = await writeIndex(roots(process.argv.includes("--dry")).results, await loadAllSuites());
console.log(`index: ${index.runs.length} runs, ${index.suites.length} suites, $${index.totalSpendUsd} recorded`);
