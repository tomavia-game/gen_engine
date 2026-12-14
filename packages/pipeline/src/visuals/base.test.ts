import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { libraryManifest } from "../testing/stateArt";
import { resolveAssetsOffline } from "../assets/offline";
import { baseCoverage } from "./base";
import { kindContext, needNature, wrongKind } from "./kind";

const lib = new Map(libraryManifest.assets.map((a) => [a.id, a]));
const asset = (id: string) => {
  const a = lib.get(id);
  if (!a) throw new Error(`library has no ${id}`);
  return a;
};

describe("wrong-kind check (the study's round A cases)", () => {
  const city = OPEN_FIXTURES.open_saltmarrow!;
  const ctx = kindContext(city);
  const cases: [string, string, string, RegExp | undefined][] = [
    ["enemy:patrolman", "blue-coat cop, domed helmet, brass buttons, swinging nightstick", "enm_kobold_miner", /person drawn as a monster/],
    ["enemy:krall_gunman", "thug in pinstripe suit, fedora, black pistol, red armband", "enm_m_officer_pistol", /gangster drawn as a police officer/],
    ["enemy:detective", "plainclothes cop, brown trench coat, grey fedora", "enm_alien_grunt", /person drawn as/],
    ["enemy:riot_squad", "cop behind a big steel shield, dark helmet, blue coat", "enm_shield_bot", /person drawn as a machine/],
    ["boss:victor_krall", "Victor Krall: broad man in white suit, red tie, slicked grey hair", "bos_m_hollow_king", /person drawn as a machine/],
    ["npc:lou_gatto", "stocky man in a pinstriped suit, broken nose npc", "chr_m_businesswoman", /man drawn as a woman/],
    // Right kinds stay quiet.
    ["enemy:riot_warden", "tall officer, large clear shield with white glow", "enm_m_riot_officer", undefined],
    ["enemy:dock_bruiser", "broad dock worker, yellow hard hat, green vest, heavy fists", "enm_m_dock_bruiser", undefined],
    ["player", "lean man, grey wool overcoat, flat cap, rolled sleeves", "chr_m_driver", undefined],
  ];
  for (const [key, text, id, want] of cases) {
    it(`${key} as ${id}`, () => {
      const why = wrongKind({ key, kind: "character", text }, asset(id), ctx);
      // The picker is the judge of kind (assets/kind.ts) and words the reason ("a person drawn by Kobold Miner"); the plan's own
      // lexicon words it "drawn as" where the picker has no opinion. Either way the slot is flagged.
      if (want) expect(why).toMatch(/ drawn (as|by) /);
      else expect(why).toBeUndefined();
    });
  }

  it("vehicles: a law car without police art, a hover-bike as a car, a goat ridden as a horse", () => {
    const spec = { ...city, vehicles: [
      { ...(city.vehicles ?? [])[0]!, id: "cruiser", kind: "fast_car", siren: true },
      { ...(city.vehicles ?? [])[0]!, id: "comet", kind: "hover", siren: false },
      { ...(city.vehicles ?? [])[0]!, id: "bramble", kind: "mount", siren: false },
    ] } as GameSpec;
    const c = kindContext(spec);
    expect(wrongKind({ key: "vehicle:cruiser", kind: "vehicle", text: "Patrol Cruiser white and navy sleek cruiser, blue light bar" }, asset("veh_sports_coupe"), c)).toMatch(/law vehicle/);
    expect(wrongKind({ key: "vehicle:cruiser", kind: "vehicle", text: "Patrol Cruiser white and navy sleek cruiser, blue light bar" }, asset("veh_police_cruiser"), c)).toBeUndefined();
    expect(wrongKind({ key: "vehicle:comet", kind: "vehicle", text: "Comet low magenta hover-bike, long swept body" }, asset("veh_hover_car"), c)).toMatch(/bike drawn (as a car|by Hover Car)/);
    expect(wrongKind({ key: "vehicle:comet", kind: "vehicle", text: "Comet low magenta hover-bike, long swept body" }, asset("veh_hover_bike"), c)).toBeUndefined();
    expect(wrongKind({ key: "vehicle:bramble", kind: "vehicle", text: "Bramble cream woolly sky-goat, curled brown horns" }, asset("veh_brown_horse"), c)).toMatch(/goat/);
  });

  it("items and weapons of one class drawn as another", () => {
    const c = kindContext(city);
    expect(wrongKind({ key: "item:revolver_item", kind: "item", text: "Revolver black six-shot revolver" }, asset("itm_wooden_sword_2"), c, "Revolver")).toMatch(/(gun drawn as a blade|revolver drawn by Wooden Sword)/);
    expect(wrongKind({ key: "item:liquor_crate", kind: "item", text: "Liquor Crate wooden crate stamped with a rye label" }, asset("itm_rye_loaf"), c, "Liquor Crate")).toMatch(/crate drawn (as a food|by )/);
    expect(wrongKind({ key: "weapon:revolver", kind: "weapon", text: "Revolver" }, asset("wpn_revolver"), c, "Revolver")).toBeUndefined();
  });

  it("an animal character drawn as a person, and one character with two looks", () => {
    expect(needNature("Barley: giant woolly sky-goat, cream fleece, curled horns ally")).toEqual({ k: "animal", species: "goat" });
    expect(needNature("girl with a goat on a rope")).toEqual({ k: "human" });
    expect(needNature("wooden goat hoof charm")).toBeUndefined();
    const side = FIXTURES.side_emberwake!;
    const boss = side.bosses[0]!;
    const spec = { ...side, npcs: [...side.npcs, { ...side.npcs[0]!, id: "twin", name: boss.name }] } as GameSpec;
    const c = kindContext(spec);
    const a = libraryManifest.assets.find((x) => x.kind === "character" && x.roles.includes("npc"))!;
    expect(wrongKind({ key: "npc:twin", kind: "character", text: "x" }, a, c, "", (k) => (k === `boss:${boss.id}` ? "bos_other" : undefined))).toMatch(/two looks/);
  });
});

describe("baseCoverage", () => {
  it("classes every entity slot of the reference games, and none of their heroes or bosses as the wrong kind", () => {
    for (const [name, spec] of Object.entries({ ...FIXTURES, ...OPEN_FIXTURES })) {
      const r = resolveAssetsOffline(spec, libraryManifest, "");
      const c = baseCoverage(spec, r, libraryManifest);
      expect(c.matched + c.poor + (c.wrong_kind ?? 0) + c.generated + c.reused + c.none, name).toBe(c.all.length);
      expect(c.none, name).toBe(0);
      for (const i of c.all.filter((x) => x.slot === "player" || x.slot.startsWith("boss:"))) expect(i.how, `${name} ${i.slot} ${i.why}`).not.toBe("wrong_kind");
      // Items list only what is not a fit, with a reason.
      for (const i of c.items) expect(i.why, `${name} ${i.slot}`).toBeTruthy();
    }
  });

  it("reports made, reused and unresolved slots, and why no image replaced a poor one", () => {
    const side = FIXTURES.side_emberwake!;
    const r = resolveAssetsOffline(side, libraryManifest, "");
    r.slots.player = { asset: "gen:player", url: "u" };
    r.slots[`boss:${side.bosses[0]!.id}`] = { asset: "ref:x", url: "u" };
    delete r.slots[`enemy:${side.enemies[0]!.id}`];
    const fits = new Map([[`enemy:${side.enemies[1]!.id}`, "poor" as const]]);
    const c = baseCoverage(side, r, libraryManifest, { fits, noImageWhy: "the game's image allowance was used up (count or spend cap)" });
    expect(c.generated).toBe(1);
    expect(c.reused).toBe(1);
    expect(c.none).toBe(1);
    const poor = c.items.find((i) => i.slot === `enemy:${side.enemies[1]!.id}`)!;
    expect(poor.how).toBe("poor");
    expect(poor.why).toMatch(/allowance was used up|never generated/);
    // The hero first: prominence orders the report.
    expect(c.all[0]!.slot).toBe("player");
  });
});
