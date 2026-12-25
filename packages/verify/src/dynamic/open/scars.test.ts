import { describe, expect, it } from "vitest";
import { Flag, OPEN_FAIR, districtAt, type GameSpec, type ScarKind } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim";
import type { Entity } from "@gen/sim/entity";
import { ACTION_IMPLS } from "@gen/sim/logic/index";
import { run } from "@gen/sim/testing";

const CITY = Object.values(OPEN_FIXTURES).find((s) => s.open!.family === "city")!;

function start(kind: ScarKind, at = 0): { g: Game; region: string } {
  const spec: GameSpec = structuredClone(CITY);
  const home = buildWorld(spec, 1).areas.open!;
  const first = districtAt(home, home.anchors.start!.x, home.anchors.start!.y);
  const region = at === 0 ? first : spec.regions.find((r) => r.layout === "top_open" && r.id !== first)!.id;
  spec.scars = [{ id: "change", region, kind, text: "It happened." }];
  return { g: new Game({ spec, world: buildWorld(spec, 1), seed: 1 }), region };
}
const scar = (g: Game) => ACTION_IMPLS.scar!(g, { do: "scar", ref: "change", n: 0, at: "", text: "" });
const hash = (g: Game) => JSON.stringify([Array.from(g.grid.tiles).reduce((a, t) => (Math.imul(a, 31) + t) | 0, 7), g.area.open!.roads.edges.length, g.area.open!.chunkSpawns]);

describe("an open world changes under the player's feet", () => {
  it("changes at once, comes back from a save, and going back undoes it", () => {
    const { g } = start("collapsed");
    const clean = g.save();
    const before = hash(g);
    run(g, 30);
    scar(g);
    run(g, 30);
    expect(hash(g)).not.toBe(before);
    const { g: again } = start("collapsed");
    again.load(g.save());
    expect(hash(again)).toBe(hash(g));
    expect(again.state.scars).toEqual(g.state.scars);
    g.load(clean);
    expect(hash(g)).toBe(before);
  });

  it("nobody is left inside a wall, and nobody hostile appears in view", () => {
    const { g } = start("occupied");
    run(g, 120);
    scar(g);
    const old = new Set((g.d.state.entities as Entity[]).map((e) => e.id));
    for (let t = 0; t < 40; t++) {
      run(g, 3);
      for (const e of g.d.state.entities as Entity[]) {
        if (old.has(e.id)) continue;
        old.add(e.id);
        if (e.kind !== "enemy" || !e.uid.startsWith("s:")) continue;
        expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeGreaterThanOrEqual(OPEN_FAIR.view.foot);
      }
    }
    expect(g.player.flags & Flag.Driving).toBe(0);
    expect(g.grid.blocked(Math.floor(g.player.x), Math.floor(g.player.y), g.player.mask)).toBe(false);
  });

  it("people and traffic thin out where a district was emptied", () => {
    const { g, region } = start("emptied");
    run(g, 60 * 20);
    scar(g);
    run(g, 60 * 40);
    const left = (g.d.state.entities as Entity[]).filter((e) => !e.gone && (e.kind === "ped" || e.ai.c?.m === "traffic") && districtAt(g.area, e.x, e.y) === region);
    expect(left.length).toBeLessThanOrEqual(3);
  });
});
