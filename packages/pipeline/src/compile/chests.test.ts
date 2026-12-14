/** A chest written with a flag and no item holds the unsourced item it names (#98). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { fillEmptyChests } from "./chests";

const recompile = (spec: GameSpec) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
};

describe("empty chests (#98)", () => {
  it("hotel-heron: the Frozen Pearls chest gets the Pearl Necklace", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url), "utf8")).spec;
    const spec = parseSpec(raw);
    expect(staticCheck(spec).issues.filter((i) => i.code === "object.chest_empty").map((i) => i.path)).toEqual([`objects[${spec.objects.findIndex((o) => o.id === "frozen_pearls")}].item`]);
    const notes: string[] = [];
    fillEmptyChests(spec, (m) => notes.push(m));
    expect(spec.objects.find((o) => o.id === "frozen_pearls")!.item).toBe("pearl_necklace");
    expect(notes).toHaveLength(1);
    expect(staticCheck(spec).issues.filter((i) => i.code === "object.chest_empty" || (i.code === "item.unobtainable" && /pearl_necklace/.test(i.message)))).toEqual([]);
  });

  it("compile fills a flag-only chest whose name names an unsourced item; no match, no guess", () => {
    const spec = structuredClone(FIXTURES.top_lanternfox!);
    spec.items.push({ ...spec.items[0]!, id: "silver_bell", name: "Silver Bell", kind: "quest" });
    spec.objects.push({ ...spec.objects.find((o) => o.type === "chest") ?? spec.objects[0]!, id: "bell_box", type: "chest", name: "Box of the Bell", item: "", flag: "bell_found", gate: undefined } as GameSpec["objects"][number]);
    spec.objects.push({ ...spec.objects[spec.objects.length - 1]!, id: "odd_box", name: "Odd Box", flag: "odd" });
    const { spec: out } = recompile(spec);
    expect(out.objects.find((o) => o.id === "bell_box")?.item).toBe("silver_bell");
    const odd = out.objects.find((o) => o.id === "odd_box");
    if (odd) expect(odd.item).toBe("");
  });

  it("verify: a chest with neither item nor flag is an error", () => {
    const spec = structuredClone(FIXTURES.top_lanternfox!);
    spec.objects.push({ ...spec.objects[0]!, id: "bare_box", type: "chest", name: "Bare Box", item: "", flag: "", gate: undefined } as GameSpec["objects"][number]);
    const issue = staticCheck(spec).issues.find((i) => i.code === "object.chest_empty");
    expect(issue?.severity).toBe("error");
  });
});
