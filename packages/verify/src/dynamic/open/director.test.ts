import { describe, expect, it } from "vitest";
import { guideGoal } from "./director";
import type { OpenBot } from "./bot";

/** Just what guideGoal reads: the guide's line and target, and the entity it points at. */
const botAt = (instruction: string, variant: string, gate?: { kind: string; ref: string; n: number }): OpenBot =>
  ({
    spec: { objects: [{ id: "thing", type: variant, ...(gate ? { gate } : {}) }] },
    state: {
      areaId: "open",
      guide: { instruction, target: { entity: 7, x: 5.5, y: 5.5 } },
      entities: [{ id: 7, kind: "object", variant, ref: "thing", x: 5.5, y: 5.5, w: 1, h: 1, flags: 0, hp: 0 }],
    },
  }) as unknown as OpenBot;

describe("the goal for where the guide points", () => {
  it("walks onto what is used by touch, and presses beside what is used with a press", () => {
    expect(guideGoal(botAt("Touch the Forge Rest in Rustroot Hollow.", "checkpoint"))).toMatchObject({ kind: "go", x: 5.5, y: 5.5, feet: true });
    expect(guideGoal(botAt("Stand on the Old Plate in the Delve.", "pressure_plate"))).toMatchObject({ kind: "go", feet: true });
    expect(guideGoal(botAt("Open the Shore Chest on the Strand.", "chest"))).toMatchObject({ kind: "use", entity: 7 });
    expect(guideGoal(botAt("Break the Old Crate on the Strand.", "breakable"))).toMatchObject({ kind: "smash", entity: 7 });
  });

  it("walks into the doorway of a gated door, which opens by itself, and presses beside a plain one", () => {
    expect(guideGoal(botAt("Open the Lair Door in the Ember Flats.", "door", { kind: "key", ref: "sun_key", n: 1 }))).toMatchObject({ kind: "go", x: 5.5, y: 5.5, feet: true });
    expect(guideGoal(botAt("Open the Shed Door in the Yard.", "door"))).toMatchObject({ kind: "use", entity: 7 });
  });
});
