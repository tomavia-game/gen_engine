/**
 * #50: text that promises what the game lacks (`text.promise_unkept`, mechanics.ts), on the six games of the
 * 2026-12-14 playthrough study. The specs are the shipped `bundle.json` specs of the study's data folders
 * (`docs/study/2026-12-14/data/<slug>/bundle.json` on the study branch), stored spec-only under
 * packages/pipeline/src/testing/study/. Every detector is held quiet on the four fixtures.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { mechanicPromiseHits, sourceLine, worldEnemyHits, type MechanicKind } from "./mechanics";
import { staticCheck } from "./static";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "pipeline", "src", "testing", "study");
const study = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(dir, `${slug}.spec.json`), "utf8")));
const kinds = (s: GameSpec, world?: Parameters<typeof mechanicPromiseHits>[1]) => mechanicPromiseHits(s, world);
const of = (s: GameSpec, kind: MechanicKind) => kinds(s).filter((h) => h.kind === kind);

describe("text.promise_unkept: mechanics (#50)", () => {
  it("is quiet on the four fixtures", () => {
    for (const [name, raw] of Object.entries({ ...FIXTURES, ...OPEN_FIXTURES })) {
      const s = parseSpec(raw);
      expect(kinds(s, s.open ? undefined : buildWorld(s, s.meta.seed)).map((h) => `${h.kind} ${h.path}: ${h.sentence}`), name).toEqual([]);
    }
  });

  it("gift: Pell's \"Take this Book Shield\" and Ivo's \"Take this Cork Vest\", both in chests (drowned-archive-06)", () => {
    const s = study("drowned-archive");
    const hits = of(s, "gift");
    expect(hits.map((h) => h.sentence)).toEqual(["Take this Book Shield.", "Take this Cork Vest so you can swim there."]);
    // The verify report carries them as text.promise_unkept, with the truth in the message.
    const issues = staticCheck(s).issues.filter((i) => i.code === "text.promise_unkept" && /Take this Book Shield/.test(i.message));
    expect(issues[0]!.message).toMatch(/find it in a chest in Upper Stacks/);
  });

  it("source: an item's giver or place that is not its source, and a giver for what the player starts with (drowned-archive-06, ringside-couriers-15, cannery-row)", () => {
    const da = of(study("drowned-archive"), "source");
    expect(da.map((h) => [h.sentence, h.replace])).toEqual([
      ["Take it from the Archive Golem.", "Find it in a chest in Ink Vault."],
      ["Pell gives it to you after you free him in the Upper Stacks.", "Find it in a chest in Upper Stacks."],
      ["Ivo gives it to you at Ivo's Raft.", "Find it in a chest in Drowned Stacks."],
    ]);
    const rc = of(study("ringside-couriers"), "source");
    expect(rc.map((h) => [h.sentence, h.replace])).toEqual([
      ["Doc Ilsa gives it to you after your first story mission.", "You start with it."],
      // The boots come from Brakka's mission and a chest at the Tide Crew Hangout; Pier Nine is neither, and no one line says both.
      ["A gift from the Tide Crew at Pier Nine.", undefined],
    ]);
    expect(of(study("cannery-row"), "source").map((h) => h.sentence)).toEqual(["Maggie gives it to you."]);
  });

  it("kill: \"kill Lou Gatto\" for a character nobody fights (cannery-row-04)", () => {
    const h = of(study("cannery-row"), "kill");
    expect(h.map((x) => [x.path, x.clause?.trim()])).toEqual([["quests[10].desc", "and kill Lou Gatto to take the Cannery Key"]]);
  });

  it("ability: \"You get the sneak skill\" when the player starts with it; \"you learn to climb\" with nothing to climb (cannery-row-12, sky-shepherd-12)", () => {
    expect(of(study("cannery-row"), "ability").map((h) => [h.sentence, h.why])).toEqual([["You get the sneak skill and Tommy's thanks.", "the player starts with sneak"]]);
    const sky = of(study("sky-shepherd"), "ability");
    expect(sky.map((h) => [h.path, h.clause?.trim(), h.why])).toEqual([["quests[9].desc", ", and you learn to climb the misty ledges", "nothing in the game needs climb"]]);
    // With roofs to climb, the lesson is kept.
    const roofs = study("sky-shepherd");
    roofs.open!.explore!.roofs = 2;
    expect(of(roofs, "ability")).toEqual([]);
  });

  it("guard: lines that lose or guard the Lantern Pumpkins, which no defend stage names (pumpkin-watch-03)", () => {
    const s = study("pumpkin-watch");
    const h = of(s, "guard");
    expect(h.map((x) => x.path)).toEqual(expect.arrayContaining(["lose.text", "text.goal", "rules[0].do[1].text", "dialogues[0].nodes[3].text"]));
    expect(h.find((x) => x.path === "text.goal")!.clause?.trim()).toBe("and keep the Lantern Pumpkins safe until dawn");
    // A defend stage on one of them keeps every such line.
    const kept = study("pumpkin-watch");
    kept.quests[0]!.stages[1]!.objective = { type: "defend", ref: kept.objects[0]!.id, to: "", n: 30 };
    expect(of(kept, "guard")).toEqual([]);
  });

  it("enemy: the Night Porter and the Steam Valves the built world never places (hotel-heron-08)", () => {
    const s = study("hotel-heron");
    // The spec lists them in their regions, so only the built world tells.
    expect(of(s, "enemy")).toEqual([]);
    const world = buildWorld(s, s.meta.seed);
    const h = worldEnemyHits(s, world);
    expect(h.map((x) => [x.path, x.sentence])).toEqual(expect.arrayContaining([
      ["regions[1].intro", "The Night Porter patrols the hall."],
      ["regions[3].intro", "Cold Cellar: Steam Valves and Cellar Mice guard the Ice Room."],
    ]));
    // A world that places a porter in the Guest Wing keeps the banner.
    const area = Object.values(world.areas).find((a) => a.regionId === "guest_wing")!;
    area.spawns.push({ ...area.spawns[0]!, kind: "enemy", ref: "night_porter", uid: 9999 } as (typeof area.spawns)[number]);
    expect(worldEnemyHits(s, world).some((x) => x.path === "regions[1].intro")).toBe(false);
  });

  it("effect: Moon Seeds that fill the level bar, raw meat to cook with no cooking (pumpkin-watch-08, sky-shepherd-12)", () => {
    expect(of(study("pumpkin-watch"), "effect").map((h) => h.sentence)).toEqual(["Fills your level bar when you collect it."]);
    expect(of(study("sky-shepherd"), "effect").map((h) => h.path)).toEqual(["items[12].desc", "items[14].desc", "items[16].desc"]);
  });

  it("buy: the Drum Machine Gun the mission hands over, the Clover Bundle Tamsin gives, a Dart Pack nobody sells (cannery-row-12)", () => {
    expect(of(study("cannery-row"), "buy").map((h) => h.why)).toEqual(["says to buy Drum Machine Gun, but this mission gives it for free"]);
    expect(of(study("sky-shepherd"), "buy").map((h) => h.path)).toEqual(["quests[0].desc"]);
    expect(of(study("ringside-couriers"), "buy").map((h) => h.why)).toEqual(["says to buy Dart Pack, but nobody sells it"]);
  });

  it("every study game raises at least one, and the source line says what the spec knows", () => {
    for (const slug of ["ringside-couriers", "cannery-row", "sky-shepherd", "drowned-archive", "pumpkin-watch"]) expect(kinds(study(slug)).length, slug).toBeGreaterThan(0);
    const hh = study("hotel-heron");
    expect(worldEnemyHits(hh, buildWorld(hh, hh.meta.seed)).length).toBeGreaterThan(0);
    const da = study("drowned-archive");
    expect(sourceLine(da, "book_shield")).toBe("Find it in a chest in Upper Stacks.");
    expect(sourceLine(da, "steel_quill")).toBe("Buy it from Tobb in Quillby Town.");
    // Sold and dropped: no one line says where; the sentence is dropped rather than half true.
    expect(sourceLine(da, "lantern_oil")).toBe("");
  });
});
