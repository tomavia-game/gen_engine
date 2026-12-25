import type { z } from "zod";
import type { GameSpec } from "../../spec";

export type SpecInput = z.input<typeof GameSpec>;
type RegionInput = SpecInput["regions"][number];

export const LOOK: SpecInput["look"] = {
  treatment: "painted", uiTheme: "cozy", sfxKit: "soft", health: "hearts",
  music: { title: "mysterious", explore: "mysterious", combat: "tense", boss: "epic" },
};

export const person = (id: string, name: string, role: string, region: string, at: string, dialogue = ""): NonNullable<SpecInput["npcs"]>[number] => ({
  id, name, role, look: { tags: role }, bible: { personality: "Plain and tired.", voice: "Short sentences.", wants: "To get home." }, region, at, dialogue,
});

export const spot = (id: string, name: string, tags = name) => ({ id, name, tags });

const SIDE_LAYOUT: Record<string, RegionInput["layout"]> = {
  top_town: "side_hub", top_interior: "side_hub", top_overworld: "side_linear", top_chambers: "side_linear", top_dungeon: "side_linear", top_arena: "side_arena",
};

export function sideOf(spec: SpecInput): SpecInput {
  return {
    ...spec,
    meta: { ...spec.meta, view: "side" },
    player: { ...spec.player, aim: "facing", abilities: ["dash"] },
    regions: spec.regions.map((r) => ({ ...r, layout: SIDE_LAYOUT[r.layout] ?? r.layout, beats: r.beats.map((b) => (b.beat === "combat_room" ? { ...b, beat: "gauntlet" as const } : b)) })),
  };
}
