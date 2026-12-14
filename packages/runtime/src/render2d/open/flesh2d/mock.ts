/**
 * Puts the fleshed-out systems into the mock open-world state (../mock.ts) for the 2D harness,
 * the screenshots and the tests: companions (one down), a bystander and a companion talking,
 * a street event, two watchers with sight cones, a tail target; in a survival world a tame
 * pet beside a wild animal, crops at every stage and a fishing line; optionally the player
 * sneaking or up on a roof. `mockFleshEvents` gives one of each event to fire into a frame.
 *
 * Lines are the fixture's own (ped lines, character barks), as the sim would say them.
 */
import { Flag, Tile, type BuiltWorld, type EntityView, type GameSpec, type SimEvent, type SimState } from "@gen/spec";

export interface FleshMockOpts {
  /** The player sneaks. */
  sneak?: boolean;
  /** The player stands on the roof of the nearest building. */
  roof?: boolean;
}

const ent = (over: Partial<EntityView>): EntityView => ({
  id: 0, kind: "npc", ref: "", x: 0, y: 0, z: 0, vx: 0, vy: 0, w: 0.8, h: 0.8, facing: 1, dir: 0, anim: "idle", animT: 0,
  hp: 10, maxHp: 10, flags: 0, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0, ...over,
});

/** Mutates `state`: adds the entities and views. Returns it. */
export function addFleshMock(spec: GameSpec, world: BuiltWorld, state: SimState, opts: FleshMockOpts = {}): SimState {
  const area = world.areas[world.startArea]!;
  const o = state.open!;
  const me = state.entities.find((e) => e.id === state.player.entity)!;
  let id = 500;
  const add = (e: Partial<EntityView>) => {
    const v = ent({ id: id++, ...e });
    (state.entities as EntityView[]).push(v);
    return v;
  };
  const survival = spec.open?.family === "survival";
  const bark = (npc: string) => spec.npcs.find((n) => n.id === npc)?.barks?.[0]?.text ?? "";
  const comps = spec.open?.life?.companions ?? [];

  // Companions: the first follows and talks, the second (when there is one) is down.
  o.companions = [];
  comps.forEach((c, i) => {
    const npc = spec.npcs.find((n) => n.id === c.npc);
    const e = add({ kind: "npc", ref: c.npc, x: me.x + (i ? -2.2 : 1.8), y: me.y + (i ? 2.4 : 0.6), flags: Flag.Ally, say: i ? "" : bark(c.npc) });
    o.companions!.push({ npc: c.npc, name: npc?.name ?? c.npc, entity: e.id, hp: i ? 0 : 40, maxHp: 40, state: i ? "down" : "follow" });
  });

  if (!survival) {
    // A bystander answering, a street event across the road, two watchers looking this way.
    const ped = spec.peds?.[0];
    if (ped) add({ kind: "ped", ref: ped.id, x: me.x - 3, y: me.y - 2.5, say: ped.lines?.[0] ?? "" });
    o.event = { kind: "mugging", text: "A thief is robbing someone. Stop him.", x: me.x + 7, y: me.y - 4, timeLeft: 30 };
    const foe = spec.enemies[0]?.id ?? "x";
    const w1 = add({ kind: "enemy", ref: foe, x: me.x + 6, y: me.y + 3, dir: Math.PI * 0.9, flags: Flag.Neutral });
    const w2 = add({ kind: "enemy", ref: foe, x: me.x - 6, y: me.y + 5, dir: -0.5, flags: Flag.Neutral });
    const target = add({ kind: "npc", ref: spec.npcs[0]?.id ?? "x", x: me.x + 3.5, y: me.y - 3.5 });
    o.stealth = {
      sneaking: !!opts.sneak, notice: 1, tail: 1, target: target.id, dist: 8, near: 3, far: 12, lost: 0.2,
      watchers: [
        { entity: w1.id, x: w1.x, y: w1.y, dir: w1.dir, range: 6, cone: 70, notice: 0.6 },
        { entity: w2.id, x: w2.x, y: w2.y, dir: w2.dir, range: 5, cone: 60, notice: 1 },
      ],
    };
  } else {
    // A tame pet next to a wild herd animal, crops at every stage, a line in the nearest water.
    const pet = spec.creatures?.find((c) => c.kind === "pet") ?? spec.creatures?.[0];
    const herd = spec.creatures?.find((c) => c.kind === "herd");
    if (pet) add({ kind: "creature", ref: pet.id, x: me.x - 1.8, y: me.y + 1.4, flags: Flag.Tame | Flag.Ally, w: 0.7, h: 0.6 });
    if (herd) add({ kind: "creature", ref: herd.id, x: me.x + 4.5, y: me.y - 1, w: 0.9, h: 0.8 });
    const stages = 3;
    const crop = (world.blocks ?? []).indexOf((spec.blocks ?? []).find((b) => b.kind === "crop")?.id ?? "");
    const crops: number[] = [];
    const cells: number[] = [...o.edits.cells];
    for (let k = 0; k < 4; k++) {
      const x = Math.floor(me.x) - 5 + k, y = Math.floor(me.y) + 3;
      crops.push(x, y, Math.min(stages, k + 1), stages);
      if (crop > 0) cells.push(y * area.w + x, Tile.Empty, crop);
    }
    o.edits = { rev: o.edits.rev + 1, cells };
    let water: { x: number; y: number } | null = null, best = Infinity;
    for (let y = Math.floor(me.y) - 9; y <= me.y + 9; y++) for (let x = Math.floor(me.x) - 9; x <= me.x + 9; x++) {
      if (area.tiles[y * area.w + x] !== Tile.Water) continue;
      const d = (x - me.x) ** 2 + (y - me.y) ** 2;
      if (d < best) { best = d; water = { x: x + 0.5, y: y + 0.5 }; }
    }
    o.needs = { ...(o.needs ?? {}), crops, fishing: water ? { state: "bite", x: water.x, y: water.y } : null };
  }

  if (opts.sneak) me.flags |= Flag.Sneaking;
  if (opts.roof) {
    // The building nearest the player; stand in the middle of its roof.
    let b = area.open?.buildings[0], bd = Infinity;
    for (const x of area.open?.buildings ?? []) {
      const d = (x.rect.x + x.rect.w / 2 - me.x) ** 2 + (x.rect.y + x.rect.h / 2 - me.y) ** 2;
      if (d < bd) { bd = d; b = x; }
    }
    if (b) {
      me.x = b.rect.x + b.rect.w / 2;
      me.y = b.rect.y + b.rect.h / 2;
      me.z = Math.max(1, b.floors) * 1.9 + 0.12;
      me.level = 1;
      me.flags |= Flag.Raised;
      state.camera.x = me.x;
      state.camera.y = me.y;
    }
  }
  return state;
}

/** One of each event the flesh layer draws, at places around the player. */
export function mockFleshEvents(spec: GameSpec, world: BuiltWorld, state: SimState): SimEvent[] {
  const me = state.entities.find((e) => e.id === state.player.entity)!;
  const x = Math.round(me.x), y = Math.round(me.y);
  // The two rock or ore cells nearest the player (clear of the people around it), for a hit and a mined block.
  const area = world.areas[world.startArea]!;
  const ids = world.blocks ?? [];
  const rocks: { x: number; y: number; d: number; id: string }[] = [];
  for (let cy = y - 10; cy <= y + 10; cy++) for (let cx = x - 12; cx <= x + 12; cx++) {
    const id = ids[area.open?.block[cy * area.w + cx] ?? 0] ?? "";
    const kind = spec.blocks?.find((b) => b.id === id)?.kind;
    if ((kind === "rock" || kind === "ore") && (cx - x) ** 2 + (cy - y) ** 2 >= 5) rocks.push({ x: cx, y: cy, d: (cx - x) ** 2 + (cy - y) ** 2, id });
  }
  rocks.sort((a, b) => a.d - b.d);
  const rock = rocks[0] ?? { x: x + 3, y: y - 3, id: "stone_rock" };
  const rock2 = rocks[1] ?? { x: x - 3, y: y - 4, id: rock.id };
  const comp = spec.open?.life?.companions?.[0]?.npc ?? "";
  const pet = spec.creatures?.find((c) => c.kind === "pet")?.id ?? "";
  const evs: SimEvent[] = [
    { t: "race", quest: "q", i: 2, of: 6, x: x - 4, y: y - 5 },
    { t: "secret", kind: "stash", found: 1, total: 3, x: x + 3, y: y - 6 },
    { t: "building", state: "enter", x: x - 6, y: y + 1 },
    { t: "climb", state: "up", x: x + 4, y: y + 6 },
    { t: "world_event", kind: "mugging", state: "start", text: "", x: x + 7, y: y - 4 },
  ];
  if (spec.open?.family === "survival") {
    evs.push(
      { t: "block", state: "hit", block: rock.id, x: rock.x, y: rock.y, progress: 0.7 },
      { t: "block", state: "mined", block: rock2.id, x: rock2.x, y: rock2.y, progress: 1 },
      { t: "grown", block: "wheat_crop", x: x - 2, y: y + 3 },
      { t: "tame", creature: pet, name: "" },
      { t: "fish", state: "bite", item: "" },
    );
  }
  if (comp) evs.push({ t: "companion", npc: comp, state: "joined" });
  return evs;
}
