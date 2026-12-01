/**
 * A scripted open-world SimState for the 3D harness, standing in for the sim's
 * open core (S1) and vehicles (S2) until they land: a clock (fixed or sweeping
 * through the day), traffic following the road graph in the right-hand lane,
 * pedestrians on the sidewalks, the player on foot or driving a route with a
 * siren car in pursuit, and for games with blocks a few edits, mining hits
 * and a build ghost. It never reads the renderer; the renderer only reads it.
 */
import { Flag, VEHICLE, type Area, type BuiltWorld, type EntityView, type GameSpec, type OpenView, type SimEvent, type SimState } from "@gen/spec";

export interface MockOpts {
  hour: number;
  /** Advance the clock this many hours per real second (0 = fixed). */
  sweep: number;
  drive: boolean;
  /** A siren car follows the player. */
  chase: boolean;
  /** Survival: show edits, mining and the build ghost. */
  build: boolean;
  seed: number;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Mover {
  e: EntityView;
  /** Current edge and direction along it. */
  edge: number;
  fwd: boolean;
  t: number;
  speed: number;
  lane: number;
  ped: boolean;
}

const ent = (id: number, kind: EntityView["kind"], ref: string, x: number, y: number, extra: Partial<EntityView> = {}): EntityView => ({
  id, kind, ref, x, y, z: 0, vx: 0, vy: 0, w: 0.8, h: 0.8, facing: 1, dir: 0, anim: "idle", animT: 0, hp: 10, maxHp: 10,
  flags: 0, hurtT: -1, scale: 1, telegraphs: [], variant: "", light: 0, ...extra,
});

export class MockOpenSim {
  state: SimState;
  private area: Area;
  private movers: Mover[] = [];
  private player!: EntityView;
  private car: Mover | null = null;
  private chaser: Mover | null = null;
  private trail: { x: number; y: number; dir: number }[] = [];
  private events: SimEvent[] = [];
  private r: () => number;
  private hour: number;
  private tick = 0;
  private adj: number[][] = [];
  private home = { x: 0, y: 0 };

  constructor(private spec: GameSpec, private world: BuiltWorld, private o: MockOpts) {
    this.area = world.areas[world.startArea]!;
    this.r = rng(o.seed);
    this.hour = o.hour;
    const a = this.area, roads = a.open!.roads;
    this.adj = roads.nodes.map(() => []);
    roads.edges.forEach((e, i) => {
      if (e.kind === "street" || e.kind === "avenue") {
        this.adj[e.a]!.push(i);
        this.adj[e.b]!.push(i);
      }
    });
    const start = a.anchors.start ?? { x: a.w / 2, y: a.h / 2 };
    this.home = start;
    let id = 1;
    this.player = ent(id++, "player", "player", start.x, start.y, { w: 0.7, h: 0.7, hp: 100, maxHp: 100, flags: Flag.Grounded });
    const entities: EntityView[] = [this.player];
    // Parked vehicles near the start.
    for (const s of a.spawns) if (s.kind === "vehicle" && Math.hypot(s.x - start.x, s.y - start.y) < 90) entities.push(ent(id++, "vehicle", s.ref, s.x, s.y, { dir: s.props?.dir ?? 0, flags: s.props?.owned ? Flag.Owned : 0, hp: 200, maxHp: 200 }));
    const traffic = (spec.vehicles ?? []).filter((v) => (v.traffic ?? 0) > 0 && v.kind !== "boat");
    const streets = roads.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.kind === "street" || e.kind === "avenue");
    const nearEdges = streets.filter(({ e }) => {
      const n = roads.nodes[e.a]!;
      return Math.hypot(n.x - start.x, n.y - start.y) < 70;
    });
    const pool = nearEdges.length ? nearEdges : streets;
    if (pool.length && traffic.length) {
      for (let k = 0; k < 14; k++) {
        const { e, i } = pool[Math.floor(this.r() * pool.length)]!;
        const v = traffic[k % traffic.length]!;
        const m: Mover = { e: ent(id++, "vehicle", v.id, 0, 0, { flags: Flag.Driving, hp: 200, maxHp: 200 }), edge: i, fwd: this.r() < 0.5, t: this.r(), speed: 7 + this.r() * 3, lane: e.w / 4, ped: false };
        this.movers.push(m);
        entities.push(m.e);
      }
      const peds = spec.peds ?? [];
      for (let k = 0; peds.length && k < 22; k++) {
        const { e, i } = pool[Math.floor(this.r() * pool.length)]!;
        const p = peds[k % peds.length]!;
        const m: Mover = { e: ent(id++, "ped", p.id, 0, 0, { anim: "move" }), edge: i, fwd: this.r() < 0.5, t: this.r(), speed: 1.2 + this.r() * 0.6, lane: e.w / 2 + 0.6 + this.r() * 0.6, ped: true };
        this.movers.push(m);
        entities.push(m.e);
      }
      if (o.drive) {
        const veh = spec.vehicles?.find((v) => v.kind === "fast_car") ?? traffic[0]!;
        const { e, i } = nearEdges[0] ?? pool[0]!;
        this.car = { e: ent(id++, "vehicle", veh.id, 0, 0, { flags: Flag.Driving | Flag.Owned, hp: 300, maxHp: 300 }), edge: i, fwd: true, t: 0.2, speed: 12, lane: e.w / 4, ped: false };
        entities.push(this.car.e);
        this.player.flags |= Flag.Driving;
        if (o.chase) {
          const cop = spec.vehicles?.find((v) => v.siren) ?? veh;
          this.chaser = { e: ent(id++, "vehicle", cop.id, 0, 0, { flags: Flag.Driving | Flag.Siren | Flag.Pursuing, hp: 300, maxHp: 300 }), edge: i, fwd: true, t: 0, speed: 12, lane: e.w / 4, ped: false };
          entities.push(this.chaser.e);
        }
      }
    }
    if (o.chase && !o.drive) {
      // On foot: a parked cruiser with its lights going near the start.
      const cop = spec.vehicles?.find((v) => v.siren);
      if (cop) entities.push(ent(id++, "vehicle", cop.id, start.x + 5, start.y + 3, { dir: Math.PI, flags: Flag.Siren }));
    }
    this.state = this.makeState(entities);
    for (const m of this.movers) this.place(m, 0);
    if (this.car) this.place(this.car, 0);
    if (this.chaser) this.place(this.chaser, 0);
  }

  private makeState(entities: EntityView[]): SimState {
    const open: OpenView = {
      region: this.area.regionId,
      clock: this.clock(),
      wanted: this.o.chase ? { level: 2, max: 5, heat: 0.4, searching: false, escape: 0, search: null } : null,
      vehicle: null,
      arsenal: null,
      build: null,
      recipes: [],
      menu: null,
      markers: [],
      waypoint: null,
      explored: "",
      edits: { rev: 0, cells: [] },
      offer: null,
      failed: null,
      money: 120,
      rep: {},
    };
    return {
      tick: 0, mode: "playing", areaId: this.area.id, roomId: "", entities,
      player: { entity: this.player.id, hp: 100, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" }, cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: {}, quickItem: "" },
      quests: [], dialogue: null, draft: [], shop: null, boss: null,
      camera: { x: this.player.x, y: this.player.y, bounds: null },
      flags: {}, vars: {}, wave: null, lighting: "day", weather: "none", music: "", timeScale: 1,
      stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
      timeLeft: -1, guide: null, open,
    };
  }

  private clock(): OpenView["clock"] {
    const h = ((this.hour % 24) + 24) % 24;
    const phase = h < 5 ? "night" : h < 7 ? "dawn" : h < 18 ? "day" : h < 20 ? "dusk" : "night";
    return { hour: h, day: 1, phase, sun: Math.max(0, Math.sin(((h - 6) / 12) * Math.PI)) };
  }

  /** Place a mover on its edge at t, in its lane (right-hand traffic), and update its view. */
  private place(m: Mover, dt: number): void {
    const roads = this.area.open!.roads;
    const e = roads.edges[m.edge]!;
    const a = roads.nodes[m.fwd ? e.a : e.b]!, b = roads.nodes[m.fwd ? e.b : e.a]!;
    const len = Math.max(0.01, Math.hypot(b.x - a.x, b.y - a.y));
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    // Right of the direction of travel: (-uy, ux) is to the right in screen terms (y down).
    const rx = -uy, ry = ux;
    const x = a.x + (b.x - a.x) * m.t + rx * m.lane, y = a.y + (b.y - a.y) * m.t + ry * m.lane;
    const v = m.e;
    v.vx = dt > 0 ? (x - v.x) / dt : ux * m.speed;
    v.vy = dt > 0 ? (y - v.y) / dt : uy * m.speed;
    v.x = x;
    v.y = y;
    v.dir = Math.atan2(uy, ux);
    v.facing = ux < 0 ? -1 : 1;
    if (m.ped) {
      v.anim = "move";
      v.animT++;
    }
  }

  private advance(m: Mover, dt: number): void {
    const roads = this.area.open!.roads;
    const e = roads.edges[m.edge]!;
    const len = Math.max(1, Math.hypot(roads.nodes[e.b]!.x - roads.nodes[e.a]!.x, roads.nodes[e.b]!.y - roads.nodes[e.a]!.y));
    m.t += (m.speed * dt) / len;
    if (m.t >= 1) {
      const node = m.fwd ? e.b : e.a;
      const opts = (this.adj[node] ?? []).filter((i) => i !== m.edge);
      // Peds turn back at the end of the block now and then; cars pick a turn.
      const next = opts.length && !(m.ped && this.r() < 0.3) ? opts[Math.floor(this.r() * opts.length)]! : m.edge;
      if (next === m.edge) m.fwd = !m.fwd;
      else {
        const ne = roads.edges[next]!;
        m.edge = next;
        m.fwd = ne.a === node;
        if (!m.ped) m.lane = ne.w / 4;
      }
      m.t = 0;
    }
    this.place(m, dt);
  }

  step(): void {
    const dt = 1 / 60;
    this.tick++;
    this.hour += this.o.sweep * dt;
    const s = this.state;
    s.tick = this.tick;
    for (const m of this.movers) this.advance(m, dt);
    if (this.car) {
      this.advance(this.car, dt);
      this.player.x = this.car.e.x;
      this.player.y = this.car.e.y;
      this.trail.push({ x: this.car.e.x, y: this.car.e.y, dir: this.car.e.dir });
      if (this.trail.length > 600) this.trail.shift();
      if (this.chaser) {
        // The cruiser follows the player's own path about a second and a half behind.
        const p = this.trail[Math.max(0, this.trail.length - 90)]!;
        const c = this.chaser.e;
        c.vx = (p.x - c.x) * 60;
        c.vy = (p.y - c.y) * 60;
        c.x = p.x;
        c.y = p.y;
        c.dir = p.dir;
      }
      const sp = Math.hypot(this.car.e.vx, this.car.e.vy);
      s.open!.vehicle = { entity: this.car.e.id, ref: this.car.e.ref, name: this.car.e.ref, kind: "fast_car", hp: 300, maxHp: 300, speed: sp, maxSpeed: VEHICLE.topSpeed[4], owned: true, weapon: "" };
    } else {
      // On foot: an easy stroll around the start.
      const a = this.tick / 60 * 0.25;
      const x = this.home.x + Math.cos(a) * 3, y = this.home.y + Math.sin(a) * 2 + 1;
      this.player.vx = (x - this.player.x) * 60;
      this.player.vy = (y - this.player.y) * 60;
      this.player.x = x;
      this.player.y = y;
      this.player.anim = "move";
      this.player.animT++;
      this.player.facing = this.player.vx < 0 ? -1 : 1;
    }
    s.camera = { x: this.player.x, y: this.player.y, bounds: null };
    s.open!.clock = this.clock();
    if (this.o.build && this.spec.blocks?.length) this.survival();
  }

  /** Survival extras: a ring of mined and placed blocks, mining hits and the build ghost. */
  private survival(): void {
    const s = this.state, a = this.area;
    const blocks = this.world.blocks ?? [];
    const hx = Math.round(this.home.x), hy = Math.round(this.home.y);
    if (this.tick === 1) {
      const cells: number[] = [];
      // Clear a few natural blocks nearby (mined) and build a short cobble wall.
      let n = 0;
      for (let r = 4; r < 20 && n < 6; r++)
        for (let k = 0; k < 16 && n < 6; k++) {
          const x = Math.round(hx + Math.cos(k) * r), y = Math.round(hy + Math.sin(k) * r);
          const i = y * a.w + x;
          if (a.open!.block[i]) {
            cells.push(i, 0, 0);
            n++;
          }
        }
      const cobble = blocks.indexOf("cobble_wall");
      if (cobble > 0) for (let k = 0; k < 4; k++) cells.push((hy + 3) * a.w + hx - 6 + k, 1, cobble);
      const torch = blocks.indexOf("torch");
      if (torch > 0) cells.push((hy + 2) * a.w + hx + 4, 0, torch);
      s.open!.edits = { rev: 1, cells };
    }
    // Hit the nearest rock or tree every half second, cycling progress.
    if (this.tick % 30 === 0) {
      let best = -1, bd = 1e9;
      for (let y = hy - 12; y <= hy + 12; y++)
        for (let x = hx - 12; x <= hx + 12; x++) {
          const i = y * a.w + x;
          const b = a.open!.block[i] ?? 0;
          if (!b || s.open!.edits.cells.some((c, k) => k % 3 === 0 && c === i)) continue;
          const d = (x - hx) ** 2 + (y - hy) ** 2;
          if (d < bd) (bd = d), (best = i);
        }
      if (best >= 0) this.events.push({ t: "block", state: "hit", block: blocks[a.open!.block[best]!] ?? "", x: best % a.w, y: Math.floor(best / a.w), progress: ((this.tick / 30) % 4) / 4 });
    }
    const plank = this.spec.blocks!.find((b) => b.kind === "built");
    if (plank) {
      const gx = Math.round(this.player.x + 2), gy = Math.round(this.player.y);
      const ok = a.tiles[gy * a.w + gx] === 0;
      s.open!.build = { item: plank.item || plank.id, block: plank.id, x: gx, y: gy, ok, why: ok ? "" : "Something is in the way" };
    }
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}
