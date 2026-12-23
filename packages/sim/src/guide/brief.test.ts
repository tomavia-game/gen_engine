import { describe, expect, it } from "vitest";
import type { BuiltWorld, GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Knowledge } from "./knowledge";
import { briefLine } from "./brief";

function know(spec: GameSpec): Knowledge {
  return new Knowledge(spec, { areas: {} } as unknown as BuiltWorld);
}

describe("brief tracker lines", () => {
  const fox = know(FIXTURES.top_lanternfox!);

  it("drops the place, the exit directions and the count, and keeps what to do", () => {
    expect(briefLine(fox, "Talk to Postmaster Ode at the Post Office in Lowmarsh Village.")).toBe("Talk to Postmaster Ode");
    expect(briefLine(fox, "Bring the Letter for Sedge to Sedge at Sedge's Stilt House on the Marsh Road. Take the north exit from Lowmarsh Village.")).toBe("Bring the Letter for Sedge to Sedge");
    expect(briefLine(fox, "Reach the Mill Cellars. Take the north exit from the Marsh Road.")).toBe("Reach the Mill Cellars");
    expect(briefLine(fox, "Defeat the Unread in the Mill Cellars.")).toBe("Defeat the Unread");
    expect(briefLine(fox, "Open the chest in the Mill Cellars to get the Wax Key.")).toBe("Open the chest to get the Wax Key");
    expect(briefLine(fox, "Clear the room: the doors open when every enemy is down.")).toBe("Clear the room");
    expect(briefLine(fox, "Defeat 3 Marsh Slimes on the Marsh Road (1 of 3).")).toBe("Defeat 3 Marsh Slimes");
    expect(briefLine(fox, "Collect 2 more Wax Seals. 1 is in the Mill Cellars.")).toBe("Collect 2 more Wax Seals");
    expect(briefLine(fox, "Reach the Writing Room in the north of the Mill Cellars.")).toBe("Reach the Writing Room");
  });

  it("leaves a line that names no place as it is, without its full stop", () => {
    expect(briefLine(fox, "Sleep in the bed until morning.")).toBe("Sleep in the bed until morning");
    expect(briefLine(fox, "")).toBe("");
  });

  it("drops a countdown the timer already shows", () => {
    expect(briefLine(fox, "Drive the fare to the marked stop before 41 seconds run out.")).toBe("Drive the fare to the marked stop");
    expect(briefLine(fox, "Get back on the Scooter within 9 seconds.")).toBe("Get back on the Scooter");
    expect(briefLine(fox, "Survive for 60 seconds.")).toBe("Survive for 60 seconds");
  });

  it("does not cut a place name out of an item's or a person's name", () => {
    const spec = FIXTURES.top_lanternfox!;
    const region = spec.regions[0]!.name;
    const item = `Map of ${region}`;
    const k = know({ ...spec, items: [...spec.items, { ...spec.items[0]!, id: "map_x", name: `Seal from ${region}` }] });
    expect(briefLine(k, `Bring the Seal from ${region} to Sedge on the Marsh Road.`)).toBe(`Bring the Seal from ${region} to Sedge`);
    expect(briefLine(k, `Find the ${item}.`)).toBe(`Find the ${item}`);
  });
});
