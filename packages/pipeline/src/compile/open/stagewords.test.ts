import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { axesFromChoice, type AxisChoice } from "../../authoring/axes";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";

const file = path.resolve(__dirname, "../../../smoke-results/round-f/a_peaceful_open_world_on_an_african_savanna_with.json");
const record = JSON.parse(readFileSync(file, "utf8")) as { axes: { choice: AxisChoice }; sections: Omit<Authoring, "axes" | "seed"> };
type Stage = { text: string; type: string; ref: string; to: string };
type Mission = { id: string; title: string; at: string; stages: Stage[] };

function rebuilt(edit?: (missions: Mission[]) => void) {
  const s = structuredClone(record.sections);
  edit?.((s.open!.missions as unknown as { missions: Mission[] }).missions);
  return compile({ ...s, seed: 1, axes: axesFromChoice(record.axes.choice, {}) } as Authoring);
}
const used = (spec: GameSpec, mission: string) => {
  const st = spec.quests.find((q) => q.id === mission)!.stages.find((x) => x.objective.type === "activate")!;
  return spec.objects.find((x) => x.id === st.objective.ref)!;
};

describe("a mission step whose words and id disagree (#340)", () => {
  it("every photo step of the stored game ends where its words say", () => {
    const { spec } = rebuilt();
    const at = Object.fromEntries(["lions_at_lion_rock", "tall_necks_at_tall_grove", "birds_from_the_lookout", "crowned_eagle", "a3_sunset_album", "the_cover_shot"].map((m) => [m, used(spec, m)?.at]));
    expect(at).toEqual({ lions_at_lion_rock: "lion_rock", tall_necks_at_tall_grove: "tall_grove", birds_from_the_lookout: "lookout_tower", crowned_eagle: "eagle_ledge", a3_sunset_album: "lion_rock", the_cover_shot: "rhino_wallow" });
    expect(new Set(["lions_at_lion_rock", "tall_necks_at_tall_grove", "birds_from_the_lookout", "the_cover_shot"].map((m) => used(spec, m).id)).size).toBe(4);
    const made = used(spec, "the_cover_shot");
    expect(made).toMatchObject({ name: "Rhino Wallow Photo Blind", region: "hidden_valley", item: "" });
    const { issues } = staticCheck(spec);
    expect(issues.filter((i) => i.code === "text.stray_place" && /photo of|cover photo/i.test(i.message))).toEqual([]);
    const area = buildWorld(spec, 1);
    expect(JSON.stringify(area.areas)).toContain(made.id);
  });

  it("the settled steps stay as they are in the next compile", () => {
    const { spec } = rebuilt();
    const again = compile({ ...decompile(spec), seed: 1 } as unknown as Authoring).spec;
    expect(again.objects.map((x) => x.id)).toEqual(spec.objects.map((x) => x.id));
    expect(again.quests.map((q) => q.stages.map((s) => s.objective.ref))).toEqual(spec.quests.map((q) => q.stages.map((s) => s.objective.ref)));
  });

  it("a guessed id that ties goes to the object where the stage or its mission is", () => {
    const stage = (ms: Mission[]) => ms.find((m) => m.id === "tall_necks_at_tall_grove")!.stages.find((s) => s.type === "activate")!;
    for (const over of [{ text: "Take a photo of the giraffes" }, { text: "Take a photo of the giraffes", to: "tall_grove" }]) {
      const { spec } = rebuilt((ms) => Object.assign(stage(ms), { ref: "photo_blind", ...over }));
      expect(used(spec, "tall_necks_at_tall_grove").id).toBe("giraffe_blind");
    }
  });

  it("an id of the naming rule that nobody wrote is the thing at that place", () => {
    const { spec } = rebuilt((ms) => {
      const st = ms.find((m) => m.id === "birds_from_the_lookout")!.stages.find((s) => s.type === "activate")!;
      st.ref = "lookout_tower_spotting_scope";
    });
    expect(used(spec, "birds_from_the_lookout")).toMatchObject({ at: "lookout_tower" });
  });

  it("a line that says where a thing is taken from does not change where it goes", () => {
    const s = GameSpec.parse((JSON.parse(readFileSync(path.resolve(__dirname, "../../../../../docs/study/2026-12-16/bundles/dry-gulch.json"), "utf8")) as { spec: unknown }).spec);
    const { spec } = compile({ ...decompile(s), seed: 1 } as unknown as Authoring);
    expect(spec.quests.find((q) => q.id === "borrowed_horse")!.stages.find((st) => st.objective.type === "steal")!.objective.to).toBe("rosas_saloon");
  });

  it("a drive goes to the one place its line says", () => {
    const { spec, repairs } = rebuilt((ms) => {
      ms.find((m) => m.id === "tall_necks_at_tall_grove")!.stages.find((s) => s.type === "drive")!.to = "elephant_pool";
    });
    expect(spec.quests.find((q) => q.id === "tall_necks_at_tall_grove")!.stages.find((s) => s.objective.type === "drive")!.objective.to).toBe("tall_grove");
    expect(repairs.some((r) => r.includes("so it goes there, not to elephant_pool"))).toBe(true);
  });
});
