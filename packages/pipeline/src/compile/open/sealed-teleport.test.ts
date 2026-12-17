/**
 * open.teleport_into_seal (#290): a district whose only way in waits on a late story mission, and an earlier mission
 * that teleports the player inside. The static search counts the district as entered; the built crossing stays shut,
 * so the player is locked in. The check names it; the mend opens the way with the mission that carries the player
 * across (a flag its stage sets just before the teleport, or a quest gate on it for a teleport in its rewards).
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type Action, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { sealedTeleports, staticCheck } from "@gen/verify";
import { KNOWN_IN_STORED, STORED_FIXES, sealedTeleportFix, settleByCode } from "../../stages/repair";
import { storedRepairLines } from "../../stored-lines";
import { settleSealedTeleports } from "./sealed-teleport";

const LATE = "m5_relays";
const EARLY = "m2_hot_cargo";
const tp = (): Action => ({ do: "teleport", ref: "palm_heights", at: "palm_gazebo", n: 0, text: "" } as Action);
const way = (s: GameSpec) => s.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "palm_heights")!;

/** The city reference game with Palm Heights shut until a late mission, and an early mission teleporting into it. */
function lockedIn(where: "begin" | "rewards" = "begin"): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
  way(s).gate = { kind: "quest", ref: LATE, n: 1 };
  const q = s.quests.find((x) => x.id === EARLY)!;
  if (where === "begin") q.stages[0]!.begin = [...(q.stages[0]!.begin ?? []), tp()];
  else q.rewards.push(tp());
  return parseSpec(s);
}
const errors = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error").map((i) => i.code);

describe("a teleport into a district sealed until a later mission (#290)", () => {
  it("the check names the mission, the district and the gate it waits on", () => {
    const s = lockedIn();
    const f = sealedTeleports(s);
    expect(f.map((x) => [x.quest, x.stage, x.region, x.from, x.gate])).toEqual([[EARLY, 0, "palm_heights", "old_quarter", LATE]]);
    const issues = staticCheck(s).issues.filter((i) => i.code === "open.teleport_into_seal");
    expect(issues).toHaveLength(1);
    expect(issues[0]!.severity).toBe("error");
    expect(issues[0]!.message).toMatch(/locked in palm_heights/);
  });

  it("is quiet when the teleporting mission comes after the gate's mission, or is that mission", () => {
    const s = lockedIn();
    way(s).gate = { kind: "quest", ref: "m1_wheels", n: 1 };
    expect(sealedTeleports(s)).toEqual([]);
    way(s).gate = { kind: "quest", ref: EARLY, n: 1 };
    expect(sealedTeleports(s)).toEqual([]);
    way(s).gate = { kind: "flag", ref: "some_flag", n: 1 };
    expect(sealedTeleports(s)).toEqual([]);
  });

  it("the mend: a stage's teleport sets a flag that opens the way just before it; nothing else moves; no new error", () => {
    const before = lockedIn();
    const s = structuredClone(before);
    const fixes: string[] = [];
    settleSealedTeleports(s, (m) => fixes.push(m));
    expect(fixes).toEqual([`the way from old_quarter to palm_heights opens when ${EARLY} takes the player there (stage 1), not when you finish ${LATE}: the player would be locked in palm_heights`]);
    expect(way(s).gate).toEqual({ kind: "flag", ref: "palm_heights_way_open", n: 1 });
    const begin = s.quests.find((q) => q.id === EARLY)!.stages[0]!.begin!;
    expect(begin.slice(-2).map((a) => [a.do, a.ref])).toEqual([["set_flag", "palm_heights_way_open"], ["teleport", "palm_heights"]]);
    expect(sealedTeleports(s)).toEqual([]);
    expect(errors(parseSpec(s))).toEqual(errors(OPEN_FIXTURES.open_saltmarrow!));
    // The rest of the game is as written.
    expect({ ...s, quests: [], regions: [] }).toEqual({ ...before, quests: [], regions: [] });
  });

  it("a teleport in the rewards opens the way with that mission; a door mirroring the gate follows", () => {
    const s = lockedIn("rewards");
    s.objects.push({ ...s.objects[0]!, id: "palm_gate", type: "door", name: "Palm Gate", region: "old_quarter", at: "", item: "", gate: { kind: "quest", ref: LATE, n: 1 } } as GameSpec["objects"][number]);
    const fixes: string[] = [];
    settleSealedTeleports(s, (m) => fixes.push(m));
    expect(fixes[0]).toMatch(new RegExp(`opens when you finish ${EARLY} \\(the mission that takes the player there\\), not when you finish ${LATE}`));
    expect(way(s).gate).toEqual({ kind: "quest", ref: EARLY, n: 1 });
    expect(s.objects.find((o) => o.id === "palm_gate")!.gate).toEqual({ kind: "quest", ref: EARLY, n: 1 });
    expect(sealedTeleports(s)).toEqual([]);
  });

  it("the earliest mission that teleports in opens the way", () => {
    const s = lockedIn();
    s.quests.find((q) => q.id === "m4_witness")!.stages[0]!.begin = [tp()];
    expect(sealedTeleports(s)).toHaveLength(2);
    const fixes: string[] = [];
    settleSealedTeleports(s, (m) => fixes.push(m));
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toContain(`when ${EARLY} takes the player there`);
    expect(s.quests.find((q) => q.id === "m4_witness")!.stages[0]!.begin!.map((a) => a.do)).toEqual(["teleport"]);
  });

  it("as a Fix: settled by code, a stored settle, and the republish line says what changed", () => {
    const s = lockedIn();
    const r = settleByCode(s, new Set(["open.teleport_into_seal"]));
    expect(r.fixes).toContain(sealedTeleportFix);
    expect(sealedTeleports(r.spec)).toEqual([]);
    expect(STORED_FIXES).toContain(sealedTeleportFix);
    expect(KNOWN_IN_STORED.has("open.teleport_into_seal")).toBe(true);
    const lines = storedRepairLines(s, r.spec);
    const title = s.quests.find((q) => q.id === EARLY)!.title;
    const name = s.regions.find((x) => x.id === "palm_heights")!.name || "palm_heights";
    expect(lines).toContain(`The way into ${name} has changed: the story opens it in "${title}".`);
  });

  it("both reference games are untouched", () => {
    for (const name of ["open_saltmarrow", "open_sundered_vale"] as const) {
      const s = structuredClone(OPEN_FIXTURES[name]!);
      const fixes: string[] = [];
      settleSealedTeleports(s, (m) => fixes.push(m));
      expect(fixes).toEqual([]);
      expect(s).toEqual(OPEN_FIXTURES[name]);
      expect(sealedTeleports(s)).toEqual([]);
      const spec = OPEN_FIXTURES[name]!;
      expect(sealedTeleportFix.apply(spec).spec).toBe(spec);
    }
  });
});
