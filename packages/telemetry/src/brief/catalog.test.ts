import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FINDING_KINDS, OBJECTIVES, LAYOUTS } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { briefCatalog } from "./catalog";
import { LAYOUT_READ, OBJECTIVE_READ, readFor, readPaths } from "./read";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../../..");

function resolvePath(spec: unknown, path: string): Record<string, unknown> {
  return path.split(/[.[\]]+/).filter(Boolean).reduce((o, k) => (o as Record<string, unknown>)[k], spec) as Record<string, unknown>;
}

describe.each(Object.entries(FIXTURES))("the catalog of %s", (game, spec) => {
  const c = briefCatalog(spec, { game, version: 3 });
  it("has a path that resolves for every quest, stage and stage target", () => {
    for (const q of spec.quests) {
      const cq = c.quests[q.id]!;
      expect(resolvePath(spec, cq.path)).toBe(q);
      expect(cq.stages).toHaveLength(q.stages.length);
      cq.stages.forEach((s, i) => {
        expect(resolvePath(spec, s.path)).toBe(q.stages[i]);
        if (s.targetPath) expect(resolvePath(spec, s.targetPath).id).toBe(s.target);
      });
    }
  });
  it("finds every enemy and boss with its tiers, and every region", () => {
    for (const x of [...spec.enemies, ...spec.bosses]) {
      const s = c.sources[x.id]!;
      expect(resolvePath(spec, s.path)).toBe(x);
      expect(s.tiers.toughness).toBe(x.toughness);
    }
    for (const r of spec.regions) expect(resolvePath(spec, c.regions[r.id]!.path)).toBe(r);
    expect(c.actions).toContain("interact");
    expect(!!c.areas.open).toBe(!!spec.open);
  });
});

describe("what to read", () => {
  it("names only files and folders that exist", () => {
    expect(readPaths().filter((p) => !existsSync(join(root, p)))).toEqual([]);
  });
  it("covers every objective type, layout and finding kind", () => {
    expect(Object.keys(OBJECTIVES).filter((k) => !OBJECTIVE_READ[k])).toEqual([]);
    expect(Object.keys(LAYOUTS).filter((k) => !LAYOUT_READ[k])).toEqual([]);
    for (const kind of FINDING_KINDS) expect(readFor(kind, { open: true }).length).toBeGreaterThan(0);
  });
  it("puts the objective's own guide code first", () => {
    expect(readFor("stall", { objective: "tail", layout: "top_open", open: true })[0]).toContain("packages/sim/src/open/story/guide.ts");
  });
});
