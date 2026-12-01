/**
 * A scripted stand-in for the simulation: deterministic EntityViews and
 * SimEvents as functions of time, so every renderer feature can be seen and
 * screenshotted before @gen/sim lands. It is not a game; nothing collides.
 */
import { Flag, Tile, type Anim, type Area, type EntityKind, type EntityView, type SimEvent, type SimState, type Telegraph } from "@gen/spec";

const DT = 1 / 60;

function ent(id: number, kind: EntityKind, ref: string, x: number, y: number, o: Partial<EntityView> = {}): EntityView {
  return {
    id, kind, ref, x, y, z: 0, vx: 0, vy: 0, w: 0.7, h: 1.5, facing: 1, dir: 0, anim: "idle", animT: 0,
    hp: 30, maxHp: 30, flags: 0, hurtT: 999, scale: 1, telegraphs: [], variant: "", light: 0, ...o,
  };
}

export class ScriptedSim {
  readonly state: SimState;
  private events: SimEvent[] = [];
  private t = 0;
  private tick = 0;
  private ents = new Map<number, EntityView>();
  private nextId = 100;
  private respawn: { at: number; e: EntityView }[] = [];
  private shots: { e: EntityView; until: number }[] = [];
  private airborne = false;
  private lastStep = 0;
  private side: boolean;
  private start: { x: number; y: number };

  constructor(private area: Area) {
    this.side = area.view === "side";
    this.start = area.anchors.start ?? Object.values(area.anchors)[0] ?? { x: 4, y: 4 };
    this.state = {
      tick: 0, mode: "playing", areaId: area.id, roomId: area.rooms[0]?.id ?? "", entities: [],
      player: {
        entity: 1, hp: 80, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "watch_blade", secondary: "", special: "" },
        cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 20, upgrades: {}, quickItem: "",
      },
      quests: [], dialogue: null, draft: [], shop: null, boss: null,
      camera: { x: this.start.x, y: this.start.y, bounds: { x: 0, y: 0, w: area.w, h: area.h } },
      flags: {}, vars: {}, wave: null, lighting: area.lighting, weather: area.weather, music: "explore", timeScale: 1,
      stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
      timeLeft: -1,
    guide: null,
    };
    this.populate();
  }

  /** Topmost standing surface in a column, scanning down from `fromY`. */
  surface(x: number, fromY = 0): number {
    const cx = Math.max(0, Math.min(this.area.w - 1, Math.floor(x)));
    for (let y = Math.max(0, Math.floor(fromY)); y < this.area.h; y++) {
      const t = this.area.tiles[y * this.area.w + cx];
      if (t === Tile.Solid || t === Tile.OneWay || t === Tile.Breakable) return y;
    }
    return this.area.h;
  }

  private add(e: EntityView): EntityView {
    this.ents.set(e.id, e);
    return e;
  }

  private populate(): void {
    const s = this.start;
    this.add(ent(1, "player", "player", s.x, s.y, { flags: Flag.Grounded, hp: 80, maxHp: 100 }));
    const near = (dx: number, dy = 0) => (this.side ? { x: s.x + dx, y: this.surface(s.x + dx, 6) } : { x: s.x + dx, y: s.y + dy });
    const enemy = (ref: string, dx: number, dy: number, o: Partial<EntityView> = {}) => {
      const p = near(dx, dy);
      return this.add(ent(this.nextId++, "enemy", ref, p.x, p.y, { flags: Flag.Hostile | Flag.Grounded, hp: 30, maxHp: 30, ...o }));
    };
    // Generator-placed objects, NPCs and pickups appear as they would in the sim.
    let oid = 200;
    for (const sp of this.area.spawns) {
      if (sp.kind === "enemy" || sp.kind === "boss" || sp.dormant) continue;
      const ref = sp.kind === "object" ? sp.objectType ?? sp.ref : sp.kind === "pickup" ? sp.props?.item ?? sp.ref : sp.ref;
      const anim = sp.kind === "object" ? (/torch|checkpoint|campfire/.test(ref) ? "on" : /chest|door/.test(ref) ? "closed" : "idle") : "idle";
      this.add(ent(oid++, sp.kind, ref, sp.x, sp.y, { anim, w: sp.props?.w ?? (sp.kind === "object" ? 1 : 0.7), h: sp.props?.h ?? (sp.kind === "object" ? 1 : 1.5), flags: sp.kind === "npc" ? Flag.Grounded : 0 }));
    }
    const bossAt = this.area.anchors.boss;
    if (this.area.id === "summit" || bossAt) {
      const bx = bossAt?.x ?? 23, by = bossAt?.y ?? 17;
      this.bossHome = bx;
      this.add(ent(50, "boss", "rime_warden", bx, by, { w: 2, h: 3, flags: Flag.Hostile | Flag.Grounded, hp: 600, maxHp: 900, scale: 1.2 }));
      enemy("frost_wisp", 14, -3, { flags: Flag.Hostile | Flag.Flying });
    } else {
      enemy("frost_mite", 7, 0);
      enemy("frost_mite", 11, 1, { hp: 12 });
      enemy("snow_bat", 9, -2, { flags: Flag.Hostile | Flag.Flying });
      enemy("rime_boar", 15, 2, { flags: Flag.Hostile | Flag.Grounded | Flag.Elite, hp: 50, maxHp: 80 });
      enemy("icicle_imp", 20, -1);
      const npc = near(-2, -3);
      this.add(ent(60, "npc", "old_tamsin", npc.x, npc.y, { flags: Flag.Grounded }));
      const chest = near(4, -3);
      this.add(ent(61, "object", "chest", chest.x, chest.y, { anim: "closed", w: 1, h: 1, flags: Flag.Interactable }));
      const torch = near(-4, 3);
      this.add(ent(62, "object", "torch", torch.x, torch.y, { anim: "on", w: 1, h: 1 }));
    }
    for (const [i, ref] of ["ember_shard", "coin", "heart"].entries()) {
      const p = near(3 + i * 1.4, 2);
      this.add(ent(70 + i, "pickup", ref, p.x, p.y - (this.side ? 0.2 : 0), { w: 0.5, h: 0.5 }));
    }
    const pool = near(13, 4);
    this.add(ent(80, "zone", "pool", pool.x, pool.y, { variant: "pool_fire", w: 3, h: 3 }));
  }

  step(): void {
    this.tick++;
    this.t += DT;
    const t = this.t;
    const p = this.ents.get(1)!;
    const prevX = p.x, prevY = p.y;
    // Player path.
    if (this.side) {
      const span = Math.min(this.area.w - 10, 40);
      const phase = (t * 4.5) % (span * 2);
      const x = this.start.x + (phase < span ? phase : span * 2 - phase);
      const facing = phase < span ? 1 : -1;
      const ground = this.surface(x, 4);
      const jt = t % 2.4;
      const jumping = jt < 0.75;
      const h = jumping ? Math.sin((jt / 0.75) * Math.PI) * 2.8 : 0;
      p.x = x;
      p.y = ground - h;
      p.facing = facing;
      p.vx = 4.5 * facing;
      p.vy = (p.y - prevY) / DT;
      const air = h > 0.02;
      if (air && !this.airborne) this.events.push({ t: "move_fx", fx: "jump", id: 1, x: p.x, y: ground });
      if (!air && this.airborne) this.events.push({ t: "move_fx", fx: "land", id: 1, x: p.x, y: p.y });
      this.airborne = air;
      p.flags = air ? 0 : Flag.Grounded;
      p.anim = air ? (p.vy < 0 ? "jump" : "fall") : "move";
    } else {
      const a = t * 0.55;
      p.x = this.start.x + Math.sin(a) * 6 + Math.sin(a * 2.3) * 1.5;
      p.y = this.start.y + Math.cos(a * 0.8) * 3;
      p.vx = (p.x - prevX) / DT;
      p.vy = (p.y - prevY) / DT;
      p.facing = p.vx >= 0 ? 1 : -1;
      p.dir = Math.atan2(p.vy, p.vx);
      p.anim = "move";
      p.flags = 0;
    }
    if (!this.airborne && t - this.lastStep > 0.28) {
      this.lastStep = t;
      this.events.push({ t: "move_fx", fx: "step", id: 1, x: p.x, y: p.y });
    }
    // Attacks.
    const at = t % 1.4;
    if (at < DT) {
      const combo = Math.floor(t / 1.4) % 3;
      const dir = this.side ? (p.facing > 0 ? 0 : Math.PI) : p.dir;
      this.events.push({ t: "attack", id: 1, weapon: "watch_blade", kind: "melee_swing", x: p.x, y: p.y, dir, combo });
      for (const e of this.ents.values()) {
        if (e.kind !== "enemy" && e.kind !== "boss") continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) > 3.2) continue;
        const dmg = 8 + (combo === 2 ? 10 : 0);
        e.hp -= dmg;
        e.hurtT = 0;
        const killed = e.hp <= 0;
        this.events.push({ t: "hit", target: e.id, source: 1, dmg, x: e.x, y: e.y - 0.7, crit: combo === 2, element: combo === 2 ? "fire" : "none", killed });
        if (killed && e.kind === "enemy") {
          this.events.push({ t: "death", id: e.id, kind: e.kind, ref: e.ref, x: e.x, y: e.y });
          this.ents.delete(e.id);
          this.respawn.push({ at: t + 3, e: { ...e, hp: e.maxHp, hurtT: 999 } });
        }
      }
    }
    if (at > 0.25 && at < 0.25 + DT && Math.floor(t / 1.4) % 2 === 1) {
      // Player fires an ember.
      const dir = this.side ? (p.facing > 0 ? 0 : Math.PI) : p.dir;
      this.shoot(1, p.x, p.y - 0.8, dir, "fire", false);
    }
    for (const r of this.respawn.filter((r) => r.at <= t)) {
      this.ents.set(r.e.id, r.e);
      r.e.anim = "spawn";
      r.e.animT = 0;
      this.events.push({ t: "spawn", id: r.e.id, kind: r.e.kind, ref: r.e.ref, x: r.e.x, y: r.e.y });
    }
    this.respawn = this.respawn.filter((r) => r.at > t);

    // Enemies.
    let k = 0;
    for (const e of this.ents.values()) {
      e.animT++;
      if (e.hurtT < 999) e.hurtT++;
      if (e.kind === "player") continue;
      if (e.kind === "enemy") {
        k++;
        const base = e.id * 1.7;
        const flying = (e.flags & Flag.Flying) !== 0;
        const ox = Math.sin(t * 0.9 + base) * 1.8;
        const hx = this.homeX(e);
        e.x = hx + ox;
        e.vx = Math.cos(t * 0.9 + base) * 1.6;
        e.facing = e.vx >= 0 ? 1 : -1;
        if (this.side) e.y = flying ? this.surface(e.x, 4) - 3.5 + Math.sin(t * 2 + base) * 0.6 : this.surface(e.x, 4);
        else if (flying) e.z = 1.2 + Math.sin(t * 2 + base) * 0.4;
        const tellPhase = (t + base) % 3;
        if (e.anim === "spawn" && e.animT < 20) continue;
        if (!flying && k % 2 === 0 && tellPhase < 0.8) {
          e.anim = "tell";
          const dir = Math.atan2(p.y - e.y, p.x - e.x);
          e.telegraphs = [{ shape: "line", x: e.x, y: e.y - (this.side ? 0.5 : 0), r: 5, w: 0.9, dir: this.side ? (p.x > e.x ? 0 : Math.PI) : dir, t: tellPhase / 0.8 }];
        } else {
          e.telegraphs = [];
          e.anim = e.hurtT < 12 ? "hurt" : "move";
        }
        if (e.ref === "icicle_imp" && Math.abs(((t + 0.3) % 1.1)) < DT) this.shoot(e.id, e.x, e.y - 0.8, Math.atan2(p.y - e.y, p.x - e.x), "ice", true);
      } else if (e.kind === "boss") {
        this.bossStep(e, t);
      } else if (e.kind === "npc") {
        e.flags = Math.hypot(e.x - p.x, e.y - p.y) < 4 ? Flag.Interactable | Flag.Grounded : Flag.Grounded;
      }
    }
    // Projectiles.
    for (const s of this.shots) {
      s.e.x += s.e.vx * DT;
      s.e.y += s.e.vy * DT;
      if (t > s.until) {
        this.ents.delete(s.e.id);
        this.events.push({ t: "hit", target: 0, source: s.e.id, dmg: 0, x: s.e.x, y: s.e.y, crit: false, element: s.e.variant, killed: false });
      }
    }
    this.shots = this.shots.filter((s) => t <= s.until);
    // Periodic explosion and a player hurt now and then.
    if (t % 4.2 < DT && t > 1) {
      const ex = p.x + (this.side ? 6 : 4), ey = this.side ? this.surface(p.x + 6, 4) - 0.5 : p.y + 2;
      this.events.push({ t: "explosion", x: ex, y: ey, r: 2, element: "fire" });
    }
    if (t % 6.5 < DT && t > 2) {
      p.hurtT = 0;
      p.flags |= Flag.Invulnerable;
      this.events.push({ t: "player_hurt", dmg: 12, x: p.x, y: p.y - 0.8 });
    }
    if (p.hurtT < 999) p.hurtT++;
    if (p.hurtT > 60) p.flags &= ~Flag.Invulnerable;
    p.animT++;

    const st = this.state;
    st.tick = this.tick;
    st.entities = [...this.ents.values()];
    const room = this.area.rooms.find((r) => p.x >= r.rect.x && p.y >= r.rect.y && p.x < r.rect.x + r.rect.w && p.y < r.rect.y + r.rect.h);
    st.roomId = room?.id ?? "";
    st.camera.x = p.x;
    st.camera.y = p.y;
    st.camera.bounds = room?.lock ? room.rect : { x: 0, y: 0, w: this.area.w, h: this.area.h };
    const boss = this.ents.get(50);
    st.boss = boss ? { ref: boss.ref, name: "The Rime Warden", title: "Keeper of the Long Night", hp: boss.hp, maxHp: boss.maxHp, phase: 0, phases: 2 } : null;
  }

  private bossHome = 23;
  private homes = new Map<number, number>();
  private homeX(e: EntityView): number {
    let h = this.homes.get(e.id);
    if (h === undefined) {
      h = e.x;
      this.homes.set(e.id, h);
    }
    return h;
  }

  private shoot(owner: number, x: number, y: number, dir: number, variant: string, hostile: boolean): void {
    const sp = 11;
    const e = ent(this.nextId++, "projectile", owner === 1 ? "ember_shot" : "icicle_imp", x, y, {
      vx: Math.cos(dir) * sp, vy: Math.sin(dir) * sp, dir, variant, w: 0.4, h: 0.4, flags: hostile ? Flag.Hostile : 0,
    });
    if (!this.side) e.z = 0.6;
    this.ents.set(e.id, e);
    this.shots.push({ e, until: this.t + 1.2 });
    this.events.push({ t: "shoot", id: owner, variant, x, y, dir });
  }

  private bossStep(b: EntityView, t: number): void {
    const p = this.ents.get(1)!;
    b.facing = p.x > b.x ? 1 : -1;
    const cyc = t % 10;
    const tg: Telegraph[] = [];
    const prog = (a: number, d: number) => Math.min(1, (cyc - a) / d);
    if (cyc < 2) {
      b.anim = "tell";
      tg.push({ shape: "cone", x: b.x, y: b.y - 1.5, r: 6, w: 0.6, dir: b.facing > 0 ? 0 : Math.PI, t: prog(0, 2) });
    } else if (cyc < 4) {
      b.anim = "tell";
      for (let i = 0; i < 3; i++) {
        const x = b.x - 12 + i * 12;
        tg.push({ shape: "circle", x, y: this.side ? this.surface(x, b.y - 4) : b.y + 3, r: 1.6, w: 0, dir: 0, t: prog(2, 2) });
      }
    } else if (cyc < 6) {
      b.anim = "tell";
      tg.push({ shape: "ring", x: b.x, y: b.y, r: 5, w: 1.2, dir: 0, t: prog(4, 2) });
    } else if (cyc < 8) {
      b.anim = "tell";
      tg.push({ shape: "line", x: b.x, y: b.y - 1, r: 16, w: 1.4, dir: b.facing > 0 ? 0 : Math.PI, t: prog(6, 2) });
      tg.push({ shape: "rect", x: b.x - 8, y: b.y - 7, r: 6, w: 1.2, dir: Math.PI / 2, t: prog(6, 2) });
    } else {
      b.anim = "idle";
      if (cyc - 8 < DT) {
        this.events.push({ t: "shake", amount: 2 });
        this.events.push({ t: "explosion", x: b.x + b.facing * 4, y: b.y - 0.5, r: 2.5, element: "ice" });
      }
    }
    b.telegraphs = tg;
    b.x = this.bossHome + Math.sin(t * 0.3) * 4;
    if (this.side) b.y = this.surface(b.x, b.y - 4);
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Fast-forward without rendering (events are discarded). */
  advance(seconds: number): void {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) this.step();
    this.events = [];
  }
}

export type { Anim };
