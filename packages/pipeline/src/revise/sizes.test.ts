/**
 * How much a revision sends the model (no real calls): characters of the user messages of every edit
 * call, before (every call gets its whole part; text requests through the sections) and after (text
 * requests edit the spec directly with only the concerned lines; structural calls get the concerned
 * entries and a listing of the rest, and a call with nothing concerned is skipped).
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec, RevisionArea } from "@gen/spec";
import { editSections } from "./edit";
import { reviseDirect } from "./direct";
import { sectionsOf } from "./run";
import { reviseSetup, runFor, settle, triageOut } from "./testkit";

const userChars = (reqs: { label: string; user: string }[]) => reqs.filter((r) => r.label.startsWith("revise_") && r.label !== "revise_triage").reduce((n, r) => n + r.user.length, 0);

interface Sample {
  name: string;
  prompt: (s: GameSpec) => string;
  areas: RevisionArea[];
  concerns: (s: GameSpec) => string[];
  adds: boolean;
  rename: boolean;
}

const SAMPLES: Sample[] = [
  { name: "rename + friendlier", prompt: (s) => `Rename ${s.npcs[0]!.name} to Pip and make Pip friendlier`, areas: ["text"], concerns: (s) => [s.npcs[0]!.id], adds: false, rename: true },
  { name: "add an enemy to a place", prompt: (s) => `Add a frost wolf enemy to ${s.regions[0]!.name}`, areas: ["enemies"], concerns: (s) => [s.regions[0]!.id], adds: true, rename: false },
  { name: "a character sells an item", prompt: (s) => `${s.npcs[0]!.name} should sell ${s.items[0]!.name}`, areas: ["items"], concerns: (s) => [s.npcs[0]!.id, s.items[0]!.id], adds: false, rename: false },
];

async function measure(spec: GameSpec, x: Sample, after: boolean): Promise<{ chars: number; calls: number }> {
  const s = reviseSetup(spec, x.prompt(spec), null);
  const run = runFor(s);
  const tri = triageOut({ areas: x.areas, concerns: x.concerns(spec), adds: x.adds, rename: x.rename });
  if (after && x.areas.every((a) => a === "text")) {
    await reviseDirect(run, s.input, { ...tri, renames: [], renameOnly: false, balance: [], by: "model", reason: "", suggestions: [], missing: [], alreadyNamed: [] }, { prove: false });
  } else {
    await editSections(run, sectionsOf(spec), { request: x.prompt(spec), earlier: [], areas: x.areas, rename: x.rename, spec, ...(after ? { concerns: tri.concerns, adds: tri.adds } : {}) });
  }
  const reqs = s.models.requests.filter((r) => r.label.startsWith("revise_"));
  return { chars: userChars(reqs), calls: reqs.length };
}

describe("prompt sizes of a revision", () => {
  it("are smaller with the direct path and concerned entries, on the four fixtures", async () => {
    const rows: string[] = ["| fixture | request | before: calls, chars | after: calls, chars |", "|---|---|---|---|"];
    for (const [name, f] of Object.entries(FIXTURES)) {
      const spec = settle(f);
      for (const x of SAMPLES) {
        const b = await measure(spec, x, false);
        const a = await measure(spec, x, true);
        rows.push(`| ${name} | ${x.name} | ${b.calls}, ${b.chars} | ${a.calls}, ${a.chars} |`);
        expect(a.chars).toBeLessThan(b.chars);
        expect(a.calls).toBeLessThanOrEqual(b.calls);
      }
    }
    console.log(rows.join("\n"));
  }, 120_000);
});
