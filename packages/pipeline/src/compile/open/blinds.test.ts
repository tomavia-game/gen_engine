import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, SIM_ACTIVATE_FRESH, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { missionPlan } from "@gen/verify";
import { playMission } from "@gen/verify/dynamic/open/playtest";
import { buildWorld } from "@gen/worldgen";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { settleGivingAltars } from "./altars";
import { settleMetStages } from "./met";
import { settleMissionItems } from "./missions";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-23/bundles/savanna-lens.json", import.meta.url), "utf8")).spec);
const again = (s: GameSpec) => compile({ seed: s.meta.seed, ...decompile(s) } as Authoring).spec;
const BLINDS = ["lion_blind", "giraffe_blind", "elephant_blind", "owl_blind", "eagle_blind"];

function photosAfterEach(s: GameSpec): number[] {
  const world = buildWorld(s, s.meta.seed);
  const { sim } = playMission(s, world, s.meta.seed, missionPlan(s).missions[0]!, { cap: 0 });
  sim.inject({ abilities: ["light", "climb"], items: { wildlife_photo: 0 }, noTutorial: true } as never);
  return BLINDS.map((id) => {
    const at = Object.values(world.areas).flatMap((a) => a.spawns.filter((x) => x.kind === "object" && x.ref === id).map((x) => ({ area: a.id, x: x.x, y: x.y })))[0]!;
    sim.inject({ area: at.area, pos: { x: at.x + 0.9, y: at.y } });
    for (let t = 0; t < 40; t++) sim.step(NO_INPUT);
    sim.step({ ...NO_INPUT, buttons: Button.Interact });
    for (let t = 0; t < 10; t++) sim.step(NO_INPUT);
    return sim.state.player.inventory.wildlife_photo ?? 0;
  });
}

const PHOTO_MISSIONS = ["birds_from_the_lookout", "owls_at_night_camp", "the_cover_shot"];

function unplayedInOneGo(s: GameSpec): string[] {
  const world = buildWorld(s, s.meta.seed);
  const out: string[] = [];
  let before: ReturnType<typeof playMission>["sim"] | undefined;
  for (const m of missionPlan(s).missions) {
    const { run, sim } = playMission(s, world, s.meta.seed, m, {}, before);
    before = sim;
    expect(`${m.quest} ${run.outcome}`).toBe(`${m.quest} done`);
    if (PHOTO_MISSIONS.includes(m.quest)) for (const k of run.unplayed ?? []) out.push(`${m.quest} ${k + 1}`);
  }
  expect(before!.state.mode).toBe("won");
  return out;
}

describe("Golden Hour Safari: the Photo Blinds (#341, #39)", () => {
  it("each blind gives one photo and says where it was taken; the five fill the album", () => {
    expect(photosAfterEach(stored())).toEqual([0, 0, 0, 0, 0]);
    const s = again(stored());
    for (const id of BLINDS) {
      expect(s.objects.find((o) => o.id === id)!.item).toBe("");
      expect(s.rules.filter((r) => r.on === "interact" && r.ref === id && r.do.some((a) => a.do === "give_item") && r.do.some((a) => a.do === "toast"))).toHaveLength(1);
    }
    expect(photosAfterEach(s)).toEqual([1, 2, 3, 4, 5]);
  });

  it("no photo step uses a blind an earlier step used up, and every stage of the photo missions is played, the cover shot last", () => {
    const s = again(stored());
    const step = (id: string) => s.objects.find((o) => o.id === s.quests.find((q) => q.id === id)!.stages.find((st) => st.objective.type === "activate")!.objective.ref)!;
    expect(step("birds_from_the_lookout").at).toBe("lookout_tower");
    expect(step("owls_at_night_camp").id).toBe("owl_blind");
    expect(step("the_cover_shot").at).toBe("rhino_wallow");
    expect(unplayedInOneGo(s)).toEqual([]);
    const twice = again(s);
    expect(twice.objects).toEqual(s.objects);
    expect(twice.rules).toEqual(s.rules);
  }, 120_000);

  it("as stored, under the rules before SIM_ACTIVATE_FRESH, three steps pass unplayed, the game's last among them; under it both uses of the spent blind are played", () => {
    const s = stored();
    s.meta.sim = SIM_ACTIVATE_FRESH - 1;
    expect(unplayedInOneGo(s)).toEqual(["birds_from_the_lookout 2", "owls_at_night_camp 3", "the_cover_shot 2"]);
    s.meta.sim = SIM_ACTIVATE_FRESH;
    expect(unplayedInOneGo(s)).toEqual(["owls_at_night_camp 3"]);
  }, 120_000);

  it("what a use gives is a source: photos are put down only when the blinds give fewer than a step asks", () => {
    const s = again(stored());
    const put = (n: number) => {
      const x = structuredClone(s);
      const st = x.quests.find((q) => q.id === "eight_for_the_album")!.stages[0]!;
      st.objective.n = n;
      for (const q of x.quests) for (const o of q.stages) o.begin = o.begin?.filter((a) => a.do !== "spawn_item");
      settleMissionItems(x, x.open!.home, () => {});
      return (st.begin ?? []).filter((a) => a.do === "spawn_item").length;
    };
    expect([put(2), put(20)]).toEqual([0, 1]);
  });

  it("an altar of the same item with another name stays an altar that takes it", () => {
    const s = stored();
    s.objects.push({ ...s.objects.find((o) => o.id === "lion_blind")!, id: "photo_shrine", name: "Photo Shrine", flag: "" });
    settleGivingAltars(s, () => {});
    expect(s.objects.find((o) => o.id === "photo_shrine")!.item).toBe("wildlife_photo");
    expect(s.objects.find((o) => o.id === "lion_blind")!.item).toBe("");
  });

  it("the reference games are left as they are", () => {
    for (const f of Object.values(OPEN_FIXTURES)) {
      const s = parseSpec(structuredClone(f));
      const was = structuredClone(s);
      settleGivingAltars(s, () => {});
      settleMetStages(s, () => {});
      expect(s).toEqual(was);
    }
  });
});
