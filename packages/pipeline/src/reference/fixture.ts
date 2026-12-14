/**
 * A hand-built ReferencePack for tests: two source games, a regional and an open one. Its look
 * tags carry a made-up name ("Zorblat") on purpose: look tags are for asset matching and must
 * never be printed into a writing prompt.
 */
import type { Asset, ReferencePack } from "@gen/spec";

export function spriteAsset(id: string, kind: Asset["kind"], tags: string[], roles: string[] = [], url = ""): Asset {
  return {
    id, kind, name: tags.join(" "), tags, desc: tags.join(" "), biomes: [], file: url,
    w: 64, h: 64, frames: { idle: [{ x: 0, y: 0, w: 64, h: 64, px: 32, py: 60 }] }, tiles: 0, facing: "right", hue: 0, hueShare: 0,
    colors: [], roles, source: { model: "generated", sheet: "", batch: "" },
  };
}

export function samplePack(over: Partial<ReferencePack> = {}): ReferencePack {
  return {
    sources: [
      { gameId: "g1", score: 0.82, kind: "regional", genre: "action_platformer" },
      { gameId: "g2", score: 0.71, kind: "open", genre: "open_world_city" },
    ],
    art: [{ role: "enemy", vocab: "brute", look: "Zorblat hulking moss golem", asset: "lib_golem", hue: 30, from: "g1", score: 0.82 }],
    world: [{ slot: "terrain:forest:ground", asset: "lib_ground", from: "g1" }],
    sprites: [{
      role: "player", look: "Zorblat fox knight red scarf", url: "https://cdn.example/games/g1/player.png",
      asset: spriteAsset("ref:g1:0", "character", ["fox", "knight"]), from: "g1", score: 0.82,
    }],
    enemies: [
      { archetype: "brute", toughness: 4, speed: 2, power: 4, aggression: 3, element: "earth", flying: false, from: "g1" },
      { archetype: "flyer", toughness: 1, speed: 4, power: 2, aggression: 4, element: "none", flying: true, from: "g1" },
    ],
    bosses: [{
      movement: "hover", toughness: 4, flying: true, from: "g1",
      phases: [
        { untilHpPct: 60, attacks: [{ pattern: "fan", power: 3, speed: 2, element: "fire" }] },
        { untilHpPct: 0, attacks: [{ pattern: "ring", power: 4, speed: 3, element: "none" }, { pattern: "slam", power: 4, speed: 2, element: "none" }] },
      ],
      balance: { hp: 1.35 }, fight: { seconds: 74, hpLostPct: 41, attempts: 2 },
    }],
    regions: [
      {
        layout: "side_linear", biome: "forest", size: "M", difficulty: 3, lighting: "day", weather: "clear",
        beats: ["intro", "teach", "gauntlet", "rest", "boss"], mix: [{ enemy: 0, weight: 2 }, { enemy: 1, weight: 1.25 }], boss: 0,
        waves: { count: 3, seconds: 40 }, from: "g1",
      },
      {
        layout: "top_open", biome: "city", size: "L", difficulty: 2, lighting: "day", weather: "clear", beats: [], mix: [], boss: -1, from: "g2",
        district: { style: "downtown", density: 4, traffic: 3, peds: 4, water: "coast", safe: false },
      },
    ],
    open: {
      family: "city", systems: ["explore"], from: "g2",
      vehicles: [{ kind: "car", speed: 3, handling: 3, toughness: 3 }, { kind: "bike", speed: 4, handling: 4, toughness: 1 }],
      recipes: [{ tier: 0, inputs: 2, station: "" }, { tier: 1, inputs: 3, station: "workbench" }],
      missions: [
        { story: true, objectives: ["talk", "reach", "defeat"], fails: [], outcome: "proven" },
        { story: true, objectives: ["drive", "escape"], fails: ["vehicle_wrecked"], outcome: "simplified" },
      ],
    },
    ...over,
  } as ReferencePack;
}
