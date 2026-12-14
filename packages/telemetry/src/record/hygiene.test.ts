/**
 * The recorder runs in the browser beside the renderer and under the headless bots: it must
 * not read a clock, draw random numbers, touch the DOM or pull verify into the bundle.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
/** The harness that plays bots imports verify on purpose and is not part of the recorder. */
const HOST_ONLY = new Set(["botSession.ts", "testkit.ts"]);

describe("recorder hygiene", () => {
  const files = readdirSync(here).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !HOST_ONLY.has(f));
  it.each(files)("%s is pure", (f) => {
    const src = readFileSync(join(here, f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    for (const bad of [/\bDate\b/, /\bperformance\b/, /Math\.random/, /\bwindow\b/, /\bdocument\b/, /\bnavigator\b/, /localStorage/, /\bsetTimeout\b/]) expect(src, `${f}: ${bad}`).not.toMatch(bad);
    for (const m of src.matchAll(/from "([^"]+)"/g)) expect(m[1]!.startsWith(".") || m[1] === "@gen/spec", `${f} imports ${m[1]}`).toBe(true);
  });
  it("the package index does not reach the bot harness", () => {
    const idx = readFileSync(join(here, "index.ts"), "utf8") + readFileSync(join(here, "..", "index.ts"), "utf8");
    expect(idx).not.toMatch(/botSession|testkit/);
  });
});
