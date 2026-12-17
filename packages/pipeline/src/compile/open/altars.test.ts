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
});
