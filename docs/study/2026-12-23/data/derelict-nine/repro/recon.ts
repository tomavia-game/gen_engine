/**
 * Offline reconstruction of the failed game "Hollow Orbit" (derelict-nine, round F) from the plan the site showed
 * (plan-0.json) on the metroidvania recipe's regions. NOT the live spec: that is only in the job's build record.
 *   tsx recon.ts <out dir>     writes base.json and one-difference variants for packages/pipeline/scripts/replay.ts
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const root = "/home/user/gen_engine/";
const src = JSON.parse(readFileSync(root + "packages/pipeline/src/stages/testdata/tide-knight.authored.json", "utf8"));
const out = process.argv[2]!; mkdirSync(out, { recursive: true });
const clone = (x: any) => JSON.parse(JSON.stringify(x));
const look = (tags: string) => ({ tags, asset: "" });
const A = (d: string, ref = "", text = "", n = 0) => ({ do: d, ref, n, at: "", text });
const item = (id: string, name: string, kind: string, desc: string, ref = "", n = 0) => ({ id, name, kind, look: look(name.toLowerCase()), desc, ref, n });
const chest = (id: string, name: string, region: string, at: string, it: string, gate?: any) => ({ id, type: "chest", name, look: look("metal crate"), region, at, ...(gate ? { gate } : {}), item: it, flag: "", text: "", hidden: false });
const ab = (ref: string) => ({ kind: "ability", ref, n: 1 });
const key = (ref: string) => ({ kind: "key", ref, n: 1 });
const beats = (s: string) => s.split(" ").map((x) => { const [beat, ref = ""] = x.split(":"); return { beat, ref }; });

export function base(seed = 1): any {
  const s = clone(src.spec);
  Object.assign(s.meta, { title: "Hollow Orbit", tagline: "Explore a dark space station, restore its power and destroy the Bloom in the Reactor Core.", synopsis: "You are Tess Marlow, a repair engineer. Reach the Reactor Core and destroy the Bloom.", seed, tone: "spooky", difficulty: "standard" });
  s.brief = { loop: "Light your way, blast creatures and find gear that opens doors you passed earlier.", fantasy: "You are a lone station engineer.", twist: "Every deck is dark until you switch the power on.", checklist: [
    { id: "c_min_regions_5", text: "The station has five connected decks.", check: "min_regions", ref: "", n: 5 },
    { id: "c_has_ability_double_jump", text: "You find a Jetpack, Magnet Boots and Access Cards that open old doors.", check: "has_ability", ref: "double_jump", n: 0 }] };
  Object.assign(s.player, { name: "Tess Marlow", look: look("engineer in orange space suit"), abilities: ["dash", "light"], aim: "facing", primary: "plasma_cutter", secondary: "", special: "", items: [] });
  s.weapons = [{ ...s.weapons[1], id: "plasma_cutter", name: "Plasma Cutter", kind: "ranged_charge", look: look("plasma bolt"), damage: 3, speed: 3, range: 3 }];
  const E = (id: string, name: string, archetype: string, t: number, sp: number, p: number, ag: number, flying = false) => ({ id, name, archetype, look: look(name.toLowerCase()), toughness: t, speed: sp, power: p, aggression: ag, element: "none", flying, minion: "", drops: [{ item: "scrap", chance: 0.5 }], behavior: "" });
  s.enemies = [E("sporeling", "Sporeling", "walker", 1, 2, 2, 2), E("vine_lurker", "Vine Lurker", "ambusher", 2, 3, 2, 3), E("drift_mite", "Drift Mite", "flyer", 2, 3, 2, 2, true), E("welder_drone", "Welder Drone", "shooter", 2, 2, 2, 3, true), E("shield_drone", "Shield Drone", "shielded", 3, 2, 3, 3), E("bloom_brute", "Bloom Brute", "brute", 4, 2, 3, 3)];
  const b1 = clone(s.bosses[0]), b2 = clone(s.bosses[1]);
  Object.assign(b1, { id: "root_warden", name: "Root Warden", title: "Keeper of Hydro Bay", toughness: 3, look: look("plant beast"), drops: [{ item: "scrap", chance: 1 }], intro: "The roots move.", defeat: "The roots go still." });
  Object.assign(b2, { id: "the_bloom", name: "The Bloom", title: "Heart of the Reactor", toughness: 4, look: look("giant glowing plant"), drops: [{ item: "scrap", chance: 1 }], intro: "The Bloom opens its eyes.", defeat: "The Bloom burns away." });
  for (const b of [b1, b2]) for (const ph of b.phases) { ph.bark = "Dodge, then shoot."; for (const a of ph.attacks) if (a.minion) a.minion = "sporeling"; }
  s.bosses = [b1, b2];
  const N = (id: string, name: string, role: string, region: string, at: string, shop: any[] = []) => ({ ...clone(s.npcs[0]), id, name, role, look: look(name), dialogue: id + "_talk", shop, region, at });
  s.npcs = [N("dr_vance", "Dr. Imra Vance", "mentor and quest giver", "docking_ring", "airlock"), N("kettle", "Kettle", "shopkeeper", "docking_ring", "kettle_shop", [{ item: "med_gel", price: 5 }]), N("juno_reyes", "Juno Reyes", "warning survivor", "cargo_shaft", "juno_cell")];
  const D = (id: string, who: string, text: string, act: any[] = []) => ({ id, starts: [{ node: "a", if: [] }], nodes: [{ id: "a", who, text, emote: "neutral", next: "end", choices: [], do: act }] });
  s.dialogues = [D("dr_vance_talk", "dr_vance", "Restore the power and reach the Reactor Core. Start in Hydro Bay."), D("kettle_talk", "kettle", "I sell Med Gels for Scrap."), D("juno_reyes_talk", "juno_reyes", "Welder Drones fire after their red light blinks.")];
  s.items = [item("magnet_boots", "Magnet Boots", "ability", "Jump off walls to climb shafts.", "wall_jump"), item("jetpack", "Jetpack", "ability", "Jump again in the air.", "double_jump"), item("grav_boots", "Grav Boots", "ability", "Slam down to break weak floors.", "ground_pound"),
    item("blue_card", "Blue Access Card", "key", "Opens the Med Lab door."), item("red_card", "Red Access Card", "key", "Opens the Reactor Core door."),
    item("scrap", "Scrap", "currency", "Spend it at Kettle's shop.", "", 1), item("med_gel", "Med Gel", "consumable", "Heals you.", "", 40), item("crew_log", "Crew Log", "collectible", "Find all 8 Crew Logs to learn what happened."), item("hull_plate", "Hull Plate", "upgrade", "Adds one heart.", "hull_plate_up")];
  s.upgrades = [{ id: "hull_plate_up", name: "Hull Plate", desc: "Adds one heart of max health.", stat: "max_hp", amount: 1, maxStacks: 3 }];
  s.objects = [
    chest("c_boots", "Magnet Boots Locker", "hydro_bay", "seed_vault", "magnet_boots", { kind: "boss", ref: "root_warden", n: 1 }),
    chest("c_jet", "Jetpack Locker", "cargo_shaft", "crane_top", "jetpack"),
    chest("c_blue", "Blue Card Box", "cargo_shaft", "juno_cell", "blue_card"),
    chest("c_grav", "Grav Boots Locker", "med_lab", "ward", "grav_boots"),
    chest("c_red", "Red Card Box", "med_lab", "vance_office", "red_card", ab("ground_pound")),
    { id: "sw_power", type: "switch", name: "Power Switch", look: look("switch"), region: "docking_ring", at: "airlock", item: "", flag: "power_docking", text: "", hidden: false },
    { id: "door_store", type: "door", name: "Old Store Door", look: look("door"), region: "docking_ring", at: "viewport", gate: key("blue_card"), item: "", flag: "", text: "", hidden: false },
  ];
  const L = (id: string, name: string) => ({ id, name, tags: name.toLowerCase() });
  const R = (id: string, name: string, layout: string, size: string, difficulty: number, b: string, en: string[], boss: string, lm: any[], connections: any[]) => ({ id, name, biome: "space_station", layout, size, difficulty, palette: s.regions[2].palette, lighting: "dark", weather: "none", beats: beats(b), enemies: en.map((enemy) => ({ enemy, weight: 2 })), boss, landmarks: lm, connections, intro: `${name}: find the way on.` });
  s.regions = [
    R("docking_ring", "Docking Ring", "side_hub", "L", 2, "intro npc:dr_vance teach:light platforming teach:dash shop:kettle hazards secret:crew_log rest landmark:viewport key_door treasure:crew_log exit", ["sporeling", "drift_mite"], "", [L("airlock", "Airlock"), L("kettle_shop", "Kettle's Shop"), L("viewport", "Viewport")], [{ to: "hydro_bay" }, { to: "cargo_shaft", gate: ab("wall_jump") }, { to: "med_lab", gate: key("blue_card") }]),
    R("hydro_bay", "Hydro Bay", "side_hub", "M", 4, "intro gauntlet ambush rest landmark:seed_vault boss:root_warden teach:wall_jump vertical secret:crew_log treasure:crew_log exit", ["sporeling", "vine_lurker", "drift_mite"], "root_warden", [L("seed_vault", "Seed Vault")], [{ to: "docking_ring" }]),
    R("cargo_shaft", "Cargo Shaft", "side_vertical", "M", 5, "intro vertical hazards npc:juno_reyes rest ambush landmark:crane_top teach:double_jump secret:crew_log treasure:crew_log exit", ["welder_drone", "drift_mite", "vine_lurker"], "", [L("juno_cell", "Juno's Cell"), L("crane_top", "Crane Top")], [{ to: "docking_ring" }]),
    R("med_lab", "Med Lab", "side_hub", "M", 6, "intro gauntlet landmark:ward teach:ground_pound key_door hazards rest landmark:vance_office secret:crew_log treasure:crew_log exit", ["shield_drone", "bloom_brute", "welder_drone"], "", [L("ward", "Ward"), L("vance_office", "Vance's Office")], [{ to: "docking_ring" }, { to: "reactor_core", gate: key("red_card") }]),
    R("reactor_core", "Reactor Core", "side_arena", "S", 8, "intro rest boss:the_bloom", ["sporeling"], "the_bloom", [L("core", "Core")], [{ to: "med_lab" }]),
  ];
  s.start = "docking_ring";
  const st = (text: string, type: string, ref: string, n = 1) => ({ text, objective: { type, ref, to: "", n }, then: [] as any[] });
  s.quests = [{ id: "main", title: "Destroy the Bloom", desc: "Reach the Reactor Core and destroy the Bloom.", main: true, auto: true, stages: [
    st("Talk to Dr. Imra Vance", "talk", "dr_vance"), st("Defeat the Root Warden in Hydro Bay", "defeat", "root_warden"), st("Find the Magnet Boots", "collect", "magnet_boots"), st("Find the Jetpack in Cargo Shaft", "collect", "jetpack"), st("Reach Med Lab", "reach", "med_lab"), st("Find the Grav Boots in Med Lab", "collect", "grav_boots"), st("Defeat the Bloom", "defeat", "the_bloom")],
    rewards: [A("win", "", "The station lights come back on.")], next: "" },
    { id: "logs", title: "Find the Crew Logs", desc: "Find all 8 Crew Logs.", main: false, auto: true, stages: [st("Find 8 Crew Logs", "collect", "crew_log", 8)], rewards: [A("give_item", "scrap", "", 20)], next: "" }];
  s.rules = [{ id: "power_on", on: "flag_set", ref: "power_docking", n: 0, if: [], do: [A("toast", "", "The power is on in Docking Ring.")], once: true }];
  s.behaviors = [];
  s.progression = { currency: "scrap", xp: false, draft: [] };
  s.win = { kind: "quest", ref: "main", n: 0, text: "The Bloom is gone. The station lights come back on." };
  s.lose = { death: "respawn", timeLimit: 0, text: "The Bloom got you. Dodge, then shoot, and try again." };
  delete s.controls;
  return s;
}
const axes = { ...clone(src.axes), genre: "metroidvania_lite", combat: "ranged", progression: "abilities", structure: "connected", length: "long", difficulty: "standard", tone: "spooky" };
const save = (name: string, s: any) => writeFileSync(join(out, name + ".json"), JSON.stringify({ note: "reconstruction from plan-0.json, not the live spec", spec: s, axes }));
for (const seed of [1, 2, 3, 4]) save("base-s" + seed, base(seed));
// One difference each, against base:
const V: Record<string, (s: any) => void> = {
  // a close weapon beside the gun: a swing breaks both tiles of a breakable wall
  melee: (s) => { s.weapons.push({ ...clone(src.spec.weapons[0]), id: "wrench", name: "Wrench", look: look("steel wrench") }); s.player.secondary = "wrench"; },
  // no secret beats in the side hubs
  nosecret: (s) => { for (const r of s.regions) if (r.layout === "side_hub") r.beats = r.beats.filter((b: any) => b.beat !== "secret"); },
  // no ability beside the locks / no lock beside the abilities (the core keeps one promise, not two)
  nolocks: (s) => { s.brief.checklist = s.brief.checklist.map((c: any) => ({ ...c, text: "You find a Jetpack and Magnet Boots." })); },
};
for (const [k, f] of Object.entries(V)) for (const seed of [1, 2, 3, 4]) { const s = base(seed); f(s); save(`${k}-s${seed}`, s); }
