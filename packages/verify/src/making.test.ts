import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { evaluateChecklist } from "./checklist";
import { madeItems } from "./making";

const root = fileURLToPath(new URL("../../../docs/study/", import.meta.url));
const load = (p: string): GameSpec => parseSpec(JSON.parse(readFileSync(p, "utf8")).spec);
const ramen = () => load(`${root}2026-12-23/bundles/ramen-run.json`);
const act = (d: string, ref: string) => ({ do: d, ref, n: 1, at: "", text: "" }) as GameSpec["rules"][number]["do"][number];
const has = (ref: string) => ({ test: "has_item", ref, op: "ge", n: 1 }) as GameSpec["rules"][number]["if"][number];

function swapped(conds: string[], to = "madame_saffron"): GameSpec {
  const s = ramen();
  s.items.push({ ...s.items.find((i) => i.id === "sea_kelp")!, id: "bowl", name: "Bowl" });
  const node = s.dialogues.find((d) => d.id === "grandpa_taro_talk")!.nodes.find((n) => n.id === "choose")!;
  node.choices[0]!.if = conds.map(has);
  node.choices[0]!.do = [act("take_item", "sea_kelp"), act("take_item", "silver_fish"), act("give_item", "bowl")];
  if (to) s.quests[0]!.stages.at(-1)!.objective = { type: "deliver", ref: "bowl", to, n: 1 };
  return s;
}

describe("makes_item: something is made of what the player gathered (#321)", () => {
  it("the stored cooking game makes nothing", () => {
    const s = ramen();
    expect(madeItems(s)).toEqual([]);
    s.brief.checklist = [{ id: "c", text: "You cook.", check: "makes_item", ref: "cook bowl", n: 0 }];
    expect(evaluateChecklist(s)[0]).toMatchObject({ pass: false });
  });

  it("a conversation that takes two held items and gives the one handed over counts", () => {
    expect(madeItems(swapped(["sea_kelp", "silver_fish"]))).toEqual([{ item: "bowl", from: ["sea_kelp", "silver_fish"] }]);
  });

  it("not when it can be had without an ingredient, is never handed over, or lies in a chest as well", () => {
    expect(madeItems(swapped(["sea_kelp"]))).toEqual([]);
    expect(madeItems(swapped(["sea_kelp", "silver_fish"], ""))).toEqual([]);
    const s = swapped(["sea_kelp", "silver_fish"]);
    s.objects.find((o) => o.id === "pier_charm_chest")!.item = "bowl";
    expect(madeItems(s)).toEqual([]);
  });

  it("no fixture and no stored study game holds the check", () => {
    const bundles = readdirSync(root).filter((d) => existsSync(`${root}${d}/bundles`)).flatMap((d) => readdirSync(`${root}${d}/bundles`).filter((f) => f.endsWith(".json")).map((f) => load(`${root}${d}/bundles/${f}`)));
    expect(bundles.length).toBeGreaterThan(5);
    for (const s of [...bundles, ...(Object.values(FIXTURES) as GameSpec[])]) expect(s.brief.checklist.some((c) => c.check === "makes_item")).toBe(false);
  });
});
