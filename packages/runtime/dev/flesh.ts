/**
 * Dev-only variants of the two open-world reference games with every fleshing-out system
 * switched on (exploration, life, city depth, survival depth, story acts), for browser
 * checks while the reference fixtures themselves do not carry these fields yet.
 *
 *   player.html?game=open_saltmarrow&flesh=1
 *   harnessOpen.html?game=open_sundered_vale&flesh=1
 *
 * A spec that already has any of the fields is returned unchanged, so this becomes a no-op
 * once the fixtures gain them. The content mirrors the helpers the sim's tests use
 * (`open/city/test-helpers`, `open/wild/test-helpers`, `open/life/testkit`, `open/explore/testkit`).
 */
import { GameSpec } from "@gen/spec";

const has = (s: GameSpec) => !!(s.open?.explore || s.open?.life || s.open?.needs || s.open?.story || s.jobs?.length || s.creatures?.length);

function acts(s: GameSpec, titles: [string, string][]): void {
  const story = s.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale"));
  const per = Math.ceil(story.length / titles.length);
  story.forEach((q, i) => (q.mission!.act = Math.min(titles.length, Math.floor(i / per) + 1)));
  s.open!.story = {
    acts: titles.map(([title, intro]) => ({ title, intro })),
    endings: [{ id: "won", title: "The city is yours", text: "You finished the job. The streets are quiet for now.", if: [] }],
    rival: "",
  };
}

function city(s: GameSpec): void {
  const look = s.items[0]!.look;
  const region = (id: string) => s.regions.find((r) => r.id === id)!;
  for (const a of ["climb", "vault", "sneak"] as const) if (!s.player.abilities.includes(a)) s.player.abilities.push(a);

  // Exploration: buildings to enter, roofs to climb, stashes, a collectible and a note.
  s.items.push(
    { id: "brass_gull", name: "Brass Gull", kind: "collectible", look, desc: "A small brass bird. Find them all.", ref: "", n: 0 },
    { id: "torn_letter", name: "Torn Letter", kind: "note", look, desc: "Meet me at the old pier at dusk.", ref: "read_letter", n: 0 },
  );
  s.open!.explore = { interiors: 3, roofs: 3, secrets: 3, collectible: "brass_gull", loot: ["medkit", "pistol_ammo"] };

  // Life: bystanders who talk and can be robbed, street events, a companion.
  s.open!.life = {
    talk: true,
    rob: true,
    events: 3,
    eventKinds: ["mugging", "ambush", "trader", "supply_drop", "stranded"],
    companions: [{ npc: "benny_quill", role: "gunner", weapon: "pistol", after: "m1_wheels" }],
  };
  const lines: Record<string, string[]> = {
    office_worker: ["Rents went up again.", "The trams are late."],
    dockhand: ["Harbor Row smells of fish and diesel.", "The Gulls run the yard now."],
    tourist: ["Which way is the Glass Mile?", "Lovely view from the heights."],
    jogger: ["Mind the traffic on the quay.", "Nice morning for a run."],
  };
  for (const p of s.peds ?? []) {
    p.lines = lines[p.id] ?? ["Busy day."];
    p.nerve = p.id === "dockhand" ? "fight" : p.id === "office_worker" ? "call" : "flee";
  }
  for (const n of s.npcs) n.barks = [{ if: [], text: `${n.name.split(" ")[0]} here. Watch yourself out there.` }];

  // City depth: side jobs, a property, armour in a shop.
  const oq = region("old_quarter");
  oq.landmarks.push({ id: "cab_rank", name: "Gull Cabs", tags: "taxi rank with a striped awning", poi: "job" });
  oq.landmarks.push({ id: "quay_loft", name: "Quay Loft", tags: "narrow loft over a boat shed", poi: "property" });
  const depot = oq.landmarks.find((l) => l.id === "courier_depot");
  if (depot) depot.poi = "job";
  region("glass_mile").landmarks.push({ id: "watch_post", name: "Watch Post", tags: "police notice board under a blue lamp", poi: "job" });
  region("harbor_row").landmarks.push({ id: "bounty_board", name: "Bounty Board", tags: "board of wanted posters by the fish market", poi: "job" });
  s.jobs = [
    { id: "cab_fares", name: "Cab Fares", kind: "taxi", vehicle: "hatchback", at: "cab_rank", faction: "", target: "", item: "", pay: 2, regions: [] },
    ...(depot ? [{ id: "parcels", name: "Parcel Run", kind: "courier" as const, vehicle: "courier_van", at: "courier_depot", faction: "", target: "", item: "", pay: 2, regions: [] }] : []),
    { id: "watch_duty", name: "Watch Duty", kind: "vigilante", vehicle: "", at: "watch_post", faction: "harbor_watch", target: "nightjar_thug", item: "", pay: 2, regions: [] },
    { id: "bounties", name: "Bounty Board", kind: "bounty", vehicle: "", at: "bounty_board", faction: "harbor_watch", target: "nightjar_thug", item: "", pay: 3, regions: [] },
  ];
  s.properties = [{ id: "quay_loft", name: "Quay Loft", at: "quay_loft", price: 1, income: 1, safehouse: true, vehicle: "sedan" }];
  s.items.push({ id: "vest", name: "Kevlar Vest", kind: "armor", look, desc: "Takes hits before you do.", ref: "", n: 2 });
  s.npcs.find((n) => n.id === "rook_tamsin")?.shop.push({ item: "vest", price: 100 });

  acts(s, [["Small Jobs", "Earn a name in the Old Quarter."], ["Hot Water", "The Watch knows your face. Work quietly."], ["The Tower", "Take the fight to the tower."]]);
}

function survival(s: GameSpec): void {
  const item = (o: Record<string, unknown>) => ({ desc: "", ref: "", n: 0, ...o }) as GameSpec["items"][number];
  const tags = (t: string) => ({ ...s.items[0]!.look, tags: t });
  if (!s.player.abilities.includes("vault")) s.player.abilities.push("vault");

  // Needs, food, cooking, a crop, animals of every kind, a rod and fish.
  s.open!.needs = { hunger: 3, warmth: 2 };
  s.items.push(
    item({ id: "raw_venison", name: "Raw Venison", kind: "food", look: tags("raw red meat"), n: 1 }),
    item({ id: "roast_venison", name: "Roast Venison", kind: "food", look: tags("roasted meat on the bone"), n: 3 }),
    item({ id: "hide", name: "Hide", kind: "material", look: tags("deer hide") }),
    item({ id: "wheat", name: "Wheat", kind: "food", look: tags("bundle of wheat"), n: 2 }),
    item({ id: "wheat_seeds", name: "Wheat Seeds", kind: "seed", look: tags("small pouch of seeds"), ref: "wheat_crop" }),
    item({ id: "milk", name: "Milk", kind: "food", look: tags("pail of milk"), n: 2 }),
    item({ id: "fishing_rod", name: "Fishing Rod", kind: "tool", look: tags("bamboo fishing rod"), ref: "rod", n: 1 }),
    item({ id: "raw_trout", name: "Raw Trout", kind: "food", look: tags("silver trout"), n: 1 }),
    item({ id: "campfire_item", name: "Campfire", kind: "block", look: tags("ring of stones with logs"), ref: "campfire" }),
    item({ id: "old_coin", name: "Old Coin", kind: "collectible", look: tags("worn bronze coin"), desc: "A coin from before the fall. Find them all." }),
    item({ id: "miners_note", name: "Miner's Note", kind: "note", look: tags("folded paper note"), desc: "The iron is deepest under the barrow.", ref: "read_note" }),
  );
  s.open!.explore = { interiors: 1, roofs: 0, secrets: 3, collectible: "old_coin", loot: ["berries", "fiber"] };
  s.open!.life = { talk: true, rob: false, events: 1, eventKinds: ["ambush", "supply_drop"], companions: [] };
  acts(s, [["First Light", "Gather, craft and build a shelter."], ["Stone and Iron", "Dig deeper for better tools."], ["The Hollow King", "Open the spire and end it."]]);
  s.open!.story!.endings = [{ id: "won", title: "The vale is free", text: "The Hollow King is gone. The vale is yours to build in.", if: [] }];
}

/** Raw additions for the survival game that need schema defaults (blocks, recipes, creatures); parsed as a whole spec below. */
function survivalTables(raw: Record<string, unknown[]>): void {
  raw.blocks!.push(
    { id: "wheat_crop", name: "Wheat", kind: "crop", look: { tags: "golden wheat" }, tool: "hand", hardness: 1, solid: false, grow: 1, drops: [{ item: "wheat", n: 2 }, { item: "wheat_seeds", n: 2 }] },
    { id: "campfire", name: "Campfire", kind: "station", look: { tags: "crackling campfire" }, tool: "hand", hardness: 1, solid: false, light: true, item: "campfire_item", drops: [{ item: "campfire_item", n: 1 }] },
  );
  raw.recipes!.push(
    { id: "r_roast", item: "roast_venison", inputs: [{ item: "raw_venison", n: 1 }], station: "campfire" },
    { id: "r_campfire", item: "campfire_item", inputs: [{ item: "oak_log", n: 2 }] },
    { id: "r_rod", item: "fishing_rod", inputs: [{ item: "oak_log", n: 1 }, { item: "fiber", n: 2 }] },
  );
  raw.vehicles = [...(raw.vehicles ?? []), { id: "pony", name: "Pony", kind: "mount", look: { tags: "shaggy brown pony" }, speed: 2, seats: 1 }];
  raw.creatures = [
    { id: "red_deer", name: "Red Deer", kind: "prey", look: { tags: "red deer" }, regions: ["greenhollow"], abundance: 3, hp: 1, drops: [{ item: "raw_venison", n: 2 }, { item: "hide", n: 1 }] },
    { id: "goat", name: "Ridge Goat", kind: "herd", look: { tags: "white goat" }, regions: ["greenhollow"], abundance: 2, hp: 2, food: "wheat", gives: "milk" },
    { id: "fox", name: "Fox Pup", kind: "pet", look: { tags: "orange fox pup" }, regions: ["greenhollow"], abundance: 1, hp: 1, food: "raw_venison", bite: 2 },
    { id: "wild_pony", name: "Wild Pony", kind: "steed", look: { tags: "shaggy pony" }, regions: ["greenhollow"], abundance: 1, hp: 1, food: "wheat", vehicle: "pony" },
    { id: "trout", name: "Trout", kind: "fish", look: { tags: "trout" }, abundance: 3, drops: [{ item: "raw_trout", n: 1 }] },
  ];
  const grass = (raw.blocks as { id: string; drops: unknown[] }[]).find((b) => b.id === "fiber_grass");
  grass?.drops.push({ item: "wheat_seeds", n: 1 });
}

/** The spec with every fleshing-out system on. Specs that are not open worlds, or already use the systems, come back as they are. */
export function fleshVariant(spec: GameSpec): GameSpec {
  if (!spec.open || has(spec)) return spec;
  const s = structuredClone(spec);
  if (s.open!.family === "survival") {
    survival(s);
    survivalTables(s as unknown as Record<string, unknown[]>);
  } else city(s);
  return GameSpec.parse(s);
}
