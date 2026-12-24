import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { carrierHits } from "./carriers";
import { createVerify, staticStage } from "./pipeline";
import { worldStage } from "./dynamic/world";

const stored = (mut: (s: GameSpec) => void = () => {}): GameSpec => {
  const s = parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/bundles/ronin-bridge.json", import.meta.url), "utf8")).spec);
  mut(s);
  return s;
};
const read = (s: GameSpec, at: string) => carrierHits(s, buildWorld(s, s.meta.seed)).filter((h) => h.path === at).map((h) => ({ certain: h.certain, now: h.replace ?? h.clause }));
const says = (text: string, mut: (s: GameSpec) => void = () => {}) => read(stored((s) => { s.objects.find((o) => o.id === "pass_sign")!.text = text; mut(s); }), "objects[7].text");
const noDrop = (s: GameSpec) => { s.enemies.find((e) => e.id === "bridge_captain")!.drops = []; };

describe("what a foe is said to carry (#50)", () => {
  it("fails on the stored ronin-bridge game: one captain, three seals in three chests", async () => {
    const { report } = await createVerify({ stages: [staticStage(), worldStage] })(stored());
    const paths = report.issues.filter((i) => i.code === "text.promise_unkept" && /Bridge Captain/.test(i.message)).map((i) => i.path);
    expect(paths.sort()).toEqual(["dialogues[0].nodes[0].text", "dialogues[0].nodes[1].text", "dialogues[0].nodes[2].text", "items[1].desc", "meta.synopsis", "regions[1].intro"]);
  });

  it("the reference games carry what they say", () => {
    for (const s of Object.values(FIXTURES).map((x) => parseSpec(x)).filter((x) => !x.open)) expect(carrierHits(s, buildWorld(s, s.meta.seed))).toEqual([]);
  });

  it("a foe that never drops the thing does not carry it, whatever the world holds", () => {
    const s = stored((x) => { noDrop(x); x.objects.find((o) => o.id === "pass_sign")!.text = "The Bridge Captain has the Bridge Seal."; });
    expect(carrierHits(s).filter((h) => h.path === "objects[7].text")).toMatchObject([{ certain: true, replace: "The 3 Bridge Seals are in chests in Maple Pass." }]);
    expect(says("The Bridge Captain sells the Bridge Seal.", noDrop)).toEqual([]);
  });

  it("beating a foe for a thing is true while it stands by the chest", () => {
    expect(says("Beat a Bridge Captain for a Bridge Seal.", noDrop)).toEqual([{ certain: true, now: "Find the 3 Bridge Seals in chests in Maple Pass." }]);
    expect(says("Beat the Bandit Footmen to get the Bridge Seals.")).toEqual([]);
  });

  it("says nothing of a true line, a line that denies it, or a plain order of two steps", () => {
    expect(says("Each chest holds a Bridge Seal.")).toEqual([]);
    expect(says("The Bridge Captain drops a Bridge Seal.")).toEqual([]);
    expect(says("The Captain has no Bridge Seal.")).toEqual([]);
    expect(says("Beat a Bandit Footman and take the Bridge Seal.")).toEqual([]);
  });

  it("enough captains make the line true", () => {
    const s = stored();
    const w = buildWorld(s, s.meta.seed);
    const area = w.areas.maple_pass!;
    const one = area.spawns.find((x) => x.ref === "bridge_captain")!;
    for (const [i, id] of ["first_bridge", "second_bridge", "third_bridge"].entries()) area.spawns.push({ ...one, uid: `cap_${i}`, x: area.anchors[id]!.x + 3, y: area.anchors[id]!.y });
    expect(carrierHits(s, w)).toEqual([]);
  });

  it("a fight said to be at a landmark needs that foe near it", () => {
    expect(says("Beat the Bridge Captain at the Third Bridge.")).toEqual([{ certain: true, now: " at the Third Bridge" }]);
    expect(says("Beat the Bandit Archers at the First Bridge.")).toEqual([]);
  });
});
