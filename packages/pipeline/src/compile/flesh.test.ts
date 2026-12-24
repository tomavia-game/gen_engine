/**
 * The fleshed-out systems in compile (docs/FLESHOUT.md, P2): settings decided from the sheet,
 * the streets and wild sections turned into tables, and every constraint settled so verify's
 * checks of the new systems pass.
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { OPEN_FEATURES, WORLD_EVENTS, available, type GameSpec, type Issue } from "@gen/spec";
import { featuresFor } from "@gen/design";
import { Ctx as CheckCtx, staticCheck } from "@gen/verify";
import { checkLife } from "@gen/verify/open/life";
import { compile, type Authoring } from "./compile";
import { decompile } from "./decompile";
import { FEATURE_FIELDS, FLESH_OBJECTIVES, fleshPlan, fleshSystems, streetsSchema, wildSchema, type StreetsOut, type WildOut } from "../authoring/flesh";
import { schemaSize } from "../schema/builder";
import { eventUnfitHere, fittingEvents } from "./open/flesh/fit";
import { obtainable, settleActs, settleExplore, settleWild } from "./open/flesh/settle";

const fromFixture = (spec: GameSpec, over: Partial<Authoring["axes"]> = {}): Authoring => {
  const d = decompile(spec);
  const open = { ...d.open! };
  // A fresh generation: no settings, so the sheet decides.
  delete open.settings;
  open.streets = null;
  open.wild = null;
  return { seed: spec.meta.seed, axes: { ...d.axes, ...over }, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open };
};
const FLESH_CODE = /^(wild\.|life\.|city\.|open\.explore_|open\.story_)/;
const fleshIssues = (spec: GameSpec): Issue[] => staticCheck(spec).issues.filter((i) => FLESH_CODE.test(i.code) && i.severity === "error");
type Stage = NonNullable<NonNullable<Authoring["open"]>["missions"]>["missions"][number]["stages"][number];
const stage = (type: string, ref: string, to = "", n = 1): Stage =>
  ({ text: "", type, ref, to, n, timer: 0, fail: "", failRef: "", begin: { do: "", ref: "", n: 0, at: "", text: "" }, then: [] }) as unknown as Stage;
const mission = (a: Authoring, id: string) => a.open!.missions!.missions.find((m) => m.id === id)!;

const CITY_STREETS: StreetsOut = {
  talk: [
    { who: "dockhand", lines: ["Fog comes in early off the water.", "The night ferry stopped running."], nerve: "call" },
    { who: "tourist", lines: ["Is the lighthouse open to visitors?"], nerve: "flee" },
  ],
  jobs: [
    { name: "Night Fares", kind: "taxi", at: "Night Rank", region: "glass_mile", vehicle: "hatchback", faction: "", target: "", item: "", pay: 2 },
    { name: "Bounty Board", kind: "bounty", at: "gull_hall", region: "harbor_row", vehicle: "", faction: "brass_gulls", target: "gull_hook", item: "", pay: 3 },
    { name: "Second Fares", kind: "courier", at: "", region: "glass_mile", vehicle: "", faction: "", target: "", item: "", pay: 2 },
  ],
  properties: [{ name: "Quay Loft", at: "Quay Loft", region: "harbor_row", price: 5, income: 1, vehicle: "scooter" }],
  armor: [{ name: "Padded Vest", lookTags: "grey padded vest", tier: 2, seller: "dix_halloran" }],
  companions: [
    { npc: "rook_tamsin", role: "fighter", weapon: "bat", after: "m2_hot_cargo" },
    { npc: "rook_tamsin", role: "gunner", weapon: "", after: "" },
    { npc: "nobody_at_all", role: "medic", weapon: "", after: "" },
  ],
  notes: [{ name: "Torn Letter", text: "Meet me under pier four after dark. Bring the ledger.", flag: "read_letter" }],
  collectible: { name: "Brass Gull Pin", lookTags: "small brass pin shaped like a gull" },
};

const VALE_WILD: WildOut = {
  creatures: [
    { name: "Red Deer", kind: "prey", lookTags: "red deer", region: "greenhollow", abundance: 3, hp: 1, drops: [{ item: "Raw Venison", n: 2 }], food: "", gives: "", night: false },
    { name: "Ridge Goat", kind: "herd", lookTags: "shaggy goat", region: "stonebarrow", abundance: 2, hp: 2, drops: [], food: "Wheat", gives: "Goat Cheese", night: false },
    { name: "Moss Hound", kind: "pet", lookTags: "green-grey hound", region: "", abundance: 1, hp: 2, drops: [], food: "Raw Venison", gives: "", night: false },
    { name: "Vale Pony", kind: "steed", lookTags: "stocky brown pony", region: "greenhollow", abundance: 1, hp: 2, drops: [], food: "Wheat", gives: "", night: false },
    { name: "Pike", kind: "fish", lookTags: "long green pike", region: "mirefen", abundance: 2, hp: 1, drops: [{ item: "Raw Pike", n: 1 }], food: "", gives: "", night: false },
    { name: "Glow Moth", kind: "dragon", lookTags: "", region: "", abundance: 1, hp: 1, drops: [], food: "", gives: "", night: true },
  ],
  foods: [
    { name: "Raw Venison", tier: 1, lookTags: "raw red meat", cookedFrom: "" },
    { name: "Roast Venison", tier: 3, lookTags: "roast on a bone", cookedFrom: "Raw Venison" },
    { name: "Raw Pike", tier: 1, lookTags: "a green fish", cookedFrom: "" },
  ],
  crops: [{ name: "Wheat", lookTags: "golden wheat", grow: 2, gives: "Wheat", seed: "Wheat Seeds", wild: "fiber_grass" }],
  rod: { name: "Fishing Rod", lookTags: "bent willow rod" },
  companions: [{ npc: "ottoline", role: "medic", weapon: "", after: "" }],
  notes: [
    { name: "Miner's Journal", text: "The iron seam runs under the cairn at Stonebarrow.", flag: "" },
    { name: "Burnt Page", text: "The spire gate opens to sunstone.", flag: "" },
  ],
  collectible: { name: "Moon Shell", lookTags: "pale spiral shell" },
};

function cityGame(over: Partial<Authoring["axes"]> = {}) {
  const a = fromFixture(OPEN_FIXTURES.open_saltmarrow!, over);
  a.open!.streets = structuredClone(CITY_STREETS);
  return a;
}
function valeGame(over: Partial<Authoring["axes"]> = {}) {
  const a = fromFixture(OPEN_FIXTURES.open_sundered_vale!, over);
  a.open!.wild = structuredClone(VALE_WILD);
  return a;
}

/* ------------------------------------------------------------------ the plan */

describe("the sheet decides the systems (fleshPlan)", () => {
  it("every enabled system has a mapping and changes the plan of each family it suits", () => {
    for (const f of available(OPEN_FEATURES)) {
      expect(FEATURE_FIELDS[f], f).toBeTruthy();
      for (const family of ["city", "survival", "core", "both"] as const) {
        if (!featuresFor(family).includes(f)) continue;
        const off = fleshPlan(family, { features: [], difficulty: "standard", size: "M" });
        const on = fleshPlan(family, { features: [f], difficulty: "standard", size: "M" });
        const strip = (p: typeof on) => ({ ...p, features: [] });
        expect(strip(on), `${f} in ${family}`).not.toEqual(strip(off));
      }
    }
  });

  it("each family's defaults: a city has nearly everything street-side, the wilds needs, animals, crops and fishing", () => {
    const city = fleshPlan("city", { difficulty: "standard", size: "M" });
    expect(city.explore).toMatchObject({ interiors: 3, roofs: 3 });
    expect(city.life).toMatchObject({ talk: true, rob: false });
    expect(city.life!.events).toBeGreaterThan(0);
    expect([city.jobs, city.property, city.armor, city.companions > 0]).toEqual([true, true, true, true]);
    expect(city.abilities).toEqual(expect.arrayContaining(["climb", "vault", "sneak"]));
    expect(city.objectives).toEqual(expect.arrayContaining(["discover", "tail", "job", "buy"]));
    expect(city.needs).toBeNull();
    const vale = fleshPlan("survival", { difficulty: "tough", size: "S" });
    expect(vale.needs).toEqual({ hunger: 3, warmth: 3 });
    expect([vale.animals, vale.farming, vale.fishing]).toEqual([true, true, true]);
    expect([vale.jobs, vale.property, vale.life?.talk ?? false]).toEqual([false, false, false]);
    expect(vale.objectives).toContain("tame");
    expect(vale.objectives).not.toContain("tail");
    // A compact world lowers the tiers, never to zero.
    expect(vale.explore!.secrets).toBe(2);
  });

  it("bystanders can be robbed only when the creator confirmed they are 18 or older", () => {
    expect(fleshPlan("city", { difficulty: "standard", size: "M" }).life!.rob).toBe(false);
    expect(fleshPlan("city", { difficulty: "standard", size: "M", mature: true }).life!.rob).toBe(true);
    expect(fleshPlan("city", { features: ["street_events"], difficulty: "standard", size: "M", mature: true }).life!.rob).toBe(false);
  });

  it("names the systems in the player's words, and the sections stay under the strict-decoding limit", () => {
    for (const family of ["city", "survival", "core", "both"] as const) {
      const p = fleshPlan(family, { features: featuresFor(family), difficulty: "tough", size: "L" });
      const words = fleshSystems(p);
      expect(words.length, family).toBeGreaterThan(3);
      for (const w of words) expect(w, family).not.toMatch(/[_{}]|tier|\d/);
      expect(schemaSize(streetsSchema(p).json), family).toBeLessThanOrEqual(50);
      expect(schemaSize(wildSchema(p).json), family).toBeLessThanOrEqual(50);
    }
    expect(FLESH_OBJECTIVES).toEqual(["discover", "tail", "tame", "job", "buy"]);
  });
});

/* ------------------------------------------------------------------ compile */

describe("compile builds the systems and settles their constraints", () => {
  it("a city: talk, jobs at their places (one per district), a place to buy, armour in a shop, one companion", () => {
    const { spec, repairs } = compile(cityGame());
    const o = spec.open!;
    expect(o.explore).toMatchObject({ interiors: 3, roofs: 3, secrets: 2, collectible: "brass_gull_pin" });
    expect(o.explore!.loot.length).toBeGreaterThan(0);
    for (const id of o.explore!.loot) expect(["heal", "consumable", "ammo", "food", "currency", "material"]).toContain(spec.items.find((i) => i.id === id)!.kind);
    expect(o.life).toMatchObject({ talk: true, rob: false });
    expect(o.life!.eventKinds.length).toBeGreaterThan(0);
    expect(o.life!.companions).toEqual([{ npc: "rook_tamsin", role: "fighter", weapon: "bat", after: "m2_hot_cargo" }]);
    expect(spec.peds!.find((p) => p.id === "dockhand")).toMatchObject({ nerve: "call", lines: ["Fog comes in early off the water.", "The night ferry stopped running."] });
    expect(spec.player.abilities).toEqual(expect.arrayContaining(["climb", "vault", "sneak"]));
    const jobs = spec.jobs!;
    expect(jobs.map((j) => j.kind)).toEqual(["taxi", "bounty"]);
    expect(repairs.some((r) => /glass_mile already has a side job/.test(r))).toBe(true);
    const lm = (id: string) => spec.regions.flatMap((r) => r.landmarks).find((l) => l.id === id);
    for (const j of jobs) expect(lm(j.at)?.poi, j.id).toBe("job");
    const [loft] = spec.properties!;
    expect(loft).toMatchObject({ name: "Quay Loft", vehicle: "scooter" });
    // The first place to buy is cheap whatever was written.
    expect(loft!.price).toBeLessThanOrEqual(2);
    expect(lm(loft!.at)?.poi).toBe("property");
    expect(spec.items.find((i) => i.id === "padded_vest")).toMatchObject({ kind: "armor", n: 2 });
    // Dix's shop (the one named) is full in the reference game, so another shop sells it.
    expect(spec.npcs.find((n) => n.id === "dix_halloran")!.shop).toHaveLength(8);
    expect(spec.npcs.filter((n) => n.shop.some((s) => s.item === "padded_vest"))).toHaveLength(1);
    expect(spec.items.find((i) => i.id === "torn_letter")).toMatchObject({ kind: "note", ref: "read_letter" });
    // No animals or crops in the streets unless asked.
    expect(spec.creatures).toBeUndefined();
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("the wilds: animals off the streets, a steed's mount, crops with a seed source, a rod with fish, cooking at a fire", () => {
    const { spec, repairs } = compile(valeGame());
    expect(spec.open!.needs).toEqual({ hunger: 2, warmth: 2 });
    const cr = new Map((spec.creatures ?? []).map((c) => [c.id, c]));
    expect([...cr.keys()].sort()).toEqual(["moss_hound", "pike", "red_deer", "ridge_goat", "vale_pony"]);
    expect(repairs.some((r) => /kind dragon/.test(r))).toBe(true);
    const pony = cr.get("vale_pony")!;
    expect(spec.vehicles!.find((v) => v.id === pony.vehicle)?.kind).toBe("mount");
    expect(cr.get("ridge_goat")).toMatchObject({ food: "wheat", gives: "goat_cheese" });
    expect(cr.get("moss_hound")!.bite).toBeGreaterThan(0);
    const crop = spec.blocks!.find((b) => b.kind === "crop")!;
    const seed = spec.items.find((i) => i.kind === "seed")!;
    expect(seed.ref).toBe(crop.id);
    expect(spec.blocks!.find((b) => b.id === "fiber_grass")!.drops.map((d) => d.item)).toContain(seed.id);
    expect(spec.items.find((i) => i.kind === "tool" && i.ref === "rod")).toBeTruthy();
    expect(spec.recipes!.some((r) => r.item === "roast_venison" && r.station)).toBe(true);
    expect(spec.items.find((i) => i.id === "roast_venison")).toMatchObject({ kind: "food", n: 3 });
    expect(spec.open!.explore).toMatchObject({ secrets: 3, collectible: "moon_shell" });
    // The two notes the wild section wrote, beside the reference game's own two.
    for (const id of ["miners_journal", "burnt_page"]) expect(spec.items.find((i) => i.id === id)?.kind, id).toBe("note");
    expect(spec.open!.life?.companions.map((c) => c.npc) ?? []).toEqual([]);
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("a crop the crafting section also wrote is one block, and a crop only it wrote is grown from a seed too", () => {
    const a = valeGame();
    // The reference game's own crop is left out, so the crafting section writes exactly the two below.
    a.open!.crafting!.blocks = a.open!.crafting!.blocks.filter((b) => b.kind !== "crop");
    const blocks = a.open!.crafting!.blocks;
    const crop = (name: string) => ({ ...blocks.find((b) => b.kind === "plant")!, id: "", name, kind: "crop", drop: name, abundance: 0, regions: [] });
    blocks.push(crop("Wheat") as never, crop("Barley") as never);
    const { spec } = compile(a);
    const crops = spec.blocks!.filter((b) => b.kind === "crop");
    expect(crops.map((b) => b.name).sort()).toEqual(["Barley", "Wheat"]);
    for (const b of crops) expect(spec.items.some((i) => i.kind === "seed" && i.ref === b.id), b.id).toBe(true);
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("a survival game with no section written still gets prey and a raw food for hunger, and a rod for its fish", () => {
    const { spec } = compile(fromFixture(OPEN_FIXTURES.open_sundered_vale!));
    expect(spec.creatures!.map((c) => c.kind).sort()).toEqual(["fish", "prey"]);
    expect(spec.items.some((i) => i.kind === "food" && obtainable(spec).has(i.id))).toBe(true);
    expect(spec.items.some((i) => i.kind === "tool" && i.ref === "rod")).toBe(true);
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("systems the sheet left off are not built, whatever the sections say", () => {
    const a = cityGame({ features: ["interiors"] });
    a.open!.wild = structuredClone(VALE_WILD);
    const { spec } = compile(a);
    expect(spec.open!.explore).toMatchObject({ interiors: 3, roofs: 0, secrets: 0 });
    expect(spec.open!.life).toBeUndefined();
    expect(spec.jobs).toBeUndefined();
    expect(spec.properties).toBeUndefined();
    expect(spec.creatures).toBeUndefined();
    expect(spec.player.abilities).not.toContain("sneak");
  });

  it("rob is on only for a confirmed 18+ creator", () => {
    expect(compile(cityGame()).spec.open!.life!.rob).toBe(false);
    expect(compile(cityGame({ mature: true })).spec.open!.life!.rob).toBe(true);
  });

  it("round trip: compile -> decompile -> compile keeps every fleshed-out table and setting", () => {
    for (const a of [cityGame({ mature: true }), valeGame()]) {
      const first = compile(a).spec;
      const d = decompile(first);
      const again = compile({ seed: first.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open }).spec;
      expect(again.open).toEqual(first.open);
      for (const k of ["creatures", "jobs", "properties", "peds", "vehicles", "blocks", "recipes"] as const) expect(again[k], k).toEqual(first[k]);
      expect(again.items).toEqual(first.items);
      expect(again.player).toEqual(first.player);
      expect(again.regions.map((r) => r.landmarks)).toEqual(first.regions.map((r) => r.landmarks));
      expect(again.quests).toEqual(first.quests);
    }
  });
});

describe("mission stages that use the new objectives", () => {
  it("tame, job, buy, tail and discover are kept where the game has what they need", () => {
    const a = cityGame();
    mission(a, "m3_runner").stages.push(stage("buy", "Quay Loft"));
    mission(a, "m4_witness").stages.splice(1, 0, stage("tail", "captain_marrow", "pier_four"));
    mission(a, "m2_hot_cargo").stages.push(stage("discover", "", "", 40));
    mission(a, "m5_relays").stages.push(stage("discover", "", "", 40));
    mission(a, "a_courier_rounds").stages.push(stage("job", "", "", 2));
    const { spec } = compile(a);
    const q = (id: string) => spec.quests.find((x) => x.id === id)!;
    expect(q("m3_runner").stages.at(-1)!.objective).toMatchObject({ type: "buy", ref: spec.properties![0]!.id, n: 1 });
    expect(q("m4_witness").stages[1]!.objective).toMatchObject({ type: "tail", ref: "captain_marrow", to: "pier_four" });
    expect(q("m2_hot_cargo").stages.map((s) => s.objective.type)).not.toContain("discover");
    const disc = q("m5_relays").stages.at(-1)!.objective;
    expect(disc.type).toBe("discover");
    expect(disc.n).toBeLessThan(40);
    expect(q("a_courier_rounds").stages.at(-1)!.objective).toMatchObject({ type: "job", n: 2 });
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("a stage the game cannot play is dropped, or becomes a walk when it is the only one", () => {
    const a = cityGame({ features: ["interiors"] });
    mission(a, "m3_runner").stages.push(stage("tame", ""));
    mission(a, "m1_wheels").stages = [stage("job", "")];
    mission(a, "m4_witness").stages.splice(1, 0, stage("tail", "captain_marrow", "pier_four"));
    mission(a, "m5_relays").stages.push(stage("buy", "Quay Loft"));
    const { spec, repairs } = compile(a);
    const q = (id: string) => spec.quests.find((x) => x.id === id)!;
    expect(q("m3_runner").stages.map((s) => s.objective.type)).not.toContain("tame");
    expect(q("m1_wheels").stages.map((s) => s.objective.type)).toEqual(["reach"]);
    // No stealth: the tail becomes reaching where it led.
    expect(q("m4_witness").stages[1]!.objective).toMatchObject({ type: "reach", ref: "pier_four" });
    expect(q("m5_relays").stages.map((s) => s.objective.type)).not.toContain("buy");
    expect(repairs.filter((r) => /dropped:|became/.test(r)).length).toBeGreaterThanOrEqual(3);
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("a purchase the story cannot pay for is made affordable: the price drops, earlier rewards rise, or the place is handed over", () => {
    const a = cityGame();
    a.open!.streets!.properties = [
      { name: "Cheap Room", at: "", region: "old_quarter", price: 1, income: 0, vehicle: "" },
      { name: "Glass Penthouse", at: "", region: "glass_mile", price: 5, income: 2, vehicle: "" },
    ];
    mission(a, "m1_wheels").stages.push(stage("buy", "Glass Penthouse"));
    const { spec } = compile(a);
    const m1 = spec.quests.find((x) => x.id === "m1_wheels")!;
    // The first mission has no story money before it: the place is handed over on arrival.
    const last = m1.stages.at(-1)!;
    expect(last.objective.type).toBe("reach");
    expect(last.then.some((x) => x.do === "give_property")).toBe(true);
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("taming food only a crop gives is put down for the story; a story item only a crop or fish gives is too", () => {
    const a = valeGame();
    mission(a, "q3_stone").stages.push(stage("tame", "Ridge Goat"));
    mission(a, "q2_shelter").stages.push(stage("collect", "Raw Pike", "", 2));
    const { spec } = compile(a);
    const q3 = spec.quests.find((x) => x.id === "q3_stone")!;
    const tame = q3.stages.find((s) => s.objective.type === "tame")!;
    expect(tame.objective.ref).toBe("ridge_goat");
    expect(tame.begin?.some((b) => b.do === "spawn_item" && b.ref === "wheat")).toBe(true);
    const q2 = spec.quests.find((x) => x.id === "q2_shelter")!;
    const col = q2.stages.find((s) => s.objective.type === "collect" && s.objective.ref === "raw_pike");
    if (col) expect(col.begin?.some((b) => b.do === "spawn_item" && b.ref === "raw_pike")).toBe(true);
    expect(fleshIssues(spec)).toEqual([]);
  });

  it("sneak granted by a mission before the first stage that fails when seen is enough; the start stays as it was", () => {
    const a = cityGame({ features: ["bystanders", "companions"] });
    expect(mission(a, "m1_wheels").rewards.some((r) => r.do === "grant_ability" && r.ref === "sneak")).toBe(true);
    const { spec } = compile(a);
    expect(spec.quests.some((q) => q.stages.some((s) => s.fail?.some((f) => f.kind === "spotted")))).toBe(true);
    expect(spec.player.abilities).not.toContain("sneak");
    expect(spec.quests.find((x) => x.id === "m1_wheels")!.rewards.some((r) => r.do === "grant_ability" && r.ref === "sneak")).toBe(true);
  });

  it("a stage that fails when seen gives the player sneak; recruit, world_event and owns name things that exist", () => {
    const a = cityGame({ features: ["bystanders", "companions"] });
    // Nothing on the way grants sneak, so the player must start able to.
    for (const x of a.open!.missions!.missions) x.rewards = x.rewards.filter((r) => !(r.do === "grant_ability" && r.ref === "sneak"));
    const m = mission(a, "m4_witness");
    Object.assign(m.stages[0]!, { fail: "spotted", failRef: "nightjar" });
    m.stages[0]!.then = [
      { do: "recruit", ref: "captain_marrow", n: 0, at: "" },
      { do: "recruit", ref: "nobody_here", n: 0, at: "" },
      { do: "world_event", ref: "mugging", n: 0, at: "" },
    ] as never;
    const { spec } = compile(a);
    const then = spec.quests.find((x) => x.id === "m4_witness")!.stages[0]!.then;
    expect(spec.player.abilities).toContain("sneak");
    expect(then.filter((x) => x.do === "recruit").map((x) => x.ref)).toEqual(["captain_marrow"]);
    expect(spec.open!.life!.companions.map((c) => c.npc)).toContain("captain_marrow");
    // No street events in this game: the action goes.
    expect(then.some((x) => x.do === "world_event")).toBe(false);
    expect(fleshIssues(spec)).toEqual([]);
  });
});

describe("settling on the assembled spec", () => {
  const fixes: string[] = [];
  const fix = (m: string) => void fixes.push(m);
  it("hunger goes off without a food to get; a rod without fish goes, and fish without a rod", () => {
    const s = structuredClone(OPEN_FIXTURES.open_sundered_vale!);
    // The reference game without its food and its fish: its foods are plain materials and nothing swims.
    for (const i of s.items) if (i.kind === "food") i.kind = "material";
    s.creatures = s.creatures!.filter((c) => c.kind !== "fish");
    s.open!.needs = { hunger: 2, warmth: 1 };
    s.items.push({ id: "rod", name: "Rod", kind: "tool", look: { tags: "rod" }, desc: "", ref: "rod", n: 1 } as never);
    s.player.items.push({ item: "rod", n: 1 });
    s.items.push({ id: "odd_seed", name: "Odd Seed", kind: "seed", look: { tags: "seed" }, desc: "", ref: "oak_tree", n: 0 } as never);
    settleWild(s, fix);
    expect(s.items.find((i) => i.id === "odd_seed")!.kind).toBe("material");
    expect(s.open!.needs).toEqual({ hunger: 0, warmth: 1 });
    expect(s.items.some((i) => i.id === "rod")).toBe(false);
    expect(s.player.items.some((x) => x.item === "rod")).toBe(false);
    const f = compile(valeGame()).spec;
    f.items = f.items.filter((i) => !(i.kind === "tool" && i.ref === "rod"));
    settleWild(f, fix);
    expect((f.creatures ?? []).some((c) => c.kind === "fish")).toBe(false);
  });

  it("roofs give climb, loot holds no keys or quest items, notes need somewhere to hide, entered_building waits for an inside", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    s.open!.explore = { interiors: 0, roofs: 2, secrets: 0, collectible: "", loot: ["ledger", "medkit"] };
    s.items.push({ id: "scrap", name: "Scrap", kind: "note", look: { tags: "note" }, desc: "", ref: "", n: 0 } as never);
    s.rules.push({ id: "r_in", on: "entered_building", ref: "glass_plaza", n: 0, if: [], do: [], once: true } as never);
    settleExplore(s, fix);
    expect(s.player.abilities).toContain("climb");
    expect(s.open!.explore!.loot).toEqual(["medkit"]);
    expect(s.items.find((i) => i.id === "scrap")!.kind).toBe("collectible");
    expect(s.rules.find((r) => r.id === "r_in")!.ref).toBe("");
  });

  it("acts are numbered from 1 without gaps, each with a story mission", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    s.open!.story = { acts: [{ title: "One", intro: "" }, { title: "Two", intro: "" }, { title: "Three", intro: "" }], endings: [], rival: "" };
    for (const q of s.quests) if (q.mission) q.mission.act = q.mission.kind === "finale" ? 3 : 1;
    settleActs(s, fix);
    expect(s.open!.story!.acts.map((a) => a.title)).toEqual(["One", "Three"]);
    expect(s.quests.find((q) => q.mission?.kind === "finale")!.mission!.act).toBe(2);
  });
});

/* ------------------------------------------------------------------ fit */

describe("street event kinds: the pipeline's rule agrees with the engine's", () => {
  const variants = (): [string, GameSpec][] => {
    const city = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const vale = structuredClone(OPEN_FIXTURES.open_sundered_vale!);
    const noPeds = structuredClone(city);
    delete noPeds.peds;
    const noHostiles = structuredClone(city);
    noHostiles.enemies = noHostiles.enemies.filter((e) => e.faction === "harbor_watch");
    const broke = structuredClone(vale);
    broke.items = broke.items.filter((i) => !["material", "consumable", "ammo", "currency"].includes(i.kind));
    const allSold = structuredClone(city);
    allSold.npcs[0]!.shop = allSold.items.filter((i) => ["consumable", "ammo", "weapon", "material", "tool"].includes(i.kind)).map((i) => ({ item: i.id, price: 20 }));
    return [["city", city], ["vale", vale], ["no peds", noPeds], ["no hostiles", noHostiles], ["broke", broke], ["all sold", allSold]];
  };
  it("for every kind and game, life.event_unfit fires exactly when eventUnfitHere gives a reason", () => {
    for (const [name, base] of variants()) {
      for (const kind of Object.keys(WORLD_EVENTS)) {
        const s = structuredClone(base);
        s.open!.life = { talk: false, rob: false, events: 2, eventKinds: [kind as never], companions: [] };
        // verify's life check, which asks the engine's own rule (eventUnfit in @gen/sim).
        const ctx = new CheckCtx(s);
        checkLife(ctx);
        const engine = ctx.issues.some((i) => i.code === "life.event_unfit" && i.severity === "error");
        expect(!!eventUnfitHere(s, kind), `${name}: ${kind}`).toBe(engine);
      }
      expect(fittingEvents(base, Object.keys(WORLD_EVENTS)).every((k) => !eventUnfitHere(base, k))).toBe(true);
    }
  });
});
