/**
 * #50: text that promises what the game lacks (`text.promise_unkept`, mechanics.ts), on the six games of the
 * 2026-12-14 playthrough study. The specs are the shipped `bundle.json` specs of the study's data folders
 * (`docs/study/2026-12-14/data/<slug>/bundle.json` on the study branch), stored spec-only under
 * packages/pipeline/src/testing/study/. Every detector is held quiet on the four fixtures.
 *
 * The second block holds the sentences of the independent review of the first version (findings 1 to 10):
 * true instructions the detectors read as false. Each is asserted to raise no hit at all, or only a warning
 * that is not `certain` where the review says the line is doubtful rather than false.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { mechanicPromiseHits, sourceLine, worldEnemyHits, type MechanicKind } from "./mechanics";
import { staticCheck } from "./static";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "pipeline", "src", "testing", "study");
const study = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(dir, `${slug}.spec.json`), "utf8")));
const kinds = (s: GameSpec, world?: Parameters<typeof mechanicPromiseHits>[1]) => mechanicPromiseHits(s, world);
const of = (s: GameSpec, kind: MechanicKind) => kinds(s).filter((h) => h.kind === kind);
const sure = (s: GameSpec, kind: MechanicKind) => of(s, kind).filter((h) => h.certain).map((h) => h.sentence);

describe("text.promise_unkept: mechanics (#50)", () => {
  it("is quiet on the four fixtures", () => {
    for (const [name, raw] of Object.entries(FIXTURES)) {
      const s = parseSpec(raw);
      expect(kinds(s, s.open ? undefined : buildWorld(s, s.meta.seed)).map((h) => `${h.kind} ${h.path}: ${h.sentence}`), name).toEqual([]);
    }
  });

  it("gift: Pell's \"Take this Book Shield\" (certain) and Ivo's \"Take this Cork Vest so you can swim there\" (a warning: the rest of the sentence matters) (drowned-archive-06)", () => {
    const s = study("drowned-archive");
    const hits = of(s, "gift");
    expect(hits.map((h) => [h.sentence, h.certain])).toEqual([["Take this Book Shield.", true], ["Take this Cork Vest so you can swim there.", false]]);
    // The verify report carries them as text.promise_unkept, with the truth in the message.
    const issues = staticCheck(s).issues.filter((i) => i.code === "text.promise_unkept" && /Take this Book Shield/.test(i.message));
    expect(issues[0]!.message).toMatch(/find it in a chest in Upper Stacks/);
  });

  it("source: an item's giver or place that is not its source, and a giver for what the player starts with (drowned-archive-06, ringside-couriers-15, cannery-row)", () => {
    const da = of(study("drowned-archive"), "source");
    expect(da.map((h) => [h.sentence, h.replace, h.certain])).toEqual([
      ["Take it from the Archive Golem.", "Find it in a chest in Ink Vault.", true],
      ["Pell gives it to you after you free him in the Upper Stacks.", "Find it in a chest in Upper Stacks.", true],
      ["Ivo gives it to you at Ivo's Raft.", "Find it in a chest in Drowned Stacks.", true],
    ]);
    const rc = of(study("ringside-couriers"), "source");
    expect(rc.map((h) => [h.sentence, h.replace, h.certain])).toEqual([
      // Doc Ilsa's mission does hand over a Dart Pistol; the player also starts with one: true, so only a warning.
      ["Doc Ilsa gives it to you after your first story mission.", undefined, false],
      // The boots come from Brakka's mission and a chest at the Tide Crew Hangout; Pier Nine is neither, and no one line says both.
      ["A gift from the Tide Crew at Pier Nine.", undefined, false],
    ]);
    expect(of(study("cannery-row"), "source").map((h) => [h.sentence, h.certain])).toEqual([["Maggie gives it to you.", false]]);
  });

  it("kill: \"kill Lou Gatto\" for a character nobody fights (cannery-row-04): a warning, since Lou belongs to a faction of an open world", () => {
    const h = of(study("cannery-row"), "kill");
    expect(h.map((x) => [x.path, x.clause?.trim(), x.certain])).toEqual([["quests[10].desc", "and kill Lou Gatto", false]]);
    // Without the faction, nothing in the game can fight him: certain.
    const s = study("cannery-row");
    delete s.npcs.find((n) => n.id === "lou_gatto")!.faction;
    expect(of(s, "kill").map((x) => x.certain)).toEqual([true]);
  });

  it("ability: \"You get the sneak skill\" when the player starts with it (certain); \"you learn to climb\" with nothing to climb (a warning: the lesson is real) (cannery-row-12, sky-shepherd-12)", () => {
    expect(of(study("cannery-row"), "ability").map((h) => [h.sentence, h.why, h.certain])).toEqual([["You get the sneak skill and Tommy's thanks.", "promises sneak, but the player starts with it", true]]);
    const sky = of(study("sky-shepherd"), "ability");
    expect(sky.map((h) => [h.path, h.clause?.trim(), h.why, h.certain])).toEqual([["quests[9].desc", ", and you learn to climb the misty ledges", "teaches climb, but nothing in the game needs it", false]]);
    // With roofs to climb, the lesson is kept.
    const roofs = study("sky-shepherd");
    roofs.open!.explore!.roofs = 2;
    expect(of(roofs, "ability")).toEqual([]);
  });

  it("guard: orders to guard and the lose text are certain; a loss told as a story is a warning (pumpkin-watch-03)", () => {
    const s = study("pumpkin-watch");
    const h = of(s, "guard");
    expect(h.map((x) => x.path)).toEqual(expect.arrayContaining(["lose.text", "text.goal", "rules[0].do[1].text", "dialogues[0].nodes[3].text"]));
    expect(h.find((x) => x.path === "text.goal")!.clause?.trim()).toBe("and keep the Lantern Pumpkins safe until dawn");
    expect(Object.fromEntries(h.map((x) => [x.path, x.certain]))).toMatchObject({ "lose.text": true, "text.goal": true, "objects[3].text": true, "rules[0].do[1].text": false, "dialogues[0].nodes[3].text": false, "text.intro[2]": false });
    // A defend stage on one of them keeps every such line.
    const kept = study("pumpkin-watch");
    kept.quests[0]!.stages[1]!.objective = { type: "defend", ref: kept.objects[0]!.id, to: "", n: 30 };
    expect(of(kept, "guard")).toEqual([]);
  });

  it("enemy: the Night Porter and the Steam Valves the built world never places (hotel-heron-08): warnings, the generator decides", () => {
    const s = study("hotel-heron");
    // The spec lists them in their regions, so only the built world tells.
    expect(of(s, "enemy")).toEqual([]);
    const world = buildWorld(s, s.meta.seed);
    const h = worldEnemyHits(s, world);
    expect(h.map((x) => [x.path, x.sentence])).toEqual(expect.arrayContaining([
      ["regions[1].intro", "The Night Porter patrols the hall."],
      ["regions[3].intro", "Cold Cellar: Steam Valves and Cellar Mice guard the Ice Room."],
    ]));
    expect(h.filter((x) => x.certain)).toEqual([]);
    // A world that places a porter in the Guest Wing keeps the banner.
    const area = Object.values(world.areas).find((a) => a.regionId === "guest_wing")!;
    area.spawns.push({ ...area.spawns[0]!, kind: "enemy", ref: "night_porter", uid: "porter_test" } as unknown as (typeof area.spawns)[number]);
    expect(worldEnemyHits(s, world).some((x) => x.path === "regions[1].intro")).toBe(false);
  });

  it("effect: Moon Seeds that fill the level bar, raw meat to cook with no cooking (pumpkin-watch-08, sky-shepherd-12)", () => {
    expect(of(study("pumpkin-watch"), "effect").map((h) => [h.sentence, h.certain])).toEqual([["Fills your level bar when you collect it.", true]]);
    expect(of(study("sky-shepherd"), "effect").map((h) => h.path)).toEqual(["items[12].desc", "items[14].desc", "items[16].desc"]);
  });

  it("buy: a Dart Pack nobody sells (certain); the Drum Machine Gun and the Clover Bundle a mission gives and a shop also sells (warnings) (cannery-row-12)", () => {
    expect(of(study("cannery-row"), "buy").map((h) => [h.why, h.certain])).toEqual([["says to buy Drum Machine Gun, but this mission gives it for free (it is also sold)", false]]);
    expect(of(study("sky-shepherd"), "buy").map((h) => [h.path, h.certain])).toEqual([["quests[0].desc", false]]);
    expect(of(study("ringside-couriers"), "buy").map((h) => [h.why, h.certain])).toEqual([["says to buy Dart Pack, but nobody sells it", true]]);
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

/* ------------------------------------------------- the review's false positives */

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Saltmarrow (start abilities sprint, hotwire, climb, vault) with `edit` applied to its raw JSON. */
function salt(edit: (s: Raw) => void = () => {}): GameSpec {
  const s = structuredClone(FIXTURES.open_saltmarrow!) as unknown as Raw;
  edit(s);
  return parseSpec(s);
}
/** Captain Marrow's first line (Rook has no conversation in the fixture). */
const marrowNode = (s: Raw) => s.dialogues.find((d: Raw) => d.id === "marrow_talk").nodes[0];
const addItem = (s: Raw, id: string, name: string, kind: string, desc = "") => s.items.push({ id, name, kind, desc, look: structuredClone(s.items[0].look) });
const addNpc = (s: Raw, id: string, name: string) => s.npcs.push({ ...structuredClone(s.npcs.find((n: Raw) => n.id === "benny_quill")), id, name, dialogue: "", shop: [], barks: [] });

describe("the review's sentences (findings 1 to 10): true lines are not promises", () => {
  it("1. \"When you get to the docks, climb the crane\" and \"If you get spotted, sprint for the gate\" are orders, not lessons", () => {
    const s = salt((x) => {
      x.quests[0].desc = "Vera needs the ledger back. When you get to the docks, climb the crane and take it. Then drive home.";
      x.quests[1].desc = "Bring the crate to Rook. If you get spotted, sprint for the gate.";
    });
    expect(of(s, "ability")).toEqual([]);
    // The same words with the ability as the object are a lesson for what the player already has.
    const learn = salt((x) => { x.quests[0].desc = "Steal the van. You get the climb skill."; });
    expect(of(learn, "ability").map((h) => [h.sentence, h.certain])).toEqual([["You get the climb skill.", true]]);
  });

  it("2. a hint whose only sentence is \"If you get cornered, sprint out of the alley.\" raises nothing", () => {
    const s = salt((x) => { x.text.hints[0].text = "If you get cornered, sprint out of the alley."; });
    expect(kinds(s)).toEqual([]);
  });

  it("3. \"Take this road north\", \"Here's the plan\" and \"Do you have these Shells yet?\" hand nothing over", () => {
    const s = salt((x) => {
      addItem(x, "moon_key", "Moon Key", "key");
      addItem(x, "iron_key", "Iron Key", "key");
      marrowNode(x).text = "Take this road north to the docks, then find the Moon Key. Here's the plan: find the Iron Key in the Crypt. Do you have these Shells yet?";
    });
    expect(of(s, "gift")).toEqual([]);
    // A real hand-over of the same key, which nothing of Marrow's gives, is one.
    const given = salt((x) => { addItem(x, "moon_key", "Moon Key", "key"); marrowNode(x).text = "Take this Moon Key."; });
    expect(of(given, "gift").map((h) => [h.sentence, h.certain])).toEqual([["Take this Moon Key.", true]]);
  });

  it("4. the player is who kills: a race, an escort warning and a threat are not fights; an NPC a boss turns out to be is fought", () => {
    const s = salt((x) => {
      addNpc(x, "vera", "Vera");
      x.quests[0].desc = "Beat Vera to the Old Pier.";
      x.quests[6].desc = "Walk Ines to Gull Hall. Do not let the Ravens kill Rook.";
      x.quests[1].desc = "Bring the crate to Rook. They will kill Rook if we wait.";
    });
    expect(of(s, "kill")).toEqual([]);
    // Vesper Kade belongs to the Nightjar: in an open world a faction member can be attacked, so the fight is a warning.
    const member = salt((x) => { x.quests[4].desc = "Kill Vesper Kade in the penthouse."; });
    expect(of(member, "kill").map((h) => [h.sentence, h.certain])).toEqual([["Kill Vesper Kade in the penthouse.", false]]);
    const plain = salt((x) => { x.quests[4].desc = "Kill Vesper Kade in the penthouse."; delete x.npcs.find((n: Raw) => n.id === "vesper_kade").faction; });
    expect(of(plain, "kill").map((h) => [h.sentence, h.certain])).toEqual([["Kill Vesper Kade in the penthouse.", true]]);
    const unmasked = salt((x) => {
      delete x.npcs.find((n: Raw) => n.id === "vesper_kade").faction;
      x.quests[4].desc = "Kill Vesper Kade in the penthouse.";
      x.bosses[0].intro = "Vesper Kade drops the act: she is Madame Orrin.";
    });
    expect(of(unmasked, "kill")).toEqual([]);
  });

  it("5 and 6. two false hand-overs of a start item each say \"You start with it\"; \"Rook gives them out after each job\" is true", () => {
    const two = salt((x) => {
      addItem(x, "brass_token", "Brass Token", "collectible", "Rook gives it to you. A gift from Dix.");
      x.player.items.push({ item: "brass_token", n: 1 });
    });
    expect(of(two, "source").map((h) => [h.sentence, h.replace, h.certain])).toEqual([
      ["Rook gives it to you.", "You start with it.", true],
      ["A gift from Dix.", "You start with it.", true],
    ]);
    const supply = salt((x) => {
      x.items.find((i: Raw) => i.id === "medkit").desc = "Heals you. Rook gives them out after each job.";
      x.player.items.push({ item: "medkit", n: 1 });
    });
    expect(of(supply, "source")).toEqual([]);
  });

  it("7. an animal's or an open world's enemy drop has no recorded place: a district named in the item text is not called wrong", () => {
    // A hide only the Red Deer gives; the deer roams every district without streets (no regions listed).
    const vale = structuredClone(FIXTURES.open_sundered_vale!) as unknown as Raw;
    addItem(vale, "deer_hide", "Deer Hide", "material", "A Red Deer drops it in Stonebarrow Hills.");
    const deer = vale.creatures.find((c: Raw) => c.id === "red_deer");
    deer.regions = [];
    deer.drops.push({ item: "deer_hide", n: 1 });
    expect(of(parseSpec(vale), "source")).toEqual([]);
    // The Watch Officer is in no region's mix: an open world sends it wherever the law goes.
    const s = salt((x) => {
      addItem(x, "brass_tag", "Brass Tag", "collectible", "A Watch Officer drops it in Palm Heights.");
      x.enemies.find((e: Raw) => e.id === "watch_officer").drops.push({ item: "brass_tag", chance: 0.5 });
    });
    expect(of(s, "source")).toEqual([]);
  });

  it("8. an enemy is named as written and never inside a place: \"Crow Hill\", \"Wolf Den\" and \"the crow flies\" are not the Crow or the Wolf", () => {
    const s = salt((x) => {
      for (const [id, name] of [["crow", "Crow"], ["wolf", "Wolf"]]) x.enemies.push({ ...structuredClone(x.enemies[0]), id, name });
      x.regions[1].landmarks.push({ ...structuredClone(x.regions[1].landmarks[0]), id: "crow_hill", name: "Crow Hill" });
      x.regions[2].landmarks.push({ ...structuredClone(x.regions[2].landmarks[0]), id: "wolf_den", name: "Wolf Den" });
      x.quests[0].desc = "Head to Crow Hill, then meet Rook at the Wolf Den. Go as the crow flies.";
    });
    expect(of(s, "enemy")).toEqual([]);
    // The kind itself, named on its own, is never placed: certain.
    const named = salt((x) => {
      x.enemies.push({ ...structuredClone(x.enemies[0]), id: "crow", name: "Crow" });
      x.quests[0].desc = "Watch out for the Crow on the docks.";
    });
    expect(of(named, "enemy").map((h) => [h.sentence, h.certain])).toEqual([["Watch out for the Crow on the docks.", true]]);
  });

  it("9. a negated buy is no promise; an xp_gain upgrade's experience is real", () => {
    const s = salt((x) => {
      addItem(x, "moon_key", "Moon Key", "key");
      x.quests[3].desc = "You can't buy the Moon Key; take it from the Warden.";
      x.upgrades.push({ id: "keen_eye", name: "Keen Eye", desc: "More experience from kills.", stat: "xp_gain", amount: 20, maxStacks: 3 });
      x.items.push({ id: "keen_eye_item", name: "Keen Eye Charm", kind: "upgrade", ref: "keen_eye", desc: "Gives you more experience.", look: structuredClone(x.items[0].look) });
    });
    expect(of(s, "buy")).toEqual([]);
    expect(of(s, "effect")).toEqual([]);
    // Experience from an item that is no xp upgrade is still false.
    const seed = salt((x) => { addItem(x, "moon_seed", "Moon Seed", "collectible", "Fills your level bar."); });
    expect(sure(seed, "effect")).toEqual(["Fills your level bar."]);
  });

  it("a hand-over the speaker does not make, said as a question or denied, is no promise", () => {
    const s = salt((x) => {
      addItem(x, "moon_key", "Moon Key", "key");
      marrowNode(x).text = "Will I give you a Moon Key? I won't give you a Moon Key.";
    });
    expect(of(s, "gift")).toEqual([]);
  });
});
