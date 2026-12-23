import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { firstLook, renderFirstLook } from "./comprehension";
import { enforcePlainText } from "./templates";

const study = fileURLToPath(new URL("../../../../docs/study/", import.meta.url));
const file = fileURLToPath(new URL("./stored.snapshot.json", import.meta.url));

function storedGames(): Record<string, GameSpec> {
  const out: Record<string, GameSpec> = { ...FIXTURES };
  for (const day of readdirSync(study)) {
    const dir = `${study}${day}/bundles`;
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) out[`${day}/${f}`] = parseSpec(JSON.parse(readFileSync(`${dir}/${f}`, "utf8")).spec);
  }
  return out;
}

describe("stored games", () => {
  it("leave the text pass exactly as they did before the written styles existed", () => {
    const now = Object.fromEntries(Object.entries(storedGames()).map(([name, spec]) => {
      const copy = structuredClone(spec);
      const { rewrites } = enforcePlainText(copy);
      const hash = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
      return [name, { rewrites: rewrites.length, spec: hash(copy), lines: hash(rewrites), look: hash(renderFirstLook(firstLook(spec))) }];
    }));
    if (process.env.RECORD_STORED_TEXT) writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`);
    expect(Object.keys(now).length).toBeGreaterThanOrEqual(10);
    expect(now).toEqual(JSON.parse(readFileSync(file, "utf8")));
  });
});
