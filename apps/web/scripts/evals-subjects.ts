/**
 * Writes `lib/evals/subjects.json`: the subjects the evals are meant to measure (`SUBJECTS` in
 * `@gen/evals/subjects`), without the module itself, which imports the pipeline's price table.
 * The method page uses it to say which subjects have not been run in which suite.
 *
 *   pnpm exec tsx apps/web/scripts/evals-subjects.ts
 *
 * `lib/evals/subjects.test.ts` fails when the file is out of date.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expectedSubjectsJson } from "../lib/evals/subjects-source";

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../lib/evals/subjects.json");
writeFileSync(file, expectedSubjectsJson());
console.log(`wrote ${file}`);
