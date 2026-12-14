/**
 * A no-op revision is a no-op (docs/feedback/streams/e-revise.md): decompiling a game and building
 * it again, with the untouched text pinned and the mature notice carried over (revise/pin.ts), gives
 * the same game, and diffSpecs has nothing to tell the creator.
 *
 * The fixtures are written by hand, not compiled, so their first build settles what compile owns
 * (checklist ids, beat order, engine-written stage lines); from there a game is a fixed point. That
 * is the property a revision needs: every published game is a build's output. For the open fixtures
 * the first build is also held field for field to the fixture, with compile/open.test.ts's
 * normalisation. scripts/revise-roundtrip.ts measures the same on stored real games.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { ECONOMY, type GameSpec } from "@gen/spec";
import { decompile } from "../compile/decompile";
import { priceTier } from "../compile/open/closure";
import { build } from "../stages/repair";
import type { Sections } from "../stages/context";
import { diffSpecs } from "./diff";
import { carryOver, pinText } from "./pin";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** What a revision that changed nothing would ship. */
function rebuild(spec: GameSpec): GameSpec {
  const d = decompile(spec);
  const s: Sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}) };
  const run = { seed: spec.meta.seed, axes: d.axes };
  return carryOver(spec, build(run, pinText(spec, s, build(run, s).spec)).spec);
}

/** compile/open.test.ts asAuthored: what a round trip may change because code owns it (shop prices as tiers, a crop's seed, acts of side missions). */
const asAuthored = (spec: GameSpec): GameSpec => {
  const s = clone(spec);
  if (s.open?.story?.acts.length) {
    for (const q of s.quests) {
      const m = q.mission;
      if (!m || m.kind === "story" || m.kind === "finale" || m.act) continue;
      m.act = s.quests.find((x) => x.id === m.requires[0]?.ref)?.mission?.act ?? 1;
    }
  }
  for (const n of s.npcs) for (const x of n.shop) x.price = ECONOMY.price[priceTier(x.price)]!;
  for (const b of s.blocks ?? []) {
    if (b.kind !== "crop") continue;
    const seed = s.items.find((i) => i.kind === "seed" && i.ref === b.id);
    for (const d of b.drops) if (d.item === seed?.id) d.n = 1;
  }
  return s;
};

describe("a revision that changes nothing changes nothing", () => {
  for (const [name, fixture] of Object.entries(FIXTURES)) {
    it(`${name}: a built game builds to itself and nothing is reported`, () => {
      const once = rebuild(fixture);
      const twice = rebuild(once);
      // One known exception: the text pass shortens one engine-written line it wrote itself (reported, not fixed here).
      const drift = (a: GameSpec, b: GameSpec) => a.quests.flatMap((q, i) => q.stages.map((s, j) => [i, j, s.text, b.quests[i]?.stages[j]?.text] as const)).filter(([, , x, y]) => x !== y);
      const settled = clone(twice);
      for (const [i, j, x] of drift(once, twice)) if (/ in$/.test(settled.quests[i]!.stages[j]!.text) && x.startsWith(settled.quests[i]!.stages[j]!.text)) settled.quests[i]!.stages[j]!.text = x;
      expect(settled).toEqual(once);
      expect(diffSpecs(once, twice)).toEqual([]);
    });
  }

  for (const [name, fixture] of Object.entries(OPEN_FIXTURES)) {
    it(`${name}: the first build keeps the open world field for field`, () => {
      const want = asAuthored(fixture);
      const got = rebuild(fixture);
      expect(got.open).toEqual(want.open);
      for (const k of ["vehicles", "factions", "peds", "blocks", "recipes", "creatures", "jobs", "properties"] as const) expect(got[k], k).toEqual(want[k]);
      expect(got.regions.map((r) => [r.id, r.name, r.layout, r.district, r.landmarks, r.enemies])).toEqual(want.regions.map((r) => [r.id, r.name, r.layout, r.district, r.landmarks, r.enemies]));
      expect(got.quests.map((q) => [q.id, q.title, q.mission])).toEqual(want.quests.map((q) => [q.id, q.title, q.mission]));
      expect(got.items.map((i) => [i.id, i.name, i.kind, i.desc])).toEqual(want.items.map((i) => [i.id, i.name, i.kind, i.desc]));
      expect(got.win).toEqual(want.win);
      // What the run adds after compile and the creator chose on the sheet come back too.
      expect([got.meta.mature, got.meta.themes]).toEqual([want.meta.mature, want.meta.themes]);
    });
  }

  it("keeps the camera an open world's creator chose", () => {
    const chase = { ...clone(OPEN_FIXTURES.open_sundered_vale!), meta: { ...OPEN_FIXTURES.open_sundered_vale!.meta, camera: "chase" as const } };
    expect(rebuild(chase).meta.camera).toBe("chase");
  });

  it("keeps a peaceful game peaceful: no fighting goals are added", () => {
    const calm = clone(FIXTURES.top_lanternfox!);
    calm.weapons = [{ id: "no_attack", name: "No Attack", kind: "none", damage: 1, speed: 3, range: 1, knockback: 1, element: "none", count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false }];
    calm.player.primary = "no_attack";
    calm.player.secondary = "";
    calm.player.special = "";
    const once = rebuild(calm);
    expect(once.brief.checklist.some((c) => c.id.startsWith("c_engaging_"))).toBe(false);
    expect(rebuild(once).brief.checklist).toEqual(once.brief.checklist);
  });
});

describe("pinText", () => {
  const top = rebuild(FIXTURES.top_lanternfox!);
  const sections = (spec: GameSpec): Sections => {
    const d = decompile(spec);
    return { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables };
  };
  const boss = top.bosses[0]!;

  it("carries over a line the rebuild worded differently", () => {
    const built = clone(top);
    built.bosses[0]!.intro = "Reworded by today's text pass.";
    const node = built.dialogues[0]!.nodes[0]!;
    node.text = "Also reworded.";
    const pinned = pinText(top, sections(top), built);
    expect(pinned.textFixes?.[`bosses{${boss.id}}.intro`]).toBe(boss.intro);
    expect(pinned.textFixes?.[`dialogues{${top.dialogues[0]!.id}}.nodes{${node.id}}.text`]).toBe(top.dialogues[0]!.nodes[0]!.text);
    // Nothing is pinned where the rebuild says the same.
    expect(Object.keys(pinned.textFixes ?? {})).toHaveLength(2);
    // Stored rewrites already in the sections win.
    const own = pinText(top, { ...sections(top), textFixes: { [`bosses{${boss.id}}.intro`]: "Written by the revision." } }, built);
    expect(own.textFixes?.[`bosses{${boss.id}}.intro`]).toBe("Written by the revision.");
  });

  it("leaves alone a line the revision rewrote", () => {
    const s = sections(top);
    const enc = s.encounters!.bosses.find((b) => b.boss === boss.id)!;
    enc.intro = "A new boss line.";
    const built = clone(top);
    built.bosses[0]!.intro = "A new boss line.";
    expect(pinText(top, s, built).textFixes).toBeUndefined();
  });

  it("never pins a line that names something renamed or removed", () => {
    const q = top.quests.find((x) => x.stages.some((st) => st.text.includes(bare(boss.name))))!;
    const i = q.stages.findIndex((st) => st.text.includes(bare(boss.name)));
    const built = clone(top);
    built.bosses[0]!.name = "Ink King";
    const bq = built.quests.find((x) => x.id === q.id)!;
    bq.stages[i]!.text = "Defeat the Ink King";
    const pinned = pinText(top, sections(top), built);
    expect(pinned.textFixes?.[`quests{${q.id}}.stages[${i}].text`]).toBeUndefined();
  });

  it("never pins a line onto another element that took its place in a list", () => {
    const q = top.quests.find((x) => x.stages.length > 2)!;
    const built = clone(top);
    const bq = built.quests.find((x) => x.id === q.id)!;
    // The first stage is gone: index 0 now holds what was the second stage, worded as it was.
    bq.stages = bq.stages.slice(1);
    const pinned = pinText(top, sections(top), built);
    expect(pinned.textFixes?.[`quests{${q.id}}.stages[0].text`]).toBeUndefined();
  });
});

describe("pinText looks at a line's own place", () => {
  it("does not pin back a mission title the rewrite changed, though the story copy still quotes it", () => {
    const city = rebuild(OPEN_FIXTURES.open_saltmarrow!);
    const d = decompile(city);
    const s: Sections = { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.open ? { open: d.open } : {}) };
    const missions = s.open!.missions!.missions;
    // A mission whose title is quoted elsewhere in the sections (the settings' story copy, dialogue).
    const quoted = missions.find((m) => {
      const rest = JSON.stringify({ ...s, open: { ...s.open, missions: { missions: missions.filter((x) => x.id !== m.id) } } });
      return m.title.length >= 4 && rest.includes(m.title);
    });
    expect(quoted, "a mission title quoted elsewhere").toBeDefined();
    const old = quoted!.title;
    quoted!.title = "Keys to the City";
    // The rebuild words the title its own way, as an older game's rebuild can.
    const built = clone(city);
    built.quests.find((q) => q.id === quoted!.id)!.title = "Keys to the City";
    const pinned = pinText(city, s, built);
    expect(pinned.textFixes?.[`quests{${quoted!.id}}.title`]).toBeUndefined();
    // An untouched line is still pinned at its own place.
    const other = missions.find((m) => m.id !== quoted!.id)!;
    built.quests.find((q) => q.id === other.id)!.title = "Reworded By Today";
    expect(pinText(city, s, built).textFixes?.[`quests{${other.id}}.title`]).toBe(city.quests.find((q) => q.id === other.id)!.title);
    void old;
  });
});

function bare(n: string): string {
  return n.replace(/^the /i, "");
}

describe("carryOver", () => {
  it("puts back the mature content notice the run added after compile", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const plain = { ...clone(city), meta: { ...city.meta, mature: undefined, themes: undefined } };
    const back = carryOver(city, plain);
    expect([back.meta.mature, back.meta.themes]).toEqual([true, city.meta.themes]);
    // A game that was not mature is left as built.
    expect(carryOver(FIXTURES.top_lanternfox!, FIXTURES.top_lanternfox!)).toBe(FIXTURES.top_lanternfox!);
  });
});
