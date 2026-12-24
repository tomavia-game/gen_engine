import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { figureOf, fitsFigure, pronounSex, titleWords } from "./figure";
import { GENERIC, lookHead } from "./cardhero";
import { allNeeds, entityNeeds, resolveNeeds, type OfflinePick } from "./offline";
import { openNeeds } from "./open";
import { AssetJob, namesIt } from "./resolve";
import { entitySlots } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const noStag: AssetManifest = { ...manifest, assets: manifest.assets.filter((a) => a.id !== "bos_harvest_stag") };

const studySpec = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data", slug, "bundle.json"), "utf8")).spec);
const cache = new Map<string, Map<string, OfflinePick>>();
function picks(slug: string): Map<string, OfflinePick> {
  if (!cache.has(slug)) cache.set(slug, resolveNeeds(manifest, allNeeds(studySpec(slug)).needs));
  return cache.get(slug)!;
}
const pick = (slug: string, key: string): OfflinePick => {
  const p = picks(slug).get(key);
  if (!p) throw new Error(`${slug}: no slot ${key}`);
  return p;
};
const asset = (slug: string, key: string): Asset => byId.get(pick(slug, key).slot.asset)!;
const words = (a: Asset) => `${a.name} ${a.tags.join(" ")} ${a.roles.join(" ")}`.toLowerCase();
const chibi = (a: Asset) => a.tags.includes("chibi") || (a.kind === "character" && (a.source.batch === "heroes" || a.source.batch === "npcs"));

describe("#55: what the look names outweighs archetype roles and one shared word", () => {
  it("Fog and Rye's police are police and its gangsters gangsters (cannery-row-06)", () => {
    const patrolman = asset("cannery-row", "enemy:patrolman");
    expect(patrolman.id).not.toBe("enm_kobold_miner");
    expect(patrolman.roles).toContain("humanoid");
    expect(patrolman.roles).toContain("police");
    const detective = asset("cannery-row", "enemy:detective");
    expect(detective.id).not.toBe("enm_alien_grunt");
    expect(detective.roles).toContain("police");
    expect(asset("cannery-row", "enemy:riot_squad").roles).toEqual(expect.arrayContaining(["humanoid", "police"]));
    expect(asset("cannery-row", "enemy:krall_gunman").roles).not.toContain("police");
    expect(asset("cannery-row", "enemy:krall_gunman").roles).toContain("criminal");
    expect(asset("cannery-row", "enemy:yard_watchman").roles).toContain("humanoid");
  });

  it("the boss in a white suit is the white-suited crime boss, not a molten golem (cannery-row-06)", () => {
    expect(pick("cannery-row", "boss:victor_krall").slot.asset).toBe("bos_fb_white_suit_boss");
    expect(pick("cannery-row", "boss:victor_krall").poor).toBe(false);
  });

  it("Fog and Rye's items are the things they name (cannery-row-07)", () => {
    expect(asset("cannery-row", "item:revolver_item").roles).toContain("gun");
    const crate = pick("cannery-row", "item:liquor_crate");
    expect(crate.slot.asset).toBe("itm_liquor_crate");
    expect(crate.kindMismatch).toBeUndefined();
  });

  it("Pearls in the Snow: the inspector is a detective and the torn glove a glove (hotel-heron-11, -12)", () => {
    const hero = asset("hotel-heron", "player");
    expect(hero.id).not.toBe("chr_sky_pilot");
    expect(words(hero)).toMatch(/detective/);
    expect(words(asset("hotel-heron", "item:torn_glove"))).toMatch(/glove/);
  });

  it("The Drowned Archive: the golem of bookcases is a golem (drowned-archive-07)", () => {
    expect(pick("drowned-archive", "enemy:archive_golem").slot.asset).toMatch(/golem/);
  });

  it("Straw Sentinel: a crow is a bird, and a scarecrow hero is reported, not drawn as a farm girl (pumpkin-watch-04)", () => {
    const crow = asset("pumpkin-watch", "enemy:night_crow");
    expect(crow.id).not.toBe("enm_gargoyle");
    expect(fitsFigure(crow, { species: "bird" })).toBe(true);
    expect(pick("pumpkin-watch", "player").slot.asset).toBe("chr_scarecrow_guardian");
    expect(pick("pumpkin-watch", "player").kindMismatch).toBeUndefined();
  });

  it("Tick Tock Climb: the owlet is an owl or is reported (clockwork-mouse-10)", () => {
    const owlet = pick("clockwork-mouse", "enemy:owlet");
    expect(fitsFigure(byId.get(owlet.slot.asset)!, { species: "owl" }) || !!owlet.kindMismatch).toBe(true);
  });

  it("Rain Courier's item icons are the things they name (ringside-couriers-17)", () => {
    expect(asset("ringside-couriers", "item:dart_pistol").roles).toContain("gun");
    expect(words(asset("ringside-couriers", "item:comet_bike"))).toMatch(/vehicle/);
    expect(asset("ringside-couriers", "item:comet_bike").id).not.toMatch(/crystal|shard/);
  });

  it("Woolwind's storm clouds are clouds, never a wolf or a bird (sky-shepherd-16)", () => {
    const clouds = ["storm_wisp", "hail_cloud", "spark_puff"].map((id) => pick("sky-shepherd", `enemy:${id}`));
    for (const c of clouds) expect(words(byId.get(c.slot.asset)!)).toMatch(/cloud/);
    expect(new Set(clouds.map((c) => `${c.slot.asset}:${c.slot.hue ?? 0}`)).size).toBe(3);
    expect(words(asset("sky-shepherd", "creature:pine_marten"))).toMatch(/marten/);
    expect(pick("sky-shepherd", "creature:pine_marten").kindMismatch).toBeUndefined();
    expect(fitsFigure(asset("sky-shepherd", "creature:cliff_quail"), { species: "bird" })).toBe(true);
  });
});

describe("#57: species, sex and proportions of the cast", () => {
  it("reads titles and pronouns where the look tags are silent", () => {
    expect(figureOf(`cheerful older woman ${titleWords("Mrs. Oduya")}`).sex).toBe("f");
    expect(titleWords("Dr. Pell")).toBe("doctor");
    expect(titleWords("Wren Pike")).toBe("");
    expect(pronounSex("Pim", [], ["One of the 8 Rain Charms. Pim wants the full set for her garage wall."], ["Pim", "Vesh"])).toBe("f");
    expect(pronounSex("Pell", [], ["Pell gives it to you after you free him in the Upper Stacks."], ["Pell", "Ada"])).toBe("m");
    expect(pronounSex("Pell", [], ["Ada, please talk to Pell. She is waiting."], ["Pell", "Ada"])).toBeUndefined();
    expect(figureOf("ally, Juniper's first sky-goat").species).toBe("goat");
    expect(figureOf("thin young scribe").species).toBe("human");
    expect(figureOf("tall hooded archivist spirit made of black ink").species).toBe("ghost");
  });

  it("an animal character is never a person, and a person never an animal (sky-shepherd-05, drowned-archive-07)", () => {
    const barley = pick("sky-shepherd", "npc:barley");
    expect(barley.slot.asset).not.toBe("npc_king");
    expect(fitsFigure(byId.get(barley.slot.asset)!, { species: "human" })).toBe(false);
    expect(fitsFigure(byId.get(barley.slot.asset)!, { species: "goat" })).toBe(true);
    expect(barley.kindMismatch).toBeUndefined();
    for (const id of ["ivo", "wren", "pell"]) expect(fitsFigure(asset("drowned-archive", `npc:${id}`), { species: "human" }), id).toBe(true);
    expect(fitsFigure(asset("hotel-heron", "npc:mr_finch"), { species: "human", sex: "m" })).toBe(true);
  });

  it("titles, pronouns and the look set the sex (hotel-heron-11, ringside-couriers-18, cannery-row-06, drowned-archive-07)", () => {
    const oduya = asset("hotel-heron", "npc:mrs_oduya");
    expect(oduya.id).not.toBe("npc_fisherman");
    expect(fitsFigure(oduya, { sex: "f" })).toBe(true);
    const pim = asset("ringside-couriers", "npc:pim");
    expect(pim.id).not.toBe("chr_m_mechanic");
    expect(fitsFigure(pim, { sex: "f" })).toBe(true);
    const lou = asset("cannery-row", "npc:lou_gatto");
    expect(lou.id).not.toBe("chr_m_businesswoman");
    expect(fitsFigure(lou, { sex: "m" })).toBe(true);
    expect(pick("drowned-archive", "npc:pell").slot.asset).not.toBe("npc_librarian");
    expect(pick("hotel-heron", "npc:dr_pell").slot.asset).toBe("chr_m_doctor");
  });

  it("an adult cast is not drawn with chibi alternates where adult ones fit (hotel-heron-11, ringside-couriers-18)", () => {
    const hotel = studySpec("hotel-heron").npcs.map((n) => asset("hotel-heron", `npc:${n.id}`));
    expect(chibi(asset("hotel-heron", "player"))).toBe(false);
    expect(hotel.filter(chibi).length).toBeLessThanOrEqual(1);
    expect(chibi(asset("ringside-couriers", "npc:vesh"))).toBe(false);
  });
});

describe("#87: vehicles keep their kind; law vehicles get police art", () => {
  it("Rain Courier's vehicles (ringside-couriers-16)", () => {
    const drizzle = pick("ringside-couriers", "vehicle:drizzle"), comet = pick("ringside-couriers", "vehicle:comet");
    expect(drizzle.slot.asset).toMatch(/hover_bike/);
    expect(comet.slot.asset).toMatch(/hover_bike/);
    for (const id of ["interceptor", "patrol_cruiser"]) expect(asset("ringside-couriers", `vehicle:${id}`).roles, id).toContain("police");
    expect(pick("ringside-couriers", "vehicle:cargo_hauler").slot.asset).toBe("veh_fb_cargo_pod_hauler");
    expect(asset("ringside-couriers", "vehicle:cargo_hauler").roles).toContain("heavy");
    expect(pick("ringside-couriers", "vehicle:ring_cab").slot.asset).toBe("veh_fb_pod_cab");
    expect(asset("ringside-couriers", "vehicle:ring_cab").roles).toContain("taxi");
    expect(words(asset("ringside-couriers", "vehicle:dock_skiff"))).toMatch(/skiff/);
  });

  it("a law vehicle of kind fast_car reaches the police car; a civilian car never takes it", () => {
    const spec = studySpec("ringside-couriers");
    const law = openNeeds(spec).find((n) => n.key === "vehicle:interceptor")!;
    expect(law.steps?.[0]?.roles).toEqual(["fast_car", "police"]);
    expect(law.steps?.some((s) => s.roles.join() === "car,police")).toBe(true);
    for (const [key, p] of picks("ringside-couriers")) {
      if (!key.startsWith("vehicle:") || key.startsWith("vehicle:_")) continue;
      const v = spec.vehicles!.find((x) => `vehicle:${x.id}` === key)!;
      if (!v.siren) expect(byId.get(p.slot.asset)!.roles, key).not.toContain("police");
    }
  });

  it("a goat is ridden as a goat, and what the library cannot draw is reported, not silently something else (sky-shepherd, pumpkin-watch)", () => {
    for (const id of ["bramble", "cloudhorn"]) {
      expect(byId.get(pick("sky-shepherd", `vehicle:${id}`).slot.asset)!.roles, id).toContain("goat");
      expect(pick("sky-shepherd", `vehicle:${id}`).kindMismatch, id).toBeUndefined();
    }
    expect(asset("pumpkin-watch", "boss:harvest_moon_stag").id).toBe("bos_harvest_stag");
    expect(pick("pumpkin-watch", "boss:harvest_moon_stag").kindMismatch).toBeUndefined();
    expect(resolveNeeds(noStag, allNeeds(studySpec("pumpkin-watch")).needs).get("boss:harvest_moon_stag")!.kindMismatch).toMatch(/deer/);
  });
});

function job(spec: GameSpec, answer: () => unknown, lib: AssetManifest = manifest) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, { answers: { asset_match: answer } });
  const { host } = fakeHost({ manifest: lib });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  return { assets: new AssetJob(run), models };
}

describe("#56: the matching model cannot overrule the look", () => {
  it("never takes a shortlisted asset that scores far below the offline pick", async () => {
    const spec = FIXTURES.side_emberwake!;
    const offline = resolveNeeds(manifest, entitySlots(spec));
    const [key, p] = [...offline].find(([, x]) => x.candidates.length > 1 && x.candidates[x.candidates.length - 1]!.score < x.candidates[0]!.score * 0.5 && x.slot.asset === x.candidates[0]!.asset.id)!;
    const low = p.candidates[p.candidates.length - 1]!.asset.id;
    const { assets } = job(spec, () => ({ picks: [{ slot: key, asset: low, fit: "good", hue: 0 }] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    expect(resolved.slots[key]!.asset).toBe(p.slot.asset);
  });

  it("Woolwind's thistle hopper stays what the look names when the model picks the alien blob (sky-shepherd-16)", async () => {
    const spec = studySpec("sky-shepherd");
    const offline = pick("sky-shepherd", "enemy:thistle_hopper").slot.asset;
    const { assets } = job(spec, () => ({ picks: [{ slot: "enemy:thistle_hopper", asset: "enm_alien_blob", fit: "good", hue: 0 }] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    expect(resolved.slots["enemy:thistle_hopper"]!.asset).not.toBe("enm_alien_blob");
    expect(resolved.slots["enemy:thistle_hopper"]!.asset).toBe(offline);
  });

  it("the model's \"ok\" keeps a wrong-kind slot flagged, so its sprite is still made (pumpkin-watch, cannery-row-06)", async () => {
    const spec = studySpec("pumpkin-watch");
    const flagged = resolveNeeds(noStag, allNeeds(spec).needs).get("boss:harvest_moon_stag")!;
    expect(flagged.kindMismatch).toBeTruthy();
    const { assets, models } = job(spec, () => ({ picks: [{ slot: "boss:harvest_moon_stag", asset: flagged.slot.asset, fit: "good", hue: 0 }, { slot: "player", asset: pick("pumpkin-watch", "player").slot.asset, fit: "ok", hue: 0 }] }), noStag);
    assets.startEarly(spec);
    await assets.finish(spec);
    expect(models.images).toContain("sprite:boss:harvest_moon_stag");
    expect(models.images).not.toContain("sprite:player");
  });

  it("the model cannot swap a person for the molten golem (cannery-row-06)", async () => {
    const spec = studySpec("cannery-row");
    const { assets } = job(spec, () => ({ picks: [{ slot: "boss:victor_krall", asset: "bos_m_hollow_king", fit: "ok", hue: 0 }] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    expect(resolved.slots["boss:victor_krall"]!.asset).not.toBe("bos_m_hollow_king");
  });
});

describe("round B: the asset job resolves what the audits resolve", () => {
  it.each(["cannery-row", "ringside-couriers", "sky-shepherd", "pumpkin-watch"])("%s: every entity slot the job ships is the offline pick", async (slug) => {
    const spec = studySpec(slug);
    const { assets } = job(spec, () => ({ picks: [] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    const differ: string[] = [];
    for (const n of entityNeeds(spec)) {
      const want = pick(slug, n.key).slot.asset, got = resolved.slots[n.key]?.asset;
      if (got !== want) differ.push(`${n.key}: job ${got}, offline ${want}`);
    }
    expect(differ).toEqual([]);
  });

  it("Fog and Rye: the job draws the revolver item as a revolver, never a ray gun", async () => {
    const spec = studySpec("cannery-row");
    const { assets } = job(spec, () => ({ picks: [] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    const guns = spec.items.filter((i) => /revolver|pistol|rifle|shotgun|tommy|machine gun/i.test(i.name));
    expect(guns.length).toBeGreaterThan(0);
    for (const g of guns) expect(resolved.slots[`item:${g.id}`]!.asset, g.name).not.toBe("itm_ray_gun");
  });
});

describe("round B: the matching model does not trade a named match for a near one", () => {
  it("a librarian hero stays the librarian when the model answers with the chef", async () => {
    const base = studySpec("drowned-archive");
    const spec: GameSpec = { ...base, player: { ...base.player, look: { ...base.player.look, tags: "young human librarian, green cardigan, ink-stained apron, brass lantern in one hand, long quill-shaped sword" } } };
    const offline = resolveNeeds(manifest, entityNeeds(spec)).get("player")!;
    expect(offline.slot.asset).toBe("chr_archive_librarian");
    expect(offline.candidates.map((c) => c.asset.id)).not.toContain("chr_chef");
    const { assets } = job(spec, () => ({ picks: [{ slot: "player", asset: "chr_chef", fit: "good", hue: 0 }] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    expect(resolved.slots.player!.asset).toBe("chr_archive_librarian");
  });

  it("a look that starts \"old woman\" does not hold the offline pick against the model's better choice", async () => {
    const base = studySpec("cannery-row");
    const npc = base.npcs[0]!;
    const spec: GameSpec = { ...base, npcs: [{ ...npc, look: { ...npc.look, tags: "old woman, black shawl, grey bun, apron over a dark dress, ring of keys" } }, ...base.npcs.slice(1)] };
    const key = `npc:${npc.id}`;
    const offline = resolveNeeds(manifest, entityNeeds(spec)).get(key)!;
    const other = offline.candidates.find((c) => c.asset.id !== offline.slot.asset && c.score >= offline.candidates[0]!.score * 0.7);
    expect(other, offline.candidates.map((c) => `${c.asset.id}:${c.score}`).join(" ")).toBeDefined();
    const { assets } = job(spec, () => ({ picks: [{ slot: key, asset: other!.asset.id, fit: "good", hue: 0 }] }));
    assets.startEarly(spec, { sprites: false });
    const { resolved } = await assets.finish(spec);
    const taken = resolved.slots[key]!.asset;
    expect([other!.asset.id, offline.slot.asset]).toContain(taken);
    expect(lookHead("old woman, black shawl")).toBe("woman");
    expect(GENERIC.has("woman")).toBe(true);
  });

  it("\"Guard Dog\" is not named for a night guard; an Archive Librarian is named for a librarian", () => {
    const head = lookHead("night guard, blue coat, lantern")!;
    expect(head).toBe("guard");
    expect(namesIt({ name: "Guard Dog" }, head)).toBe(false);
    expect(namesIt({ name: "Night Guard" }, head)).toBe(true);
    expect(namesIt({ name: "Castle Guards" }, head)).toBe(true);
    expect(namesIt({ name: "Archive Librarian" }, lookHead("young human librarian, green cardigan")!)).toBe(true);
    expect(namesIt({ name: "Chef Hero" }, "librarian")).toBe(false);
  });
});
