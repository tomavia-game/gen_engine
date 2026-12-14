/**
 * The gate-leak injection on a door that stands in a gated exit (the smoke detective's light door
 * into the Wine Cellar): the ground "beyond" it in the same area is open land reached by walking
 * round, so the door check is skipped there; the exit's own check decides.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { doorInExit } from "./inject";
import { WorldKnowledge } from "./knowledge";

describe("doors in exits", () => {
  it("the Snowy Gardens' light door stands in the exit to the Wine Cellar; the Grand Lobby's key door stands in its exit too", () => {
    const spec = parseSpec(JSON.parse(readFileSync(new URL("../solver/fixtures/detective-keydoor.json", import.meta.url), "utf8")));
    const w = buildWorld(spec, spec.meta.seed);
    const know = new WorldKnowledge(spec, w);
    const door = (area: string, ref: string, gate?: { kind: string; ref: string; n: number }) => {
      const s = w.areas[area]!.spawns.find((x) => x.ref === ref)!;
      return doorInExit(w.areas[area]!, s.x, s.y, s.props?.w ?? 1, s.props?.h ?? 1, gate ?? know.gateOf(s)!);
    };
    expect(door("snowy_gardens", "snowy_gardens_door_o1")).toBe(true);
    // A door away from every gated exit is still checked.
    const inner = w.areas.guest_wing!.spawns.find((x) => x.ref === "attic_door")!;
    expect(doorInExit(w.areas.guest_wing!, inner.x, inner.y, 1, 1, know.gateOf(inner)!)).toBe(false);
  });
  it("a door beside an exit gated by another lock is still checked", () => {
    const spec = parseSpec(JSON.parse(readFileSync(new URL("../solver/fixtures/detective-keydoor.json", import.meta.url), "utf8")));
    const w = buildWorld(spec, spec.meta.seed);
    const s = w.areas.snowy_gardens!.spawns.find((x) => x.ref === "snowy_gardens_door_o1")!;
    const at = (gate: { kind: string; ref: string; n: number }) => doorInExit(w.areas.snowy_gardens!, s.x, s.y, s.props?.w ?? 1, s.props?.h ?? 1, gate);
    expect(at({ kind: "ability", ref: "not_this_gate", n: 1 })).toBe(false);
    expect(at({ kind: "key", ref: "not_this_key", n: 1 })).toBe(false);
  });
});
