import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expectedSubjectsJson } from "../lib/evals/subjects-source";

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../lib/evals/subjects.json");
writeFileSync(file, expectedSubjectsJson());
console.log(`wrote ${file}`);
