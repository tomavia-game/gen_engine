/**
 * A talk step names where the NPC stands now (issue #74). After an escort the NPC stays where the
 * player took them; the guide once worded the place from the NPC's home (its spawn point) and sent
 * the player back across the map: "Talk to Nell at the Glass Plaza in Neon Mile" while Nell stood
 * at the Drip Loft in Lantern Ring.
 */
import { Quest } from "@gen/spec";
import { describe, expect, it } from "vitest";
import type { Entity } from "../entity";
import { Game } from "../game";
import { openSpec, place, plain } from "../open/core/test-helpers";
import { openTestWorld } from "../open/core/testworld";
import { run } from "../testing";

function game(inside = false): Game {
  const spec = openSpec("open_saltmarrow", true, (s) => {
    plain(s);
    s.quests = [Quest.parse({ id: "main", title: "The Job", main: true, auto: true, stages: [{ text: "Talk to Ines", objective: { type: "talk", ref: "ines_larkspur" } }] })];
  });
  const world = openTestWorld(spec, 1);
  const a = world.areas.open!;
  const home = a.anchors.larkspur_house!;
  a.anchors.start = { x: home.x + 2, y: home.y + 1 };
  if (inside) {
    // Gull Hall as an enterable building: its landmark also has an anchor inside, in an area listed before the
    // open map (as a generated world can), so the guide's first-found point for it is not on the open map.
    const room = { ...structuredClone(world.areas.nightjar_tower!), id: "int_gull_hall", anchors: { gull_hall: { x: 7, y: 5 } } };
    world.areas = { int_gull_hall: room, ...world.areas };
  }
  const g = new Game({ spec, world, seed: 1, autostart: true });
  run(g, 1);
  return g;
}

const instruction = (g: Game) => g.state.quests.find((q) => q.id === "main")!.instruction;

describe("talking to an NPC who has moved (#74)", () => {
  it.each([false, true])("names the landmark the NPC stands at now, and the target is the NPC there (landmark with an inside: %s)", (inside) => {
    const g = game(inside);
    expect(instruction(g)).toBe("Talk to Ines Larkspur at Larkspur House in Palm Heights.");
    // Taken to Gull Hall (as an escort leaves her), with the player beside her.
    const hall = g.area.anchors.gull_hall!;
    const ines = (g.state.entities as Entity[]).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
    ines.x = hall.x + 1;
    ines.y = hall.y + 1;
    place(g, hall.x + 3, hall.y + 1);
    g.d.guideDirty = true;
    run(g, 2);
    const moved = (g.state.entities as Entity[]).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
    expect(moved.id).toBe(ines.id);
    expect(instruction(g)).toBe("Talk to Ines Larkspur at Gull Hall in Harbor Row.");
    const target = g.state.quests.find((q) => q.id === "main")!.target!;
    expect(Math.hypot(target.x - moved.x, target.y - moved.y)).toBeLessThan(1.5);
  });

  it("an NPC who has moved away from every landmark is placed by the district they stand in", () => {
    const g = game();
    const ines = (g.state.entities as Entity[]).find((e) => e.kind === "npc" && e.ref === "ines_larkspur")!;
    const hall = g.area.anchors.gull_hall!;
    // Between landmarks in Harbor Row: no place name close enough, so the district alone.
    const a = g.area;
    const far = (x: number, y: number) => Object.keys(a.anchors).every((k) => !g.spec.regions.some((r) => r.landmarks.some((l) => l.id === k)) || Math.abs(a.anchors[k]!.x - x) >= 8 || Math.abs(a.anchors[k]!.y - y) >= 8);
    let spot = { x: hall.x, y: hall.y };
    for (let d = 8; d < 40 && !far(spot.x, spot.y); d++) spot = { x: hall.x + d, y: hall.y };
    expect(far(spot.x, spot.y)).toBe(true);
    ines.x = spot.x;
    ines.y = spot.y;
    place(g, spot.x + 2, spot.y);
    g.d.guideDirty = true;
    run(g, 2);
    expect(instruction(g)).not.toMatch(/Larkspur House|Palm Heights/);
    expect(instruction(g)).toMatch(/^Talk to Ines Larkspur in /);
  });
});
