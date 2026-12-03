/**
 * Both open-world reference games end to end on the real engine: static
 * verification passes with no fixes; the world generator builds them and the
 * world check passes on seeds 1 to 5; the sim plays 10,000 ticks of scripted
 * input on the generated world (walking, sprinting, fighting, talking, taking
 * missions, driving, weapon keys, day and night) with nothing in its log; and
 * every mission stage has an engine-written instruction and a target on the
 * generated world; a car can drive into every garage. Lives in verify because the sim does not depend on worldgen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button, ECONOMY, Flag, NO_INPUT, Tile, type BuiltWorld, type GameSpec, type InputFrame } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { checkOpenWorldAll } from "@gen/worldgen/check/open";
import { Game } from "@gen/sim";
import { ID, missionTable } from "@gen/sim/open/missions/table";
import { roadNet, vehicleStats } from "@gen/sim/open/vehicles/index";
import { staticCheck } from "../static";
import { describeIssues, errors } from "../testkit";

const NAMES = ["open_saltmarrow", "open_sundered_vale"] as const;
/** Objectives that may have no single place: escape always, craft when it needs no station. */
const NO_TARGET_OK = new Set(["escape", "craft"]);

/** The garage drive-in uses a garage within this many tiles of the car (sim crime/vehicles.ts). */
const GARAGE_REACH = 3;

/** Garages a car cannot drive within GARAGE_REACH of, from the road network (tile flood fill of a car's footprint). */
function garagesOutOfReach(spec: GameSpec, world: BuiltWorld, seed: number): string[] {
  const g = new Game({ spec, world, seed, autostart: true });
  const a = world.areas.open!;
  const N = a.w;
  const car = (spec.vehicles ?? []).find((v) => v.kind === "car");
  if (!car) return [];
  const h = vehicleStats(spec, car.id)!.size / 2;
  const clear = (x: number, y: number) => {
    for (let yy = Math.floor(y + 0.5 - h); yy <= Math.floor(y + 0.5 + h); yy++) for (let xx = Math.floor(x + 0.5 - h); xx <= Math.floor(x + 0.5 + h); xx++) if (a.tiles[yy * N + xx] !== Tile.Empty) return false;
    return true;
  };
  const seen = new Uint8Array(N * N);
  const todo: number[] = [];
  for (const n of roadNet(g)!.nodes) {
    const x = Math.floor(n.x), y = Math.floor(n.y);
    if (clear(x, y) && !seen[y * N + x]) (seen[y * N + x] = 1), todo.push(y * N + x);
  }
  while (todo.length) {
    const i = todo.pop()!;
    const x = i % N, y = (i - x) / N;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy, j = ny * N + nx;
      if (nx < 2 || ny < 2 || nx >= N - 2 || ny >= N - 2 || seen[j] || !clear(nx, ny)) continue;
      seen[j] = 1;
      todo.push(j);
    }
  }
  const garages = new Set(spec.objects.filter((o) => o.type === "garage").map((o) => o.id));
  return a.spawns.filter((sp) => sp.kind === "object" && garages.has(sp.ref)).filter((sp) => {
    for (let y = Math.floor(sp.y - GARAGE_REACH); y <= sp.y + GARAGE_REACH; y++) for (let x = Math.floor(sp.x - GARAGE_REACH); x <= sp.x + GARAGE_REACH; x++) {
      if (seen[y * N + x] && (x + 0.5 - sp.x) ** 2 + (y + 0.5 - sp.y) ** 2 <= GARAGE_REACH ** 2) return false;
    }
    return true;
  }).map((sp) => `${sp.ref} at ${sp.x},${sp.y}`);
}

/** A point a few tiles along the shortest walkable path to (tx, ty) (breadth-first over tiles). */
function nextStep(g: Game, tx: number, ty: number): { x: number; y: number } {
  const a = g.area;
  const N = a.w;
  const start = Math.floor(g.player.y) * N + Math.floor(g.player.x);
  const goal = Math.floor(ty) * N + Math.floor(tx);
  const from = new Int32Array(N * a.h).fill(-1);
  from[start] = start;
  const q = [start];
  for (let k = 0; k < q.length && from[goal] < 0; k++) {
    const i = q[k]!;
    const x = i % N, y = (i - x) / N;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = (y + dy) * N + x + dx;
      if (x + dx < 0 || y + dy < 0 || x + dx >= N || y + dy >= a.h || from[j]! >= 0) continue;
      if (j !== goal && a.tiles[j] !== Tile.Empty) continue;
      from[j] = i;
      q.push(j);
    }
  }
  if (from[goal]! < 0) return { x: tx, y: ty };
  const path: number[] = [];
  for (let i = goal; i !== start; i = from[i]!) path.push(i);
  const i = path[Math.max(0, path.length - 3)] ?? goal;
  return { x: (i % N) + 0.5, y: Math.floor(i / N) + 0.5 };
}

/**
 * A restless player: answers every card, then cycles through walking to the
 * current target, fighting in circles, getting in and out of vehicles and
 * driving, weapon keys, and standing still. Deterministic in the tick.
 */
function scripted(g: Game, tick: number): InputFrame {
  const s = g.state;
  const every = (n: number) => tick % n === 0;
  switch (s.mode) {
    case "title": case "intro": return { ...NO_INPUT, ui: { type: "start" } };
    case "dialogue": return every(8) ? { ...NO_INPUT, ui: { type: "dialogue_advance" } } : NO_INPUT;
    case "offer": return { ...NO_INPUT, ui: { type: "accept" } };
    case "failed": return { ...NO_INPUT, ui: { type: "retry" } };
    case "menu": case "shop": case "levelup": return { ...NO_INPUT, ui: s.mode === "levelup" ? { type: "pick_upgrade", index: 0 } : s.mode === "menu" ? { type: "menu", menu: "" } : { type: "close" } };
    case "dead": return every(30) ? { ...NO_INPUT, ui: { type: "respawn" } } : NO_INPUT;
    default: break;
  }
  const phase = Math.floor(tick / 500) % 6;
  const ang = tick / 90;
  const circle = { moveX: Math.cos(ang), moveY: Math.sin(ang) };
  if (phase === 0) {
    const t = s.quests.find((q) => q.target)?.target ?? s.guide?.target;
    const p = g.player;
    if (t && t.area === g.area.id && !(p.flags & Flag.Driving)) {
      const w = nextStep(g, t.x, t.y);
      const dx = w.x - p.x, dy = w.y - p.y, d = Math.hypot(dx, dy) || 1;
      const far = Math.hypot(t.x - p.x, t.y - p.y);
      return { ...NO_INPUT, moveX: dx / d, moveY: dy / d, buttons: far < 3 && every(20) ? Button.Interact : 0 };
    }
    return { ...NO_INPUT, ...circle, buttons: every(20) ? Button.Interact : 0 };
  }
  if (phase === 1) return { ...NO_INPUT, ...circle, aimX: circle.moveX, aimY: circle.moveY, buttons: (every(6) ? Button.Attack : 0) | (every(45) ? Button.Secondary : 0) };
  if (phase === 2) return { ...NO_INPUT, moveX: Math.cos(ang / 4), moveY: Math.sin(ang / 4), buttons: tick % 500 < 40 && every(10) ? Button.Interact : 0 };
  if (phase === 3) return { ...NO_INPUT, moveX: Math.cos(ang / 3), moveY: Math.sin(ang / 3), buttons: (every(120) ? Button.Dash : 0) | (tick % 500 > 460 && every(10) ? Button.Interact : 0) };
  if (phase === 4) {
    const b = [Button.Next, Button.Prev, Button.Reload, Button.Item, Button.Special][Math.floor(tick / 12) % 5]!;
    return { ...NO_INPUT, buttons: tick % 12 < 2 ? b : 0, ...(every(100) ? { ui: { type: "menu", menu: "map" } } : {}) };
  }
  return NO_INPUT;
}

/** A place named twice in one line ("at Vance Garage in Vance Garage in Lamp Row"). */
const TWICE = /\b(?:in|at|on) (?:the )?([A-Z][\w'’ ]{2,}?) (?:in|at|on) (?:the )?\1(?![\w'’])/;

describe("open-world reference games end to end", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { warn = vi.spyOn(console, "warn").mockImplementation(() => {}); });
  afterEach(() => warn.mockRestore());

  for (const name of NAMES) {
    const spec = (): GameSpec => structuredClone(OPEN_FIXTURES[name]!);

    it(`${name}: static verification has no errors and applies no fixes`, () => {
      const { spec: out, issues } = staticCheck(spec());
      expect(errors(issues), describeIssues(issues)).toEqual([]);
      expect(issues.filter((i) => i.fixed), describeIssues(issues)).toEqual([]);
      expect(issues.filter((i) => i.severity === "warn"), describeIssues(issues)).toEqual([]);
      expect(out).toEqual(OPEN_FIXTURES[name]);
    });

    for (const seed of [1, 2, 3, 4, 5]) {
      it(`${name}, seed ${seed}: builds, passes the world check, and every mission stage is described and located`, () => {
        const s = spec();
        const world = buildWorld(s, seed);
        const rep = checkOpenWorldAll(s, world);
        expect(rep.issues.map((i) => `${i.kind}: ${i.what}`)).toEqual([]);
        expect(rep.ok).toBe(true);
        expect(garagesOutOfReach(s, world, seed)).toEqual([]);
        for (const r of missionTable(s, seed, world)) {
          expect(r.instruction, r.stage).toMatch(/^[A-Z].*[.!]$/);
          expect(r.instruction, r.stage).not.toMatch(ID);
          expect(r.instruction, r.stage).not.toMatch(TWICE);
          expect(r.fails, r.stage).not.toMatch(ID);
          if (!NO_TARGET_OK.has(r.type)) expect(r.target, `${r.stage} (${r.type}): ${r.instruction}`).not.toBe("");
        }
        // The opening guide line on the generated world: one place, named once.
        const g = new Game({ spec: s, world, seed, autostart: true });
        g.step({ ...NO_INPUT, ui: { type: "start" } });
        for (let t = 0; t < 5; t++) g.step(NO_INPUT);
        expect(g.state.guide?.instruction ?? "").toMatch(/^[A-Z].*[.!]$/);
        expect(g.state.guide?.instruction ?? "").not.toMatch(TWICE);
        expect(warn).not.toHaveBeenCalled();
      });
    }

    if (name === "open_saltmarrow") {
      for (const seed of [1, 2]) {
        it(`${name}, seed ${seed}: the first mission on the generated world: the card names Pier Four, the theft is a star, the delivery pays without a garage fee`, () => {
          const s = spec();
          const world = buildWorld(s, seed);
          const g = new Game({ spec: s, world, seed, autostart: true });
          g.step({ ...NO_INPUT, ui: { type: "start" } });
          for (let t = 0; t < 5; t++) g.step(NO_INPUT);
          const rook = g.state.entities.find((e) => e.kind === "npc" && e.ref === "rook_tamsin")!;
          g.inject({ pos: { x: rook.x, y: rook.y + 1.2 } });
          for (let i = 0; i < 400 && g.state.mode !== "offer"; i++) {
            g.step(g.state.mode === "dialogue" ? (i % 4 ? NO_INPUT : { ...NO_INPUT, ui: { type: "dialogue_advance" } }) : i % 4 ? NO_INPUT : { ...NO_INPUT, buttons: Button.Interact });
          }
          expect(g.state.mode).toBe("offer");
          const first = g.state.open!.offer!.first;
          expect(first).toBe("Steal the Courier Van at Pier Four in Harbor Row.");
          g.step({ ...NO_INPUT, ui: { type: "accept" } });
          for (let t = 0; t < 3; t++) g.step(NO_INPUT);
          const view = g.state.quests.find((q) => q.id === "m1_wheels")!;
          expect(view.instruction).toBe(first);
          // Nobody about: no law member, no pedestrian. The law watches the van all the same.
          const van = g.state.entities.find((e) => e.id === view.target!.entity)!;
          const ent = (g as unknown as { d: { state: { entities: { kind: string; alive: boolean }[] } }; remove(e: unknown): void });
          for (const e of [...ent.d.state.entities]) if ((e.kind === "enemy" || e.kind === "ped") && e.alive) ent.remove(e);
          g.inject({ pos: { x: van.x + 2.2, y: van.y } });
          for (let t = 0; t < 3; t++) g.step(NO_INPUT);
          g.step({ ...NO_INPUT, buttons: Button.Interact });
          for (let t = 0; t < 120; t++) g.step(NO_INPUT);
          expect(g.state.open!.vehicle?.ref).toBe("courier_van");
          expect(g.state.open!.wanted!.level).toBe(1);
          g.drainEvents();
          // Bring it in damaged, from 12 tiles out, a little each tick.
          const v = (g as unknown as { get(id: number): { x: number; y: number; vx: number; vy: number; hp: number; maxHp: number } }).get(van.id)!;
          v.hp = Math.round(v.maxHp / 2);
          const garage = world.areas.open!.spawns.find((sp) => sp.kind === "object" && sp.ref === "rooks_bay")!;
          const before = g.state.open!.money;
          for (let i = 0; i <= 60; i++) {
            v.x = g.player.x = garage.x + 12 - (12 * i) / 60;
            v.y = g.player.y = garage.y;
            v.vx = v.vy = 0;
            g.step(NO_INPUT);
          }
          for (let t = 0; t < 30; t++) g.step(NO_INPUT);
          const ev = g.drainEvents();
          // The Wheels pays reward tier 2.
          const pay = ECONOMY.reward[2]!;
          expect(ev.find((e) => e.t === "mission" && e.state === "passed")).toMatchObject({ reward: pay });
          expect(ev.filter((e) => e.t === "money").map((e) => (e as { n: number }).n)).toEqual([pay]);
          expect(g.state.open!.money).toBe(before + pay);
          expect(warn).not.toHaveBeenCalled();
        });
      }
    }

    it(`${name}: 10,000 ticks of scripted play on the generated world log nothing`, () => {
      const s = spec();
      const g = new Game({ spec: s, world: buildWorld(s, 1), seed: 1, autostart: true });
      const modes = new Set<string>();
      for (let t = 0; t < 10_000; t++) {
        if (t === 5_000) g.inject({ hour: 21 });
        g.step(scripted(g, t));
        g.drainEvents();
        modes.add(g.state.mode);
      }
      expect(warn.mock.calls.map((c: unknown[]) => String(c[0]))).toEqual([]);
      expect(g.state.open, "still an open world").toBeDefined();
      // The script reached the world, not only the title.
      expect(modes.has("playing")).toBe(true);
      // It took the first mission at its giver.
      expect(modes.has("offer")).toBe(true);
      expect(g.state.quests.some((q) => g.d.quests.find((x) => x.id === q.id)?.state === "active")).toBe(true);
    }, 60_000);
  }
});
