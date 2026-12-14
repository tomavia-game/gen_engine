/**
 * #50: the text pass makes mechanic promises true or drops them (text/mechanics.ts, run by refreshText).
 * Spec in, spec out, no model: the six shipped specs of the 2026-12-14 playthrough study
 * (../testing/study/<slug>.spec.json, the `spec` of docs/study/2026-12-14/data/<slug>/bundle.json on the
 * study branch) each fail at least one detector before and none after.
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { mechanicPromiseHits } from "@gen/verify";
import { refreshText } from "./stale";
import { MECHANIC_REPAIR, shippedWorld } from "./mechanics";

const study = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`../testing/study/${slug}.spec.json`, import.meta.url), "utf8")));
const hits = (s: GameSpec) => mechanicPromiseHits(s, shippedWorld(s));

/** The text pass as finishResult runs it: the shipped spec against itself as authored. */
function pass(slug: string) {
  const s = study(slug);
  const before = hits(s);
  const res = refreshText(s, structuredClone(s));
  return { s, before, after: hits(s), res };
}

describe("the text pass keeps mechanic promises (#50)", () => {
  // The repair is off in the pipeline until its precision is measured; these tests exercise it switched on.
  beforeAll(() => { MECHANIC_REPAIR.on = true; });
  afterAll(() => { MECHANIC_REPAIR.on = false; });

  it("is off by default: the shipped text is left alone and the hits stay warnings", () => {
    MECHANIC_REPAIR.on = false;
    try {
      const { before, after } = pass("cannery-row");
      expect(before.length).toBeGreaterThan(0);
      expect(after.length).toBe(before.length);
    } finally {
      MECHANIC_REPAIR.on = true;
    }
  });

  it.each(["ringside-couriers", "cannery-row", "sky-shepherd", "hotel-heron", "drowned-archive", "pumpkin-watch"])("%s: detectors hit before, none after", (slug) => {
    const { before, after, res } = pass(slug);
    expect(before.length).toBeGreaterThan(0);
    expect(after.map((h) => `${h.kind} ${h.path}: ${h.sentence}`)).toEqual([]);
    expect(res.left.filter((i) => i.code === "text.promise_unkept" && /^"/.test(i.message))).toEqual([]);
  });

  it("rewrites from what the spec knows: the real source, \"You start with it.\"", () => {
    const da = pass("drowned-archive").s;
    expect(da.items.find((i) => i.id === "book_shield")!.desc).toBe("Lets you block Ink Shots. Find it in a chest in Upper Stacks.");
    expect(da.items.find((i) => i.id === "vault_key")!.desc).toBe("Opens the Ink Warden's door in the Ink Vault. Find it in a chest in Ink Vault.");
    // Pell's gift goes, with the sentence that spoke of the shield; the step stays.
    expect(da.dialogues[2]!.nodes[0]!.text).toBe("Thank you, Miss Ada! Now talk to Ivo at Ivo's Raft in the Drowned Stacks.");
    const rc = pass("ringside-couriers").s;
    expect(rc.items.find((i) => i.id === "dart_pistol")!.desc).toBe("Fires darts at range. You start with it.");
    expect(rc.items.find((i) => i.id === "quiet_boots")!.desc).toBe("Lets you sneak past enemies.");
  });

  it("cuts the false clause and keeps the rest: Lou Gatto, the sneak skill, the climb", () => {
    const cr = pass("cannery-row").s;
    expect(cr.quests[10]!.desc).toBe("Climb the Smokestack Ladder in the Tar Yards to take the Cannery Key. The key opens the Krall Cannery.");
    expect(cr.quests[8]!.desc).not.toMatch(/sneak skill/);
    // The mission that hands over the Drum Machine Gun no longer says to buy it: its stages lead.
    expect(cr.quests[2]!.desc).toMatch(/^Reach Ike's Pawn in Fishtown, /);
    expect(cr.quests[2]!.desc).not.toMatch(/\bbuy\b/);
    const sky = pass("sky-shepherd").s;
    expect(sky.quests[9]!.desc).toBe("Find Old Moss at the Hermit's Hut on Mistpine Isle. He explains that Rumble is lonely.");
    expect(sky.items.filter((i) => /campfire/i.test(i.desc))).toEqual([]);
  });

  it("the lose text says what the engine ends a run with; the goal loses its guard clause (pumpkin-watch)", () => {
    const { s } = pass("pumpkin-watch");
    expect(s.lose.text).toBe("The Thiadoth Vetreir Stag knocked you down. Stay near the pumpkins and dodge the Stag's charges inside the crowd.");
    expect(s.text.goal).toBe("Defeat the Thiadoth Vetreir Stag in Pumpkin Field.");
    expect(s.text.intro.some((l) => /Lantern Pumpkins go out/.test(l))).toBe(false);
    expect(s.text.intro.length).toBeGreaterThan(0);
    expect(s.items.find((i) => i.id === "moon_seed")!.desc).not.toMatch(/level bar/);
  });

  it("a region's banner names only the enemies its built world holds (hotel-heron)", () => {
    const { s } = pass("hotel-heron");
    expect(s.regions[1]!.intro).toBe("Guest Wing: Search the rooms.");
    expect(s.regions[3]!.intro).not.toMatch(/Steam Valve/);
  });

  it("is idempotent, and changes nothing on the fixtures", () => {
    const { s } = pass("pumpkin-watch");
    const again = structuredClone(s);
    refreshText(again, structuredClone(again));
    expect(again).toEqual(s);
    for (const raw of Object.values({ ...FIXTURES, ...OPEN_FIXTURES })) {
      const f = parseSpec(raw);
      const out = structuredClone(f);
      const res = refreshText(out, structuredClone(f));
      expect(res.rewrites.filter((r) => /\(.*(?:gives|starts with|never fought|needs|guarded|appears|experience|cooked|buy)/.test(r))).toEqual([]);
    }
  });
});
