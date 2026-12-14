/** degrade turns only the key gates a dead end's explanation names into items gates (phase 6, item 2). */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, Issue, VerifyReport } from "@gen/spec";
import { degrade } from "./repair";

const report = (issues: Issue[]): VerifyReport => ({ ok: false, issues, playtests: [], checklist: [], balance: {} }) as unknown as VerifyReport;
const err = (code: string, message: string): Issue => ({ code, severity: "error", path: "win", message });

function twoKeys(): GameSpec {
  const s = structuredClone(FIXTURES.top_lanternfox!);
  s.items.push({ ...s.items[0]!, id: "brass_key", name: "Brass Key", kind: "key" }, { ...s.items[0]!, id: "iron_key", name: "Iron Key", kind: "key" });
  const conns = s.regions.flatMap((r) => r.connections);
  conns[0]!.gate = { kind: "key", ref: "brass_key", n: 1 };
  conns[1]!.gate = { kind: "key", ref: "iron_key", n: 1 };
  return s;
}
const gates = (s: GameSpec) => s.regions.flatMap((r) => r.connections).filter((c) => c.gate && /^(brass|iron)_key$/.test(c.gate.ref)).map((c) => `${c.gate!.ref}:${c.gate!.kind}`).sort();

describe("degrade and key gates", () => {
  it("a dead end that names one key changes only that key's gate", () => {
    const d = degrade(twoKeys(), report([err("win.unreachable", "The win condition can never be met: ... ← the key gate (brass_key) on a → b is spent.")]));
    expect(gates(d.spec)).toEqual(["brass_key:items", "iron_key:key"]);
  });

  it("a dead end that names no key changes only keys with more locks than copies", () => {
    const s = twoKeys();
    const conns = s.regions.flatMap((r) => r.connections);
    conns[2]!.gate = { kind: "key", ref: "iron_key", n: 1 };
    s.regions[0]!.beats.push({ beat: "treasure", ref: "iron_key" }, { beat: "treasure", ref: "brass_key" });
    const d = degrade(s, report([err("quest.stage_unreachable", "its target is reachable, but not while this stage is active (an earlier step uses up or locks what it needs).")]));
    expect(gates(d.spec)).toEqual(["brass_key:key", "iron_key:items", "iron_key:items"]);
  });
});
