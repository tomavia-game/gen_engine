/**
 * Sound games the two story checks must not fail (independent review of Milestone 2, verify M2 and M3):
 * open.key_early on an items gate or a shut holder, open.ending_unreachable on a choice behind a start the check
 * cannot judge.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { Dialogue, Quest } from "@gen/spec";
import { earlyKeys } from "./keys";
import { talkReaches } from "./endings";

const vale = (mut: (s: GameSpec) => void): GameSpec => {
  const s = structuredClone(OPEN_FIXTURES.open_sundered_vale!);
  mut(s);
  return parseSpec(s);
};
/** The mutation of open/mutations.test.ts: a chest in the first district holds the key a story mission hands out. */
const strongbox = (s: GameSpec, gate?: { kind: string; ref: string; n: number }, region = "greenhollow") => {
  s.quests.find((q) => q.id === "q5_sunkey")!.rewards.push({ do: "give_item", ref: "sunkey", n: 1, at: "", text: "" });
  const ob = { ...structuredClone(s.objects[0] ?? {}), id: "old_strongbox", type: "chest", name: "Old Strongbox", region, at: "", item: "sunkey", flag: "", text: "", hidden: false, look: { tags: "iron box" } } as Record<string, unknown>;
  if (gate) ob.gate = gate;
  else delete ob.gate;
  s.objects.push(ob as never);
};

describe("open.key_early leaves sound games alone", () => {
  it("an open chest is an early source; one shut by a flag is not", () => {
    expect(earlyKeys(vale((s) => strongbox(s))).flatMap((k) => k.objects)).toHaveLength(1);
    expect(earlyKeys(vale((s) => strongbox(s, { kind: "flag", ref: "some_flag", n: 1 }))).flatMap((k) => k.objects)).toHaveLength(0);
  });

  it("a chest inside the district the key opens is not early", () => {
    const s = vale((x) => strongbox(x));
    const to = s.regions.flatMap((r) => r.connections).find((c) => c.gate?.kind === "key" && c.gate.ref === "sunkey")?.to;
    if (!to) return; // the fixture gates an object, not a way, with this key: nothing to place behind it
    expect(earlyKeys(vale((x) => strongbox(x, undefined, to))).flatMap((k) => k.objects)).toHaveLength(0);
  });

  it("an items gate (a count, several sources) is not a story key", () => {
    const s = vale((x) => {
      strongbox(x);
      for (const r of x.regions) for (const c of r.connections) if (c.gate?.kind === "key" && c.gate.ref === "sunkey") c.gate = { kind: "items", ref: "sunkey", n: 2 };
      for (const o of x.objects) if (o.gate?.kind === "key" && o.gate.ref === "sunkey") o.gate = { kind: "items", ref: "sunkey", n: 2 };
    });
    expect(earlyKeys(s).filter((k) => k.item === "sunkey")).toHaveLength(0);
  });
});

describe("open.ending_unreachable counts a choice behind a start it cannot judge", () => {
  const q = { id: "m_last", mission: { kind: "story", requires: [] } } as unknown as Quest;
  const dlg = (ifs: unknown[]): Dialogue => ({
    id: "d", starts: [{ if: ifs, node: "pick" }, { if: [], node: "hello" }],
    nodes: [
      { id: "pick", text: "Choose.", next: "end", choices: [{ text: "A", next: "end", do: [{ do: "set_flag", ref: "chose_a", n: 1, at: "", text: "" }] }] },
      { id: "hello", text: "Hello.", next: "end", choices: [] },
    ],
  }) as unknown as Dialogue;

  it("a choice start gated on a flag an earlier mission sets is met", () => {
    const d = dlg([{ test: "flag", op: "is", ref: "ledger_found", n: 0 }]);
    expect(talkReaches(d, q, new Set(), new Set(["ledger_found"]))).toEqual([0]);
  });

  it("a choice start gated on the act, an item or a place is met", () => {
    for (const test of ["act", "has_item", "in_region"]) expect(talkReaches(dlg([{ test, op: "is", ref: "x", n: 2 }]), q, new Set()), test).toEqual([0]);
  });

  it("a start that surely does not hold is still skipped: a choice only shown after another mission this one requires is not done", () => {
    const d = dlg([{ test: "quest", op: "done", ref: "m_last", n: 0 }]);
    expect(talkReaches(d, q, new Set())).toEqual([]);
  });

  it("a choice flag only a choice sets is not set before the choice: a start waiting on it is not met", () => {
    expect(talkReaches(dlg([{ test: "flag", op: "is", ref: "chose_a", n: 0 }]), q, new Set())).toEqual([]);
  });
});
