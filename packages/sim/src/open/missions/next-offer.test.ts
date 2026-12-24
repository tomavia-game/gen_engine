import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { openGame, openSpec } from "../core/test-helpers";
import { missions } from "./data";
import { declineOffer, offersAt, onInteract } from "./offers";

describe("a giver's next job after a decline", () => {
  it("offers the first job, then the second once the first is declined, then the first again", () => {
    const src = OPEN_FIXTURES.open_saltmarrow!;
    const first = structuredClone(src.quests.find((q) => q.mission?.giver && !(q.mission.requires ?? []).length)!);
    const giver = first.mission!.giver;
    const spec = openSpec("open_saltmarrow", true, (s) => {
      const a = { ...structuredClone(first), id: "job_a", title: "Job A", auto: false, mission: { ...first.mission!, kind: "side" as const, requires: [] } };
      const b = { ...structuredClone(first), id: "job_b", title: "Job B", auto: false, mission: { ...first.mission!, kind: "side" as const, requires: [] } };
      s.quests.push(a, b);
      s.npcs.find((n) => n.id === giver)!.dialogue = "";
    });
    const g = openGame(spec);
    expect(offersAt(g, giver).map((q) => q.id)).toEqual(["job_a", "job_b"]);
    const talk = () => {
      missions(g).declined.length = 0;
      onInteract(g, giver);
      return missions(g).offer;
    };
    expect(talk()).toBe("job_a");
    declineOffer(g);
    expect(talk()).toBe("job_b");
    declineOffer(g);
    expect(talk()).toBe("job_a");
  });
});
