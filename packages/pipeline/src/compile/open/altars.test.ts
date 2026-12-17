/**
 * #169: an altar written as a giver. Reduced on the city reference game: a shrine bell that is an altar whose
 * item nothing hands out, used by a story stage. As written the bot stands at it until the playtest calls the
 * mission stuck; settled, the bell asks for nothing, the stage hands the item over, and the bot finishes the mission.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "@gen/verify";
import { playMission } from "@gen/verify/dynamic/open/playtest";
import { handedOut, settleGivingAltars } from "./altars";
import { settleMissionItems } from "./missions";

const QUEST = "m1_wheels";
function withShrine(): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
  const q = s.quests.find((x) => x.id === QUEST)!;
  const region = s.regions.find((r) => r.landmarks.some((l) => l.id === "rooks_garage"))!;
  s.items.push({ ...s.items.find((i) => i.kind === "quest")!, id: "shrine_chime", name: "Shrine Chime", desc: "Ring at the shrine." });
  s.objects.push({ ...s.objects[0]!, id: "garage_shrine", type: "altar", name: "Garage Shrine Bell", region: region.id, at: "rooks_garage", item: "shrine_chime", flag: "", text: "", hidden: false } as GameSpec["objects"][number]);
  q.stages.push({ text: "Ring the Garage Shrine Bell", objective: { type: "activate", ref: "garage_shrine", to: "", n: 1 }, then: [] });
  return s;
}
const play = (spec: GameSpec) => {
  const s = parseSpec(spec);
  const start = missionPlan(s).missions.find((m) => m.quest === QUEST)!;
  return playMission(s, buildWorld(s, 1), 1, start).run;
};

describe("an altar whose item nothing gives (#169)", () => {
  it("as written the stage cannot be played; settled, the bell asks for nothing and the mission is won with the chime in hand", () => {
    const written = withShrine();
    expect(handedOut(written).has("shrine_chime")).toBe(false);
    expect(play(written).outcome).not.toBe("done");

    const settled = withShrine();
    const fixes: string[] = [];
    settleGivingAltars(settled, (m) => fixes.push(m));
    const bell = settled.objects.find((o) => o.id === "garage_shrine")!;
    expect(bell.type).toBe("altar");
    expect(bell.item).toBe("");
    const st = settled.quests.find((x) => x.id === QUEST)!.stages.at(-1)!;
    expect(st.then).toContainEqual(expect.objectContaining({ do: "give_item", ref: "shrine_chime", n: 1 }));
    expect(fixes.join(" ")).toMatch(/garage_shrine: an altar whose item shrine_chime nothing gives/);
    expect(play(settled).outcome).toBe("done");
    // A second pass has nothing to do: the chime is handed out now.
    const again: string[] = [];
    settleGivingAltars(settled, (m) => again.push(m));
    expect(again).toEqual([]);
  }, 300_000);

  it("an altar nobody is asked to use becomes a chest; an altar whose item has a source, or that takes a delivery, stays", () => {
    const s = withShrine();
    s.quests.find((x) => x.id === QUEST)!.stages.pop();
    settleGivingAltars(s, () => {});
    expect(s.objects.find((o) => o.id === "garage_shrine")!.type).toBe("chest");

    const sold = withShrine();
    sold.npcs.find((n) => n.shop.length)!.shop.push({ item: "shrine_chime", price: 20 });
    settleGivingAltars(sold, () => {});
    expect(sold.objects.find((o) => o.id === "garage_shrine")!.item).toBe("shrine_chime");

    // The sky game's own shape: the stage that uses the altar hands over the item the altar takes. Not a source.
    const loop = withShrine();
    loop.quests.find((x) => x.id === QUEST)!.stages.at(-1)!.then = [{ do: "give_item", ref: "shrine_chime", n: 1, at: "", text: "" }];
    expect(handedOut(loop).has("shrine_chime")).toBe(false);
    settleGivingAltars(loop, () => {});
    expect(loop.objects.find((o) => o.id === "garage_shrine")!.item).toBe("");
    expect(loop.quests.find((x) => x.id === QUEST)!.stages.at(-1)!.then!.filter((a) => a.ref === "shrine_chime")).toHaveLength(1);

    for (const f of Object.values(OPEN_FIXTURES)) {
      const c = structuredClone(f);
      const fixes: string[] = [];
      settleGivingAltars(c, (m) => fixes.push(m));
      expect(fixes).toEqual([]);
    }
  });

  it("an offering a character hands over in talk, or an animal drops, is a source: the altar keeps taking it", () => {
    const talk = withShrine();
    talk.dialogues[0]!.nodes[0]!.do = [...talk.dialogues[0]!.nodes[0]!.do, { do: "give_item", ref: "shrine_chime", n: 1, at: "", text: "" }];
    expect(handedOut(talk).has("shrine_chime")).toBe(true);
    const fixes: string[] = [];
    settleGivingAltars(talk, (m) => fixes.push(m));
    expect(fixes).toEqual([]);
    expect(talk.objects.find((o) => o.id === "garage_shrine")!.item).toBe("shrine_chime");

    const hunted = withShrine();
    settleGivingAltars(hunted, (m) => fixes.push(m), ["shrine_chime"]);
    expect(fixes).toEqual([]);
    expect(hunted.objects.find((o) => o.id === "garage_shrine")!.item).toBe("shrine_chime");
  });

  it("a real altar whose offering a collect stage asks for and nothing gave: compile's order puts the offering down first and the altar stays", () => {
    // "Collect the chime, then ring the bell with it": the rule that settles mission items runs first (compile.ts)
    // and puts the chime down for the collect stage. Run the other way round, the bell would ask for nothing, the
    // stage would hand the chime over afterwards, and the collect stage before it would have nothing to collect.
    const s = withShrine();
    const q = s.quests.find((x) => x.id === QUEST)!;
    q.stages.splice(q.stages.length - 1, 0, { text: "Collect the Shrine Chime", objective: { type: "collect", ref: "shrine_chime", to: "", n: 1 }, then: [] } as GameSpec["quests"][number]["stages"][number]);
    const log: string[] = [];
    settleMissionItems(s, "rooks_garage", (m) => log.push(m));
    settleGivingAltars(s, (m) => log.push(m));
    const collect = q.stages.at(-2)!;
    expect((collect.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === "shrine_chime")).toBe(true);
    expect(s.objects.find((o) => o.id === "garage_shrine")!.item).toBe("shrine_chime");
    expect(log.filter((l) => /an altar whose item/.test(l))).toEqual([]);
  });
});
