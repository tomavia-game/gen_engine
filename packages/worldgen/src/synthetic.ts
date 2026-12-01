/**
 * Synthetic specs for tests and previews: every layout, sizes, difficulties,
 * ability sets and beat mixes valid for the view, built from a seed so test
 * coverage is broad but reproducible.
 */
import { BEATS, BIOMES, ENEMY_ARCHETYPES, available, parseSpec, type GameSpec, type LayoutId } from "@gen/spec";
import { Rng } from "./rng";

export interface SynOpts {
  layout: string;
  seed: number;
  size?: "S" | "M" | "L";
  difficulty?: number;
  abilities?: string[];
  /** Override beats for the main region. */
  beats?: string[];
  biome?: string;
  /** Gate kind on the connection from the main region to the next. */
  gate?: "key" | "ability" | "flag" | "boss" | "none";
  gateAbility?: string;
  jump?: number;
  speed?: number;
}

export function syntheticSpec(o: SynOpts): GameSpec {
  const rng = new Rng(o.seed * 7919 + 13);
  const view = o.layout.startsWith("side") ? "side" : "top";
  const beatsAvail = available(BEATS, view);
  const archetypes = available(ENEMY_ARCHETYPES);
  const biomes = available(BIOMES);
  const nEnemies = 4;
  const enemies = Array.from({ length: nEnemies }, (_, i) => {
    const archetype = i === 0 ? "walker" : rng.pick(archetypes);
    return {
      id: `foe_${i}`,
      name: `Foe ${i}`,
      archetype,
      look: { tags: "creature" },
      toughness: rng.int(1, 5),
      speed: rng.int(1, 5),
      power: rng.int(1, 5),
      flying: archetype === "flyer" || archetype === "swarm",
      minion: archetype === "spawner" || archetype === "splitter" ? "foe_0" : "",
    };
  });
  const main = o.beats ?? randomBeats(rng, beatsAvail, view);
  const abilities = o.abilities ?? (view === "side" ? rng.pick([[], ["double_jump"], ["dash"], ["wall_jump"], ["dash", "double_jump"]]) : rng.pick([[], ["dash"], ["dash", "swim"]]));
  const gate = o.gate ?? rng.pick(["key", "ability", "flag", "none"] as const);
  const gateAbility = o.gateAbility ?? (view === "side" ? rng.pick(["dash", "double_jump", "wall_jump", "glide", "ground_pound", "swim"]) : rng.pick(["dash", "swim"]));
  const biome = o.biome ?? rng.pick(biomes);
  const connGate =
    gate === "key" ? { kind: "key", ref: "gate_key" } :
    gate === "ability" ? { kind: "ability", ref: gateAbility } :
    gate === "flag" ? { kind: "flag", ref: "bridge_down" } :
    gate === "boss" ? { kind: "boss", ref: "big_boss" } : undefined;
  // An ability gate needs the ability handed out earlier in the region.
  const beats = main.map((b) => ({ beat: b, ref: refFor(b, rng) }));
  if (gate === "ability" && !abilities.includes(gateAbility)) beats.splice(Math.max(1, beats.length - 2), 0, { beat: "treasure", ref: `gift_${gateAbility}` });
  if (gate === "key") beats.splice(Math.max(1, Math.floor(beats.length / 2)), 0, { beat: "treasure", ref: "gate_key" });
  const second = view === "side" ? "side_arena" : "top_arena";
  const json = {
    version: 1,
    meta: { title: "Synthetic", tagline: "t", synopsis: "s", seed: o.seed, view, render: "2d", tone: "t", minutes: 10, difficulty: "standard" },
    brief: { loop: "l", fantasy: "f", twist: "t", checklist: [] },
    look: { treatment: "painted", uiTheme: "minimal", sfxKit: "soft", health: "bar", music: { title: "cozy", explore: "cozy", combat: "tense", boss: "epic" } },
    player: { name: "P", look: { tags: "hero" }, abilities, jump: o.jump ?? rng.int(1, 5), speed: o.speed ?? rng.int(1, 5), primary: "w" },
    weapons: [{ id: "w", name: "W", kind: "melee_swing", damage: 3, speed: 3, range: 3 }],
    enemies,
    bosses: [{ id: "big_boss", name: "Boss", look: { tags: "boss" }, toughness: 3, phases: [{ untilHpPct: 0, attacks: [{ pattern: "charge" }] }] }],
    npcs: [
      { id: "npc_a", name: "A", role: "guide", look: { tags: "person" }, bible: { personality: "p", voice: "v", wants: "w" }, region: "main", at: "lm_a" },
      { id: "npc_b", name: "B", role: "merchant", look: { tags: "person" }, bible: { personality: "p", voice: "v", wants: "w" }, region: "main", shop: [{ item: "coin", price: 1 }] },
    ],
    items: [
      { id: "gate_key", name: "Key", kind: "key", look: { tags: "key" } },
      { id: "spare_key", name: "Key 2", kind: "key", look: { tags: "key" } },
      { id: "coin", name: "Coin", kind: "currency", look: { tags: "coin" } },
      { id: "gem", name: "Gem", kind: "collectible", look: { tags: "gem" } },
      { id: "berry", name: "Berry", kind: "heal", look: { tags: "berry" }, n: 20 },
      ...["dash", "double_jump", "wall_jump", "glide", "ground_pound", "swim"].map((a) => ({ id: `gift_${a}`, name: a, kind: "ability", look: { tags: "boots" }, ref: a })),
    ],
    objects: [
      { id: "old_sign", type: "sign", region: "main", text: "Hello." },
      { id: "shrine", type: "altar", region: "main", at: "lm_b" },
    ],
    regions: [
      {
        id: "main", name: "Main", biome, layout: o.layout as LayoutId, size: o.size ?? rng.pick(["S", "M", "L"] as const), difficulty: o.difficulty ?? rng.int(1, 10),
        palette: "p", lighting: rng.pick(["day", "dusk", "night", "dark", "interior", "eerie"] as const), weather: "none",
        beats, enemies: enemies.map((e, i) => ({ enemy: e.id, weight: 1 + (i % 3) })), boss: beats.some((b) => b.beat === "boss") ? "big_boss" : "",
        landmarks: [{ id: "lm_a", name: "A", tags: "tower" }, { id: "lm_b", name: "B", tags: "shrine" }],
        connections: [{ to: "next", ...(connGate ? { gate: connGate } : {}) }],
        waves: { count: rng.int(2, 6), seconds: 30 },
      },
      {
        id: "next", name: "Next", biome: rng.pick(biomes), layout: second, size: "S", difficulty: 5, palette: "p",
        beats: [{ beat: "rest" }, { beat: "boss" }], boss: "big_boss", enemies: [{ enemy: "foe_0" }], connections: [{ to: "main" }],
      },
    ],
    start: "main",
    win: { kind: "boss", ref: "big_boss", text: "w" },
    lose: { text: "l" },
    text: { hints: [] },
  };
  return parseSpec(json);
}

function refFor(beat: string, rng: Rng): string {
  switch (beat) {
    case "npc": return "npc_a";
    case "shop": return "npc_b";
    case "landmark": return rng.pick(["lm_a", "lm_b"]);
    case "treasure": return rng.pick(["coin", "berry", "gem", ""]);
    case "teach": return rng.pick(["dash", "double_jump", "wall_jump", "glide", "ground_pound", "swim", "stomp", "light"]);
    default: return "";
  }
}

function randomBeats(rng: Rng, avail: string[], view: string): string[] {
  const n = rng.int(4, 11);
  const pool = avail.filter((b) => b !== "intro" && b !== "exit" && b !== "boss");
  const out = ["intro"];
  for (let i = 0; i < n; i++) out.push(rng.pick(pool));
  if (rng.chance(0.4)) out.push("boss");
  out.push("exit");
  void view;
  return out;
}

/** Every enabled layout. top_open builds a district only in open-world games (spec.open); elsewhere it falls back to top_overworld. */
export const ALL_LAYOUTS = ["side_linear", "side_vertical", "side_hub", "side_arena", "top_dungeon", "top_overworld", "top_arena", "top_chambers", "top_town", "top_open", "top_interior"];
