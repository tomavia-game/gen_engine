import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { expectedSubjectsJson } from "./subjects-source";

describe("subjects.json", () => {
  it("matches SUBJECTS in @gen/evals (regenerate with: pnpm exec tsx apps/web/scripts/evals-subjects.ts)", () => {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "subjects.json");
    expect(readFileSync(file, "utf8")).toBe(expectedSubjectsJson());
  });
});
