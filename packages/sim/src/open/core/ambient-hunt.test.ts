/** The ambient mix favours the kind a running stage asks the player to defeat. */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { input } from "../../testing";
import { ambientKind } from "./ambient";
import { live, openGame, openSpec, place } from "./test-helpers";

/** Ambient kinds that appeared around the Ashfields' centre in 40 seconds of standing there. */
function kindsSeen(spec: GameSpec): Set<string> {
  const g = openGame(spec, { camps: 0 });
  g.inject({ hour: 12, godMode: true });
  const d = g.area.open!.districts.find((x) => x.regionId === "ashfields")!;
  place(g, d.center.x, d.center.y);
  const seen = new Set<string>();
  for (let t = 0; t < 2400; t++) {
    g.step(input({ moveX: 0, moveY: 0 }));
    if (t % 30 === 0) g.inject({ hour: 12 });
    // Each one seen is taken away again, so the district keeps drawing from its mix.
    for (const e of live(g)) {
      if (!ambientKind(e)) continue;
      seen.add(e.ref);
      g.remove(e);
    }
  }
  return seen;
}

describe("ambient enemies and a hunt", () => {
  it("without a hunt both kinds of the district's mix appear", () => {
    const seen = kindsSeen(openSpec("open_sundered_vale", true));
    expect(seen.has("ash_hound")).toBe(true);
    expect(seen.has("ember_imp")).toBe(true);
  });

  it("while a stage asks to defeat one kind, the district sends that kind", () => {
    const spec = openSpec("open_sundered_vale", true, (s) => {
      const q = structuredClone(OPEN_FIXTURES.open_sundered_vale!.quests[0]!);
      q.id = "imp_hunt";
      q.auto = true;
      delete (q as { mission?: unknown }).mission;
      q.stages = [{ ...structuredClone(q.stages[0]!), objective: { type: "defeat", ref: "ember_imp", to: "", n: 3 }, then: [], begin: [] }];
      s.quests.push(q);
    });
    const seen = kindsSeen(spec);
    expect(seen.has("ember_imp")).toBe(true);
    expect(seen.has("ash_hound")).toBe(false);
  });
});
