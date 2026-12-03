/** L1 life static checks (open/life.ts). */
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { staticCheck } from "../static";
import { openFixture } from "./testkit";

const lifeIssues = (spec: GameSpec): Issue[] => staticCheck(spec).issues.filter((i) => i.code === "open.life_ref" || i.code === "open.event_unfit");

function city(life: Partial<NonNullable<NonNullable<GameSpec["open"]>["life"]>> = {}): GameSpec {
  const s = openFixture("open_saltmarrow");
  s.open!.life = { talk: true, rob: true, events: 3, eventKinds: ["mugging", "ambush", "supply_drop", "trader", "stranded"], companions: [], ...life };
  return s;
}

describe("life checks", () => {
  it("pass the reference games with a full life block, and games without one", () => {
    expect(lifeIssues(openFixture("open_saltmarrow"))).toEqual([]);
    expect(lifeIssues(openFixture("open_sundered_vale"))).toEqual([]);
    const s = city({ companions: [{ npc: "rook_tamsin", role: "fighter", weapon: "bat", after: "m1_wheels" }, { npc: "ines_larkspur", role: "medic", weapon: "", after: "" }] });
    s.quests[0]!.id = "m1_wheels";
    expect(lifeIssues(s)).toEqual([]);
  });

  it("companions name an NPC, a weapon and a quest that exist, once each", () => {
    const s = city({ companions: [
      { npc: "nobody", role: "fighter", weapon: "", after: "" },
      { npc: "rook_tamsin", role: "fighter", weapon: "", after: "no_such_quest" },
      { npc: "rook_tamsin", role: "gunner", weapon: "", after: "" },
    ] });
    const paths = lifeIssues(s).map((i) => i.path);
    expect(paths).toContain("open.life.companions[0].npc");
    expect(paths).toContain("open.life.companions[1].after");
    expect(paths).toContain("open.life.companions[2].npc");
  });

  it("has_companion and world_event name a companion and a kind the game can run", () => {
    const s = city({ companions: [{ npc: "rook_tamsin", role: "fighter", weapon: "", after: "" }] });
    s.rules.push({ id: "r_l1", on: "start", ref: "", n: 0, if: [{ test: "has_companion", ref: "benny_quill", op: "is", n: 0 }], do: [{ do: "world_event", ref: "rare_beast", n: 0, at: "", text: "" }], once: true } as never);
    s.rules.push({ id: "r_l2", on: "start", ref: "", n: 0, if: [{ test: "has_companion", ref: "", op: "is", n: 0 }], do: [{ do: "dismiss", ref: "", n: 0, at: "", text: "" }], once: true } as never);
    const issues = lifeIssues(s);
    const ri = s.rules.length - 2;
    expect(issues.map((i) => i.path).sort()).toEqual([`rules[${ri}].do[0].ref`, `rules[${ri}].if[0].ref`]);
  });

  it("an event kind the game cannot run is an error with the engine's reason; events without kinds is a warning", () => {
    const vale = openFixture("open_sundered_vale");
    vale.open!.life = { talk: true, rob: false, events: 2, eventKinds: ["mugging"], companions: [] };
    const [hit] = lifeIssues(vale);
    expect(hit).toMatchObject({ code: "open.event_unfit", severity: "error", path: "open.life.eventKinds[0]" });
    expect(hit!.message).toMatch(/pedestrians/);
    const off = lifeIssues(city({ events: 0 }));
    expect(off).toHaveLength(1);
    expect(off[0]).toMatchObject({ severity: "warn", path: "open.life.eventKinds" });
    const none = lifeIssues(city({ eventKinds: [] }));
    expect(none[0]).toMatchObject({ severity: "warn", path: "open.life.events" });
  });
});
