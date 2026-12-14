import { describe, expect, it } from "vitest";
import { parseSpec, WorldObject, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { creatorChanges } from "./changes";

const city = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
const vale = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!));
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

/** The changed game: a copy of the written one, edited the way a repair ladder does. */
function changed(authored: GameSpec, edit: (s: GameSpec) => void): string[] {
  const s = structuredClone(authored);
  edit(s);
  return creatorChanges(authored, parseSpec(s));
}

describe("creatorChanges names what was lost, in plain words (round A, ringside-couriers-04)", () => {
  it("a chase that became a drive", () => {
    const lines = changed(city(), (s) => {
      const st = quest(s, "m3_runner").stages[0]!;
      Object.assign(st.objective, { type: "drive", ref: "", to: "lighthouse_point", n: 1 });
      st.fail = [];
      st.begin = [];
    });
    expect(lines).toEqual(['The chase in "Paper Trail" became a drive to Lighthouse Point: the playtest could not catch the Syndicate Runner.']);
  });

  it("an escort that became a drive, and a delivery that became a talk", () => {
    const lines = changed(city(), (s) => {
      const st = quest(s, "m4_witness").stages[1]!;
      Object.assign(st.objective, { type: "drive", ref: "", n: 1 });
      st.fail = [];
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^The escort of Ines Larkspur in "The Witness" became a drive to .+: the playtest could not get Ines Larkspur there safely\.$/);
    const d = city();
    const q = d.quests.find((x) => x.stages.some((st) => st.objective.type === "deliver" && d.npcs.some((n) => n.id === st.objective.to)))!;
    const k = q.stages.findIndex((st) => st.objective.type === "deliver");
    const to = q.stages[k]!.objective.to;
    const talk = changed(d, (s) => Object.assign(quest(s, q.id).stages[k]!.objective, { type: "talk", ref: to, to: "", n: 1 }));
    expect(talk[0]).toMatch(new RegExp(`in "${q.title}" became a talk with ${d.npcs.find((n) => n.id === to)!.name}`));
  });

  it("a removed stealth step, and a removed step named by its line", () => {
    const lines = changed(city(), (s) => quest(s, "m3c_file").stages.splice(1, 1));
    expect(lines).toEqual(['The stealth step in "The Bribe File" was removed.']);
    const st = quest(city(), "m5b_ledger").stages[2]!;
    const other = changed(city(), (s) => quest(s, "m5b_ledger").stages.splice(2, 1));
    expect(other).toEqual([`The step "${st.text.replace(/[.!]+$/, "")}" in "The Ledger's Price" was removed.`]);
  });

  it("a lost time limit, and a lost fail condition", () => {
    const lines = changed(city(), (s) => {
      const st = quest(s, "m5_relays").stages[0]!;
      delete st.timer;
      st.fail = [];
    });
    expect(lines).toEqual(['"Cut the Wires" lost its time limit.']);
    const seen = changed(city(), (s) => (quest(s, "m3c_file").stages[1]!.fail = []));
    expect(seen).toEqual(['"The Bribe File" no longer fails if you are seen.']);
    const both = changed(city(), (s) => {
      const st = quest(s, "a_harbor_sprint").stages[0]!;
      delete st.timer;
      st.fail = [];
    });
    expect(both).toEqual(['"Harbor Sprint" lost its time limit.']);
  });

  it("a smaller count", () => {
    const lines = changed(city(), (s) => (quest(s, "m5_relays").stages[0]!.objective.n = 1));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^You now need 1 [A-Z][A-Za-z ]+, not 3, in "Cut the Wires"\.$/);
    const many = changed(vale(), (s) => (quest(s, "q4_iron").stages[1]!.objective.n = 4));
    expect(many).toEqual(['You now need 4 Iron Ore, not 8, in "Into the Deepdelve".']);
  });

  it("removed locks: a district crossing and a gated object", () => {
    const lines = changed(city(), (s) => delete s.regions.find((r) => r.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^The lock on the way into .+ was removed\.$/);
    const tower = city().regions.find((r) => r.id === "nightjar_tower")!.name;
    expect(lines[0]).toContain(tower);
    const v = vale();
    v.objects.push(WorldObject.parse({ id: "sun_door", type: "door", name: "Sun Door", region: v.regions[0]!.id, gate: { kind: "key", ref: "sunkey", n: 1 } }));
    const door = changed(parseSpec(v), (s) => delete s.objects.find((o) => o.id === "sun_door")!.gate);
    expect(door).toEqual(["The Sun Door no longer needs the Sunkey."]);
  });

  it("flattened tool tiers, a recipe input dropped, a boss made easier", () => {
    const lines = changed(vale(), (s) => {
      for (const b of s.blocks!) if (b.id === "iron_rock" || b.id === "delve_seal") b.tier = 0;
      s.blocks!.find((b) => b.id === "ash_seal")!.tier = 2;
    });
    expect(lines).toEqual(["Tools are no longer needed to mine Iron Seam and Ironroot Seal.", "Ashstone Seal now needs a weaker tool to mine."]);
    const recipe = changed(vale(), (s) => (s.recipes!.find((r) => r.id === "r_torch")!.inputs = s.recipes!.find((r) => r.id === "r_torch")!.inputs.filter((i) => i.item !== "fiber")));
    expect(recipe).toHaveLength(1);
    expect(recipe[0]).toMatch(/^Making the .+ no longer needs the .+\.$/);
    const boss = changed(vale(), (s) => s.bosses[0]!.toughness--);
    expect(boss).toEqual(["The Hollow King was made easier to beat."]);
  });

  it("orders the most important first and keeps at most 12 lines, with no ids", () => {
    const authored = city();
    const lines = changed(authored, (s) => {
      // Counts and lost limits first in the spec, a cut mission and a changed chase later: the order is by weight.
      quest(s, "m5_relays").stages[0]!.objective.n = 1;
      delete quest(s, "m5_relays").stages[0]!.timer;
      const st = quest(s, "m3_runner").stages[0]!;
      Object.assign(st.objective, { type: "drive", ref: "", to: "lighthouse_point", n: 1 });
      st.fail = [];
      s.quests = s.quests.filter((q) => q.id !== "a_turf");
      delete s.regions.find((r) => r.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate;
    });
    expect(lines[0]).toMatch(/^A mission was cut to make the game playable: "Turf Trouble"\.$/);
    expect(lines[1]).toMatch(/^The chase in "Paper Trail"/);
    expect(lines[2]).toMatch(/^The lock on the way into/);
    expect(lines[3]).toBe('"Cut the Wires" lost its time limit.');
    expect(lines[4]).toMatch(/^You now need 1 /);
    for (const l of lines) expect(l).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
    const many = changed(authored, (s) => {
      for (const q of s.quests) for (const st of q.stages) if (st.objective.n > 1) st.objective.n = 1;
      for (const q of s.quests) for (const st of q.stages) (delete st.timer, (st.fail = []));
    });
    expect(many.length).toBeLessThanOrEqual(12);
  });

  it("is deterministic and empty when nothing changed", () => {
    const a = city();
    expect(creatorChanges(a, parseSpec(structuredClone(a)))).toEqual([]);
    const edit = (s: GameSpec) => quest(s, "m3c_file").stages.splice(1, 1);
    expect(changed(a, edit)).toEqual(changed(a, edit));
  });
});
