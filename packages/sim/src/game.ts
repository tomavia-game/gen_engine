import {
  Button, DT, Flag, NO_INPUT, SIDE, SIM_PRESS_ENDS, TOP, XP, handlingOf, sideEnvelope, sideHandlingOf, topHandlingOf, type Area, type BuiltWorld, type FlatImpactFeel,
  type GameSpec, type Handling, type InputFrame, type Injection, type SideHandling, type Sim, type SimEvent, type SimOptions, type SimState, type TopHandling,
} from "@gen/spec";
import type { GameData, PlayerData, WeaponSlot } from "./data";
import { makeEntity, setFlag, Team, type Entity } from "./entity";
import { FEEL } from "./feel";
import { nextRandom } from "./rng";
import { computeMods, playerMaxHp, playerMoveSpeed, weaponStats, type Mods, type WeaponStats } from "./stats";
import { Grid, MASK } from "./world/grid";
import { Spatial } from "./world/spatial";
import { loadArea, roomAt } from "./area";
import { updatePlayer } from "./player/controller";
import { updateWeapons, equipSlots } from "./combat/weapons";
import { updateProjectile } from "./combat/projectiles";
import { updateZone } from "./combat/zones";
import { tickStatus } from "./combat/elements";
import { contactDamage } from "./combat/damage";
import { updateEnemy } from "./ai/kernel";
import { rebalanceBosses, updateBoss } from "./boss/machine";
import { updateObject, updatePlatform } from "./objects";
import { updateRooms, updateCamera } from "./rooms";
import { logicTick, signal as logicSignal, type Trigger } from "./logic";
import { END_HOLD_TICKS, enteredRegion, handleModes, releaseEnd } from "./modes";
import { startQuestsAtStart, syncQuestViews } from "./logic/quests";
import { interactPass } from "./objects";
import { doInject } from "./inject";
import { advanceTells } from "./ai/helpers";
import { refreshGuide } from "./guide";
import { hintText, openingLessons, pumpHints, queueHint } from "./guide/hints";
import { openBlockAt, openEntity, openInject, openModes, openPrePlayer, openSync, openUi, openWorld } from "./open/systems";
import "./open/register";
import { mechEntity, mechEvent, mechFrozen, mechInject, mechPostPlayer, mechPrePlayer, mechRestore, mechSync, mechUi, mechWorld, mechanicsOf, type Mechanic } from "./mechanics/systems";
import "./mechanics/register";
import { feelView } from "./handling/arms";
import { flatStop } from "./handling/flat";

const SAVE_VERSION = 1;

export class Game implements Sim {
  readonly spec: GameSpec;
  world: BuiltWorld;
  readonly balance: Record<string, number> | undefined;
  readonly handling: Handling | null;
  readonly sideFeel: SideHandling | null;
  readonly topFeel: TopHandling | null;
  readonly flatImpact: FlatImpactFeel | null;
  readonly mechanics: readonly Mechanic[];
  d: GameData;
  area!: Area;
  grid!: Grid;
  spatial!: Spatial;
  roomGrid!: Int16Array;
  byId = new Map<number, Entity>();
  platforms: Entity[] = [];
  player!: Entity;
  events: SimEvent[] = [];
  input: InputFrame = NO_INPUT;
  dt = DT;
  mods: Mods = {};
  moveSpeed = 6;
  env = sideEnvelope({ speed: 3, jump: 3 }, []);
  wstats: (WeaponStats | null)[] = [null, null, null];
  q: Entity[] = [];
  q2: Entity[] = [];
  q3: Entity[] = [];
  flipped = false;
  powerAway = false;
  loose: ReadonlySet<number> | null = null;
  seenWithin = 24;
  calm = false;

  constructor(o: SimOptions) {
    this.spec = o.spec;
    this.world = o.world;
    this.balance = o.balance;
    this.handling = handlingOf(o.spec);
    this.sideFeel = sideHandlingOf(o.spec);
    this.topFeel = topHandlingOf(o.spec);
    this.flatImpact = (this.sideFeel ?? this.topFeel)?.impact ?? null;
    this.mechanics = mechanicsOf(o.spec);
    this.d = this.freshData(o.seed);
    this.mods = computeMods(this.spec, this.d.state.player.upgrades);
    const start = this.world.areas[this.world.startArea];
    if (!start) throw new Error(`sim: start area "${this.world.startArea}" missing from world`);
    loadArea(this, this.world.startArea, this.world.startAnchor, null, true);
    this.recalcPlayer(true);
    this.d.checkpoint = { area: this.area.id, x: this.player.x, y: this.player.y };
    this.d.pl.safeX = this.player.x;
    this.d.pl.safeY = this.player.y;
    if (o.autostart) this.beginPlay();
    this.syncViews();
  }

  get state(): SimState {
    return this.d.state;
  }

  private freshData(seed: number): GameData {
    const spec = this.spec;
    const music = spec.look.music;
    const inventory: Record<string, number> = {};
    for (const it of spec.player.items) inventory[it.item] = (inventory[it.item] ?? 0) + it.n;
    const pl: PlayerData = {
      coyote: 0, jumpBuf: 0, dashBuf: 0, interactBuf: 0, jumping: false, cut: false, airJumps: 0, airDash: 1,
      dashT: 0, dashDirX: 1, dashDirY: 0, dashCd: 0, dashCdMax: 0.5, wallT: 0, wallDir: 0, wallLock: 0,
      pound: 0, poundT: 0, climbing: false, hurtLock: 0, blockT: -1, inWater: false, safeX: 0, safeY: 0, safeT: 0,
      aimDir: 0, swing: null, lungeT: 0, regenAcc: 0, godMode: false, sprinting: false, moved: false, groundT: 0, lastHp: 0,
    };
    const state: SimState = {
      tick: 0,
      mode: "title",
      areaId: "",
      roomId: "",
      entities: [],
      player: {
        entity: 0, hp: 1, maxHp: 1, abilities: [...spec.player.abilities], inventory,
        weapons: { primary: spec.player.primary, secondary: spec.player.secondary, special: spec.player.special },
        cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 },
        level: 1, xp: 0, xpNext: XP.next(1), upgrades: {}, quickItem: "",
      },
      quests: [],
      dialogue: null,
      draft: [],
      shop: null,
      boss: null,
      camera: { x: 0, y: 0, bounds: null },
      flags: {},
      vars: {},
      wave: null,
      lighting: "day",
      weather: "none",
      music: music.title,
      timeScale: 1,
      stats: { ticks: 0, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
      timeLeft: spec.lose.timeLimit > 0 ? spec.lose.timeLimit : -1,
      guide: null,
    };
    const slot = (): WeaponSlot => ({ id: "", kind: "none", cd: 0, cdMax: 1, buf: 0, combo: 0, comboT: 0, charge: 0, charging: false, out: 0, pulseT: 0, orbs: [] });
    return {
      v: SAVE_VERSION, seed, rng: (seed ^ 0x9e3779b9) | 0, nextId: 1, prevButtons: 0, state, pl,
      slots: [slot(), slot(), slot()], hitstop: 0, slowT: 0, slowScale: 1, playTime: 0, areas: {},
      checkpoint: { area: "", x: 0, y: 0 }, sealed: [], bossId: 0, bossDoneT: 0, hints: [], seenEnemy: false,
      seenInteract: false, quests: [], rulesFired: [], ruleTimers: {}, dialogue: null, introLine: 0, drafts: 0,
      modeAfter: "playing", transition: null, wave: null, buffs: {}, deadT: 0, endText: "", hpBelowFired: {},
      varReached: {}, warned: [], bossesDown: [], regionsSeen: [], landmarksSeen: [], killsBy: {}, used: {}, talked: [],
      delivered: {}, wavesCleared: 0, exitGuard: true, guideDirty: true, guideT: -1e9, nag: { key: "", best: 0, t: 0 },
      hintQ: [], hintT: -1e9,
    };
  }

  recalcPlayer(heal = false): void {
    const s = this.d.state.player;
    if (this.player) s.hp = this.player.hp;
    this.mods = computeMods(this.spec, s.upgrades);
    const oldMax = s.maxHp;
    s.maxHp = playerMaxHp(this.spec, this.mods);
    if (heal) s.hp = s.maxHp;
    else if (s.maxHp > oldMax) s.hp = Math.min(s.maxHp, s.hp + (s.maxHp - oldMax));
    s.hp = Math.min(s.hp, s.maxHp);
    this.moveSpeed = playerMoveSpeed(this.spec, this.mods);
    this.env = sideEnvelope(this.spec.player, s.abilities);
    const dcd = Math.max(0.3, 1 - (this.mods.dash_cooldown ?? 0) / 100);
    const dash = (this.sideFeel ?? this.topFeel)?.move.dash;
    this.d.pl.dashCdMax = (dash ? dash.cooldown : this.spec.meta.view === "side" ? SIDE.dashCooldown : TOP.dashCooldown) * dcd;
    const wv = s.weapons;
    this.wstats = [wv.primary, wv.secondary, wv.special].map((id) => {
      const w = this.spec.weapons.find((x) => x.id === id);
      return w ? weaponStats(this.spec, w, this.mods, this.balance) : null;
    });
    equipSlots(this);
    if (this.player) {
      this.player.hp = s.hp;
      this.player.maxHp = s.maxHp;
      this.player.light = this.has("light") ? 6 : 0;
      this.player.mask = MASK.player | (this.has("swim") ? 1 : 0);
    }
  }

  beginPlay(): void {
    const s = this.d.state;
    s.mode = "playing";
    s.music = this.spec.look.music.explore;
    s.dialogue = null;
    this.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
    startQuestsAtStart(this);
    this.signal("game_start", "", 0);
    enteredRegion(this, this.area.regionId);
    for (const about of openingLessons(this)) queueHint(this, about);
    pumpHints(this);
  }

  get side(): boolean {
    return this.spec.meta.view === "side";
  }

  get jumpSpeed(): number {
    return this.sideFeel ? this.env.jumpSpeed / this.sideFeel.move.tempo : this.env.jumpSpeed;
  }

  rand(): number {
    return nextRandom(this.d);
  }
  randRange(a: number, b: number): number {
    return a + (b - a) * this.rand();
  }

  emit(ev: SimEvent): void {
    this.events.push(ev);
    if (!COSMETIC[ev.t]) this.d.guideDirty = true;
    if (this.mechanics.length) mechEvent(this, ev);
  }

  has(ability: string): boolean {
    return this.d.state.player.abilities.includes(ability);
  }

  pressed(b: number): boolean {
    return (this.input.buttons & b) !== 0 && (this.d.prevButtons & b) === 0;
  }
  held(b: number): boolean {
    return (this.input.buttons & b) !== 0;
  }
  released(b: number): boolean {
    return (this.input.buttons & b) === 0 && (this.d.prevButtons & b) !== 0;
  }

  hitstop(ticks: number, hurt = false): void {
    const I = this.handling?.impact;
    if (I) ticks = Math.round(ticks * (hurt ? I.hurt : I.stop));
    const F = this.flatImpact;
    if (F) ticks = flatStop(ticks, hurt ? F.hurt : F.stop);
    if (ticks > this.d.hitstop) {
      this.d.hitstop = ticks;
      this.emit({ t: "hitstop", ticks });
    }
  }
  shake(amount: number): void {
    const I = this.handling?.impact ?? this.flatImpact;
    if (I) amount *= I.shake;
    this.emit({ t: "shake", amount: Math.round(amount * 100) / 100 });
  }
  slowMo(scale: number, seconds: number): void {
    this.d.slowScale = Math.min(this.d.slowScale, scale);
    this.d.slowT = Math.max(this.d.slowT, seconds);
  }

  warnOnce(key: string, msg: string): void {
    if (this.d.warned.includes(key)) return;
    this.d.warned.push(key);
    console.warn(`[sim] ${msg}`);
  }

  hint(about: string, text?: string): void {
    if (this.d.hints.includes(about)) return;
    const t = text ?? hintText(this, about);
    if (!t) return;
    this.d.hints.push(about);
    this.d.hintT = this.d.playTime;
    this.emit({ t: "hint", about, text: t });
  }

  signal(type: Trigger, ref: string, n: number): void {
    this.d.guideDirty = true;
    logicSignal(this, type, ref, n);
  }

  cx(e: Entity): number {
    return e.x;
  }
  cy(e: Entity): number {
    return this.side ? e.y - e.h / 2 : e.y;
  }

  roomOf(x: number, y: number): string {
    return roomAt(this, x, y);
  }

  add(e: Entity): Entity {
    (this.d.state.entities as Entity[]).push(e);
    this.byId.set(e.id, e);
    return e;
  }

  newEntity(kind: Entity["kind"], ref: string, x: number, y: number, w: number, h: number): Entity {
    const e = makeEntity(this.d.nextId++, kind, ref, x, y, w, h);
    e.room = this.roomOf(x, this.side ? y - 0.01 : y);
    return this.add(e);
  }

  get(id: number): Entity | undefined {
    const e = this.byId.get(id);
    return e && !e.gone ? e : undefined;
  }

  remove(e: Entity): void {
    e.gone = true;
    e.alive = false;
  }

  compact(): void {
    const list = this.d.state.entities as Entity[];
    let j = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]!;
      if (e.gone) {
        this.byId.delete(e.id);
        continue;
      }
      list[j++] = e;
    }
    list.length = j;
  }

  step(input: InputFrame): void {
    if (input.ui && this.spec.open && openUi(this, input.ui)) input = { ...input, ui: undefined };
    if (input.ui && mechUi(this, input.ui)) input = { ...input, ui: undefined };
    this.input = input;
    const d = this.d;
    const s = d.state;
    s.tick++;
    openModes(this);
    handleModes(this);
    if (d.pendingEnd && s.tick - d.pendingEnd.tick >= END_HOLD_TICKS) releaseEnd(this, true);
    if (s.mode === "playing") this.worldTick();
    else s.timeScale = s.mode === "transition" ? 1 : 0;
    d.prevButtons = input.buttons;
    this.syncViews();
  }

  private capturePresses(): void {
    const P = this.d.pl;
    if (this.pressed(Button.Jump)) P.jumpBuf = this.sideFeel ? this.sideFeel.move.buffer : SIDE.jumpBufferTime;
    if (this.pressed(Button.Dash)) P.dashBuf = FEEL.inputBuffer;
    if (this.pressed(Button.Interact)) P.interactBuf = FEEL.inputBuffer;
    const btn = [Button.Attack, Button.Secondary, Button.Special];
    for (let i = 0; i < 3; i++) if (this.pressed(btn[i]!)) this.d.slots[i]!.buf = FEEL.inputBuffer;
    if (this.spec.signature && this.pressed(Button.Power)) P.powerBuf = FEEL.inputBuffer;
    if (Math.abs(this.input.moveX) > 0.3 || Math.abs(this.input.moveY) > 0.3) P.moved = true;
  }

  private worldTick(): void {
    const d = this.d;
    const s = d.state;
    this.capturePresses();
    if (d.hitstop > 0) {
      d.hitstop--;
      s.timeScale = 0;
      this.dt = 0;
      return;
    }
    if (d.pl.interactBuf > 0 && !this.pressed(Button.Interact) && (this.spec.meta.sim ?? 1) >= SIM_PRESS_ENDS) d.pl.interactBuf -= DT;
    if (d.slowT > 0) {
      d.slowT -= DT;
      if (d.slowT <= 0) d.slowScale = 1;
    }
    const scale = d.slowT > 0 ? d.slowScale : 1;
    s.timeScale = scale;
    const dt = (this.dt = DT * scale);
    d.playTime += dt;
    s.stats.ticks++;

    const list = s.entities as Entity[];
    updateRooms(this);
    this.spatial.rebuild(list);

    for (let i = 0; i < this.platforms.length; i++) if (!mechFrozen(this, this.platforms[i]!)) updatePlatform(this, this.platforms[i]!);
    const driven = openPrePlayer(this);
    mechPrePlayer(this);
    if (!driven) updatePlayer(this);
    mechPostPlayer(this);
    updateWeapons(this);
    if (!driven) interactPass(this);
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const e = list[i]!;
      if (e.gone || !e.active || e === this.player) continue;
      if (mechFrozen(this, e)) continue;
      e.t += dt;
      e.animT++;
      e.hurtT++;
      if (e.telegraphs.length) advanceTells(e, dt);
      switch (e.kind) {
        case "enemy":
          updateEnemy(this, e);
          break;
        case "boss":
          updateBoss(this, e);
          break;
        case "projectile":
          updateProjectile(this, e);
          break;
        case "zone":
          updateZone(this, e);
          break;
        case "object":
        case "pickup":
        case "npc":
          updateObject(this, e);
          break;
        default:
          if (!mechEntity(this, e)) openEntity(this, e);
      }
      if (e.alive && (e.burnT > 0 || e.chillT > 0 || e.poisonT > 0 || e.stunT > 0 || e.invulnT > 0)) tickStatus(this, e);
    }
    tickStatus(this, this.player);
    contactDamage(this);
    openWorld(this);
    mechWorld(this);
    logicTick(this);
    updateCamera(this);
    this.compact();
  }

  syncViews(): void {
    const s = this.d.state;
    const p = this.player;
    const pv = s.player;
    pv.entity = p.id;
    pv.hp = Math.max(0, Math.ceil(p.hp));
    p.maxHp = pv.maxHp;
    const sl = this.d.slots;
    pv.cooldowns.attack = sl[0]!.cdMax > 0 ? Math.max(0, Math.min(1, 1 - sl[0]!.cd / sl[0]!.cdMax)) : 1;
    pv.cooldowns.secondary = sl[1]!.cdMax > 0 ? Math.max(0, Math.min(1, 1 - sl[1]!.cd / sl[1]!.cdMax)) : 1;
    pv.cooldowns.special = sl[2]!.cdMax > 0 ? Math.max(0, Math.min(1, 1 - sl[2]!.cd / sl[2]!.cdMax)) : 1;
    pv.cooldowns.dash = this.d.pl.dashCdMax > 0 ? Math.max(0, Math.min(1, 1 - this.d.pl.dashCd / this.d.pl.dashCdMax)) : 1;
    setFlag(p, Flag.Invulnerable, p.invulnT > 0 || this.d.pl.dashT > 0 || this.d.pl.pound === 2);
    syncQuestViews(this);
    refreshGuide(this);
    openSync(this);
    mechSync(this);
    if (this.handling) s.feel = feelView(this, this.handling);
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  inject(inj: Injection): void {
    doInject(this, inj);
    openInject(this, inj);
    mechInject(this, inj);
    this.d.guideDirty = true;
    this.compact();
    this.syncViews();
  }

  save(): string {
    return JSON.stringify(this.d);
  }

  load(saved: string): void {
    const data = JSON.parse(saved) as GameData;
    if (data.v !== SAVE_VERSION) throw new Error(`sim: save version ${data.v} not supported`);
    const liveState = this.d.state;
    const liveList = liveState.entities as Entity[];
    const loadedList = data.state.entities as Entity[];
    liveList.length = 0;
    for (const e of loadedList) liveList.push(e);
    Object.assign(liveState, data.state, { entities: liveList });
    data.state = liveState;
    this.d = data;
    this.byId.clear();
    for (const e of liveList) this.byId.set(e.id, e);
    this.player = liveList.find((e) => e.kind === "player")!;
    mechRestore(this);
    loadArea(this, data.state.areaId, "", null, false, true);
    rebalanceBosses(this);
    this.recalcPlayer(false);
    this.events = [];
    this.syncViews();
  }

  solidAt(x: number, y: number): boolean {
    const t = this.grid.atf(x, y);
    return t === 1 || t === 7;
  }

  blockAt(x: number, y: number): string {
    return openBlockAt(this, x, y);
  }

  isHostileTo(a: Entity, b: Entity): boolean {
    return a.team !== b.team && a.team !== Team.Neutral && b.team !== Team.Neutral;
  }
}

const COSMETIC: Partial<Record<SimEvent["t"], true>> = {
  hit: true, player_hurt: true, blocked: true, move_fx: true, attack: true, shoot: true, tell: true, explosion: true,
  shake: true, hitstop: true, flash: true, hint: true, toast: true, ambience: true, feel: true,
};
