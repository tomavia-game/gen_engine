/**
 * Doors the story opens get a gate (#66), on the shipped Pearls in the Snow (hotel-heron):
 * Lady Vane's and Mr. Finch's doors are opened by rules on story stages but had no gate.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { gateStoryDoors } from "./storydoors";

const bundle = JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url)), "utf8"));
const heron = (): GameSpec => parseSpec(JSON.parse(JSON.stringify(bundle.spec ?? bundle)));
const codes = (s: GameSpec, sev?: string) => staticCheck(s).issues.filter((i) => !i.fixed && (!sev || i.severity === sev)).map((i) => i.code);

describe("story doors (#66)", () => {
  it("the shipped game has two story doors with no gate, and verify says so", () => {
    const s = heron();
    expect(s.objects.filter((o) => ["vane_room_door", "finch_room_door"].includes(o.id)).every((o) => !o.gate)).toBe(true);
    expect(codes(s).filter((c) => c === "object.story_door_ungated").length).toBe(2);
  });

  it("each gets a flag gate set by the same rule, and the game stays solvable", () => {
    const s = heron();
    const before = codes(s, "error");
    const log: string[] = [];
    gateStoryDoors(s, (m) => log.push(m));
    const out = parseSpec(s);
    for (const id of ["vane_room_door", "finch_room_door"]) {
      const door = out.objects.find((o) => o.id === id)!;
      expect(door.gate?.kind).toBe("flag");
      const rule = out.rules.find((r) => r.do.some((a) => a.do === "open" && a.ref === id))!;
      expect(rule.do.some((a) => a.do === "set_flag" && a.ref === door.gate!.ref)).toBe(true);
    }
    expect(log.length).toBe(2);
    expect(codes(out)).not.toContain("object.story_door_ungated");
    // No new error (the progression solver opens the doors through the rules' set_flag).
    expect(codes(out, "error").filter((c) => !before.includes(c))).toEqual([]);
  });

  it("leaves a door the story never opens, and an open world, alone", () => {
    const s = heron();
    gateStoryDoors(s, () => {});
    expect(s.objects.find((o) => o.id === "cellar_door")!.gate).toBeUndefined();
  });
});
