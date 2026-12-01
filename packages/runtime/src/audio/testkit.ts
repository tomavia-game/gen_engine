/**
 * Plain-data SimState and spec builders for audio tests and the dev bench.
 * No Web Audio, no sim: just enough state to drive the pure audio logic.
 */
import { Flag, type EntityView, type GameSpec, type SimState } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

export function testSpec(over: { kit?: GameSpec["look"]["sfxKit"]; seed?: number } = {}): GameSpec {
  const base = FIXTURES.top_lanternfox!;
  return {
    ...base,
    meta: { ...base.meta, seed: over.seed ?? base.meta.seed },
    look: { ...base.look, sfxKit: over.kit ?? base.look.sfxKit },
  };
}

export function entity(over: Partial<EntityView>): EntityView {
  return {
    id: 1, kind: "player", ref: "player", x: 10, y: 5, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0,
    anim: "idle", animT: 0, hp: 10, maxHp: 10, flags: 0, hurtT: 0, scale: 1, telegraphs: [], variant: "", light: 0,
    ...over,
  };
}

export function enemy(id: number, x: number, over: Partial<EntityView> = {}): EntityView {
  return entity({ id, kind: "enemy", ref: "mill_rat", x, flags: Flag.Hostile, anim: "move", ...over });
}

export function testState(over: Partial<SimState> = {}): SimState {
  return {
    tick: 0, mode: "playing", areaId: "a", roomId: "", entities: [entity({})],
    player: {
      entity: 1, hp: 100, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" },
      cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: {}, quickItem: "",
    },
    quests: [], dialogue: null, draft: [], shop: null, boss: null, camera: { x: 10, y: 5, bounds: null },
    flags: {}, vars: {}, wave: null, lighting: "day", weather: "none", music: "", timeScale: 1,
    stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
    timeLeft: -1,
    guide: null,
    ...over,
  };
}
