/**
 * An edit is judged only on what it changed (live edits of 2026-12-16 on the Milestone 2b build).
 * Redline Canyon: two edits were refused with 'Your change would make the game say something it does not do:
 * "Watch for Patrol Spotters."', a banner neither edit had touched. Tide Knight: "Add a shop that sells a stronger
 * claw" was refused because the new item's line named the old shopkeeper; a new game would have had that line
 * rebuilt by the text pass.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { newUntruths, tellsTruth, textAt } from "./truth";

const dir = path.join(__dirname, "../../../../docs/study/2026-12-16/data");
const load = (slug: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(dir, slug, "bundle.json"), "utf8")) as { spec: unknown }).spec);
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe("a line the edit did not write is never called the creator's change", () => {
  const stored = load("redline-canyon");
  const banner = "regions[4].intro";
  // What the rewrite of the live edits did to the game: no Patrol Spotter is placed anywhere any more. The banner
  // that names them is as the published game has it.
  const edited = clone(stored);
  for (const r of edited.regions) r.enemies = r.enemies.filter((e) => e.enemy !== "patrol_spotter");

  it("the published game is sound, and the edited game makes its untouched banner untrue", () => {
    expect(textAt(stored, banner)).toContain("Watch for Patrol Spotters.");
    expect(newUntruths(stored, stored)).toEqual([]);
    expect(textAt(edited, banner)).toBe(textAt(stored, banner));
    expect(newUntruths(stored, edited).map((u) => u.hit.path)).toContain(banner);
  });

  it("the edit is not stopped for it: the text pass rewrites the banner and the change list says so, or the line stays", async () => {
    const t = await tellsTruth(stored, edited);
    expect(t.stop).toBeUndefined();
    const now = textAt(t.spec, banner)!;
    if (now !== textAt(stored, banner)) {
      expect(now).not.toMatch(/Patrol Spotter/);
      expect(t.lines.some((l) => /^Rewrote .*which the change had made untrue/.test(l))).toBe(true);
    }
    // Whatever is left is recorded, and none of it is in a line the edit wrote.
    for (const u of t.untruths) expect(textAt(stored, u.hit.path)).toBe(textAt(edited, u.hit.path));
  });
});

describe("a fault in the edit's own new text goes through the text pass before the edit is refused", () => {
  const stored = load("tide-knight");
  // The live edit's result: a new shopkeeper sells a new claw, and the claw's line names the old shopkeeper.
  const edited = clone(stored);
  const pip = edited.npcs.find((n) => n.id === "pip")!;
  edited.npcs.push({ ...clone(pip), id: "clink", name: "Clink", dialogue: "", shop: [{ item: "sharp_claw", price: 20 }] } as never);
  edited.items.push({ ...clone(edited.items.find((i) => i.id === "kelp_cake")!), id: "sharp_claw", name: "Sharp Claw", desc: "A stronger claw. Buy it from Pip at Pip's Stall in Tidewhistle Village for Sea Glass." } as never);
  const at = `items[${edited.items.length - 1}].desc`;

  it("the new line names the wrong seller, and that is a finding in the edit's own text", () => {
    const found = newUntruths(stored, edited);
    expect(found.map((u) => u.hit.path)).toContain(at);
  });

  it("the text pass corrects it, the edit goes on, and the change list says what was corrected", async () => {
    const t = await tellsTruth(stored, edited);
    expect(t.stop).toBeUndefined();
    const now = textAt(t.spec, at)!;
    expect(now).not.toMatch(/from Pip\b/);
    expect(t.lines.some((l) => /^Corrected .* so it says what the game does/.test(l))).toBe(true);
    expect(newUntruths(stored, t.spec, edited).filter((u) => u.hit.path === at)).toEqual([]);
  });
});
