/**
 * Every control token the sim writes into its text ("Press {craft} to open the
 * crafting screen") is one the HUD draws as a control in open worlds (the open
 * binding profile), so none reaches the player as a plain word.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseTokens } from "./tokens";

const SIM = join(dirname(fileURLToPath(import.meta.url)), "../../../sim/src");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sources(p);
    return f.endsWith(".ts") && !f.endsWith(".test.ts") ? [p] : [];
  });
}

describe("control tokens the sim emits", () => {
  it("are all known to the HUD under the open profile", () => {
    const tokens = new Set<string>();
    // A brace token inside a string, not a template literal's ${...}.
    for (const f of sources(SIM)) for (const m of readFileSync(f, "utf8").matchAll(/(?<![$\w])\{([a-z_]+)\}/g)) tokens.add(m[1]!);
    expect(tokens.size).toBeGreaterThan(5);
    expect([...tokens].filter((t) => !parseTokens(`{${t}}`, "open").some((p) => "token" in p)).sort()).toEqual([]);
    for (const t of ["craft", "build"]) expect(tokens.has(t), t).toBe(true);
  });
});
