/**
 * Event-condition-action rules. Every TRIGGERS, CONDITIONS and ACTIONS id has
 * an entry in the tables below. Event triggers arrive through `signal`;
 * polled triggers (timer, at_time, player_hp_below, var_reached) are checked
 * in `logicTick`, which also runs exits, landmarks, quests, waves, drafts and
 * the win and lose conditions.
 */
import { MASK } from "../world/grid";
import { Button, Flag, type Action, type Cond, type Rule, type TRIGGERS } from "@gen/spec";
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";
import { memory } from "../area";
import { hurtPlayer } from "../combat/damage";
import { spawnEnemy, spawnPickup } from "../spawn";
import { areaForRegion, forceObject, revealObject } from "../objects";
import { endGame, requestTransition, setCheckpoint } from "../modes";
import { gateConsume, gateNeed, gateOpen } from "./gates";
import { giveItem, grantAbility, takeItem, useQuickItem } from "./items";
import { applyUpgrade, openDraft } from "./progression";
import { completeStage, questSignal, startQuest, syncQuestViews, tickQuestTimers, updateQuests } from "./quests";
import { startDialogue } from "./dialogue";
import { updateWaves } from "./waves";
import { markSent, sentRoom, sentSpot } from "./sent";
import { pumpHints } from "../guide/hints";
import { rideWords } from "../guide/ride";
import { capitalize } from "../guide/words";
import { timeUpLine } from "../guide/death";

export type Trigger = keyof typeof TRIGGERS;

/* -------------------------------------------------------------- triggers */

export interface TriggerImpl {
  /** Event trigger: does this signal fire the rule? Default: ref matches or the rule's ref is empty. */
  match?(rule: Rule, ref: string, n: number): boolean;
  /** Polled trigger: checked every tick. */
  poll?(g: Game, rule: Rule): boolean;
}

const refMatch = (rule: Rule, ref: string) => !rule.ref || rule.ref === ref;
const nMatch = (rule: Rule, n: number) => !rule.n || rule.n === n;

export const TRIGGER_IMPLS: Record<string, TriggerImpl> = {
  game_start: { match: () => true },
  enter_region: {},
  enter_landmark: {},
  enemy_defeated: {},
  boss_phase: { match: (r, ref, n) => refMatch(r, ref) && nMatch(r, n) },
  boss_defeated: {},
  item_collected: {},
  flag_set: {},
  quest_started: {},
  quest_stage: { match: (r, ref, n) => refMatch(r, ref) && nMatch(r, n) },
  quest_done: {},
  interact: {},
  /** #69: signalled by objectBroken and by defendFalls (objects/index.ts, logic/defend.ts). */
  object_destroyed: {},
  /** #221: signalled by rooms.ts when a sealed room is cleared, only from SIM_ROOM_CLEARED on (regional games). */
  room_cleared: {},
  timer: {
    poll(g, rule) {
      const t = (g.d.ruleTimers[rule.id] ?? 0) + g.dt;
      const every = Math.max(0.5, rule.n || 1);
      if (t >= every) {
        g.d.ruleTimers[rule.id] = t - every;
        return true;
      }
      g.d.ruleTimers[rule.id] = t;
      return false;
    },
  },
  at_time: { poll: (g, rule) => g.d.playTime >= rule.n },
  player_hp_below: {
    poll(g, rule) {
      const p = g.player;
      const below = p.alive && (p.hp / p.maxHp) * 100 < rule.n;
      const was = !!g.d.hpBelowFired[rule.id];
      g.d.hpBelowFired[rule.id] = below;
      return below && !was;
    },
  },
  player_died: { match: () => true },
  wave_cleared: { match: (r, _ref, n) => nMatch(r, n) },
  var_reached: {
    poll(g, rule) {
      const now = (g.d.state.vars[rule.ref] ?? 0) >= rule.n;
      const was = !!g.d.varReached[rule.id];
      g.d.varReached[rule.id] = now;
      return now && !was;
    },
  },
  dialogue_ended: {},
};

/* ------------------------------------------------------------ conditions */

export function compare(a: number, op: string, n: number): boolean {
  switch (op) {
    case "eq":
      return a === n;
    case "ne":
      return a !== n;
    case "lt":
      return a < n;
    case "le":
      return a <= n;
    case "gt":
      return a > n;
    case "ge":
      return a >= n;
    case "not":
      return n === 0 ? a === 0 : a !== n;
    default:
      return n === 0 ? a !== 0 : a === n;
  }
}

const neg = (c: Cond, v: boolean) => (c.op === "not" ? !v : v);

export const COND_IMPLS: Record<string, (g: Game, c: Cond) => boolean> = {
  flag: (g, c) => neg(c, !!g.d.state.flags[c.ref]),
  var: (g, c) => compare(g.d.state.vars[c.ref] ?? 0, c.op, c.n),
  has_item: (g, c) => {
    const have = g.d.state.player.inventory[c.ref] ?? 0;
    if (c.op === "is" || c.op === "not") return neg(c, have >= Math.max(1, c.n));
    return compare(have, c.op, c.n);
  },
  quest: (g, c) => {
    const st = g.d.quests.find((q) => q.id === c.ref)?.state ?? "inactive";
    if (c.op === "inactive" || c.op === "active" || c.op === "done") return st === c.op;
    return neg(c, st === "done");
  },
  in_region: (g, c) => neg(c, g.area.regionId === c.ref),
  hp_pct: (g, c) => compare((g.player.hp / g.player.maxHp) * 100, c.op === "is" ? "ge" : c.op, c.n),
  has_ability: (g, c) => neg(c, g.has(c.ref)),
  chance: (g, c) => g.rand() * 100 < c.n,
};

export function conditionsHold(g: Game, conds: readonly Cond[]): boolean {
  for (const c of conds) {
    const impl = COND_IMPLS[c.test];
    if (!impl) {
      g.warnOnce(`cond:${c.test}`, `unknown condition "${c.test}" treated as false`);
      return false;
    }
    if (!impl(g, c)) return false;
  }
  return true;
}

/* --------------------------------------------------------------- actions */

/** Objects in the current area matching a spec object id (or spawn uid). */
function objectsByRef(g: Game, ref: string): Entity[] {
  return (g.d.state.entities as Entity[]).filter((e) => e.kind === "object" && (e.ref === ref || e.uid === ref) && !e.gone);
}

/** Persist an object change for spawns in areas that are not loaded. */
function rememberElsewhere(g: Game, ref: string, key: string, value: unknown): void {
  for (const id in g.world.areas) {
    if (id === g.area.id) continue;
    for (const sp of g.world.areas[id]!.spawns) {
      if (sp.kind === "object" && (sp.ref === ref || sp.uid === ref)) (memory(g, id).objs[sp.uid] ??= {})[key] = value;
    }
  }
}

/** A point named by an anchor or an object id, or null. */
function pointOf(g: Game, at: string): { x: number; y: number } | null {
  if (!at) return null;
  const a = g.area.anchors[at];
  if (a) return a;
  const e = (g.d.state.entities as Entity[]).find((x) => x.ref === at || x.uid === at);
  return e ? { x: e.x, y: e.y } : null;
}

/** An open spot near (cx, cy), at least minR away from the player, standing on ground in side view. */
export function findSpot(g: Game, cx: number, cy: number, minR: number, maxR: number, flying = false): { x: number; y: number } {
  const p = g.player;
  for (let i = 0; i < 24; i++) {
    const a = g.rand() * Math.PI * 2;
    const r = minR + g.rand() * (maxR - minR);
    let x = Math.floor(cx + Math.cos(a) * r);
    let y = Math.floor(cy + (g.side ? -Math.abs(Math.sin(a)) * r * 0.4 : Math.sin(a) * r));
    if (x < 1 || x >= g.area.w - 1 || y < 1 || y >= g.area.h - 1) continue;
    if (g.grid.at(x, y) !== 0) continue;
    if (g.side && !flying) {
      let k = 0;
      while (k < 12 && g.grid.at(x, y + 1) === 0) {
        y++;
        k++;
      }
      if (g.grid.at(x, y + 1) !== 1 && g.grid.at(x, y + 1) !== 2 && g.grid.at(x, y + 1) !== 7) continue;
      if (g.grid.at(x, y - 1) !== 0) continue;
    }
    if (Math.hypot(x + 0.5 - p.x, y - p.y) < minR * 0.8) continue;
    x += 0.5;
    return { x, y: g.side ? y + 1 : y + 0.5 };
  }
  return { x: cx, y: cy };
}

function setMood(g: Game, key: "music" | "weather" | "lighting", v: string): void {
  const s = g.d.state;
  if (!v) return;
  s[key] = v;
  g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
}

export const ACTION_IMPLS: Record<string, (g: Game, a: Action) => void> = {
  set_flag: (g, a) => setFlagValue(g, a.ref, true),
  clear_flag: (g, a) => setFlagValue(g, a.ref, false),
  set_var: (g, a) => setVar(g, a.ref, a.n),
  add_var: (g, a) => setVar(g, a.ref, (g.d.state.vars[a.ref] ?? 0) + a.n),
  give_item: (g, a) => giveItem(g, a.ref, Math.max(1, a.n)),
  take_item: (g, a) => void takeItem(g, a.ref, Math.max(1, a.n)),
  heal: (g, a) => {
    const p = g.player;
    if (!p.alive) return;
    p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round((p.maxHp * (a.n || 100)) / 100)));
    g.d.state.player.hp = p.hp;
  },
  hurt: (g, a) => {
    hurtPlayer(g, Math.max(1, Math.round((g.player.maxHp * (a.n || 10)) / 100)), { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "status" });
  },
  spawn_enemy: (g, a) => {
    const at = pointOf(g, a.at);
    const def = g.spec.enemies.find((e) => e.id === a.ref);
    const n = sentRoom(g, firing, Math.max(1, Math.min(12, a.n || 1)));
    const settle = sentSpot(g, firing, at, !!def?.flying);
    for (let i = 0; i < n; i++) {
      const found = at ? findSpot(g, at.x, at.y, 0, 2.5, def?.flying) : findSpot(g, g.player.x, g.player.y, 8, 11, def?.flying);
      const p = settle ? settle(found) : found;
      const e = p && spawnEnemy(g, a.ref, p.x, p.y, true);
      if (!e) continue;
      e.room = g.roomOf(e.x, g.side ? e.y - 0.1 : e.y);
      markSent(g, e, firing);
    }
  },
  spawn_item: (g, a) => {
    const at = pointOf(g, a.at);
    const p = g.player;
    let x = at ? at.x : p.x + p.facing * 1.5;
    let y = at ? at.y : p.y;
    // Open worlds: an item dropped in front of a player who faces a wall would land inside it, out of reach
    // (the city fixture's ledger did, once #139 shifted where a chase ended); it lands at their feet instead.
    // Regional games keep the old spot, so their recorded runs do not move.
    if (!at && g.spec.open && g.grid.blocked(Math.floor(x), Math.floor(y), MASK.player)) (x = p.x), (y = p.y);
    const e = spawnPickup(g, a.ref, x, y, Math.max(1, a.n));
    if (e && e.obj) e.obj.delay = 0.4;
  },
  open: (g, a) => {
    for (const e of objectsByRef(g, a.ref)) forceObject(g, e, true);
    rememberElsewhere(g, a.ref, "forced", "open");
  },
  close: (g, a) => {
    for (const e of objectsByRef(g, a.ref)) forceObject(g, e, false);
    rememberElsewhere(g, a.ref, "forced", "close");
  },
  reveal: (g, a) => {
    for (const e of objectsByRef(g, a.ref)) revealObject(g, e);
    rememberElsewhere(g, a.ref, "revealed", true);
  },
  start_quest: (g, a) => startQuest(g, a.ref),
  advance_quest: (g, a) => completeStage(g, a.ref),
  start_dialogue: (g, a) => startDialogue(g, a.ref, ""),
  toast: (g, a) => g.emit({ t: "toast", text: a.text }),
  banner: (g, a) => g.emit({ t: "banner", text: a.text, sub: "" }),
  hint: (g, a) => g.emit({ t: "hint", about: a.ref || "rule", text: a.text }),
  shake: (g, a) => g.shake(0.1 * Math.max(1, Math.min(5, a.n || 2))),
  set_music: (g, a) => setMood(g, "music", a.ref),
  set_weather: (g, a) => setMood(g, "weather", a.ref),
  set_lighting: (g, a) => setMood(g, "lighting", a.ref),
  teleport: (g, a) => {
    const area = areaForRegion(g, a.ref) || g.area.id;
    if (area === g.area.id) {
      const pt = pointOf(g, a.at) ?? g.area.anchors.start;
      if (pt) {
        g.player.x = pt.x;
        g.player.y = pt.y;
        g.player.vx = g.player.vy = 0;
        g.d.exitGuard = true;
      }
    } else requestTransition(g, area, a.at || `from:${g.area.regionId}`);
  },
  grant_ability: (g, a) => grantAbility(g, a.ref),
  grant_upgrade: (g, a) => applyUpgrade(g, a.ref),
  // One more pending choice of three; the tick opens it once play is back (logicTick), and an empty pool clears it.
  offer_upgrade: (g) => { g.d.drafts++; },
  set_checkpoint: (g) => setCheckpoint(g, g.player.x, g.player.y, false),
  slow_time: (g, a) => g.slowMo(0.4, Math.max(0.2, a.n || 1)),
  buff_enemies: (g, a) => {
    const region = g.area.regionId;
    g.d.buffs[region] = a.n;
    for (const e of g.d.state.entities as Entity[]) if (e.kind === "enemy" || e.kind === "boss") e.speedMul = 1 + a.n / 100;
  },
  win: (g, a) => endGame(g, "won", a.text || g.spec.win.text),
  lose: (g, a) => endGame(g, "lost", a.text || g.spec.lose.text),
};

let depth = 0;
let firing: Rule | null = null;

/** Run actions in order. Re-entrant (actions may fire triggers) up to a fixed depth. */
export function runActions(g: Game, actions: readonly Action[]): void {
  if (depth > 8) {
    g.warnOnce("rules:depth", "rule chain too deep; stopping");
    return;
  }
  depth++;
  try {
    for (const a of actions) {
      const impl = ACTION_IMPLS[a.do];
      if (impl) impl(g, a);
      else g.warnOnce(`action:${a.do}`, `unknown action "${a.do}" skipped`);
    }
  } finally {
    depth--;
  }
}

/* ---------------------------------------------------------------- state */

export function setFlagValue(g: Game, flag: string, on: boolean): void {
  if (!flag) return;
  const flags = g.d.state.flags;
  const was = !!flags[flag];
  flags[flag] = on;
  if (on && !was) g.signal("flag_set", flag, 0);
}

export function setVar(g: Game, name: string, n: number): void {
  if (!name) return;
  g.d.state.vars[name] = n;
}

function fireRule(g: Game, rule: Rule): void {
  if (rule.once) g.d.rulesFired.push(rule.id);
  const outer = firing;
  firing = rule;
  try {
    runActions(g, rule.do);
  } finally {
    firing = outer;
  }
}

/** Route an event to quests and rules. */
export function signal(g: Game, type: Trigger, ref: string, n: number): void {
  const s = g.d.state.mode;
  if (s === "won" || s === "lost") return;
  questSignal(g, type, ref, n);
  const impl = TRIGGER_IMPLS[type];
  if (!impl || impl.poll) return;
  for (const rule of g.spec.rules) {
    if (rule.on !== type || g.d.rulesFired.includes(rule.id)) continue;
    if (!(impl.match ? impl.match(rule, ref, n) : refMatch(rule, ref))) continue;
    if (!conditionsHold(g, rule.if)) continue;
    fireRule(g, rule);
  }
}

/* ------------------------------------------------------------- the tick */

export function logicTick(g: Game): void {
  const d = g.d;
  const s = d.state;
  if (g.pressed(Button.Item)) useQuickItem(g);
  pumpHints(g);
  checkExits(g);
  checkLandmarks(g);
  for (const rule of g.spec.rules) {
    const impl = TRIGGER_IMPLS[rule.on];
    if (!impl?.poll || d.rulesFired.includes(rule.id)) continue;
    if (impl.poll(g, rule) && conditionsHold(g, rule.if)) fireRule(g, rule);
  }
  updateWaves(g);
  tickQuestTimers(g);
  updateQuests(g);
  if (d.drafts > 0 && s.mode === "playing") openDraft(g);
  checkWinLose(g);
  syncQuestViews(g);
  // The player can use something right now: keep the hint flag honest after mode changes.
  if (s.mode !== "playing") g.player.flags &= ~Flag.Interactable;
}

function checkExits(g: Game): void {
  const d = g.d;
  const p = g.player;
  if (!p.alive) return;
  const py = g.side ? p.y - p.h / 2 : p.y;
  let inside: (typeof g.area.exits)[number] | null = null;
  for (const ex of g.area.exits) {
    const r = ex.rect;
    if (p.x >= r.x && p.x <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      inside = ex;
      break;
    }
  }
  const riding = (p.flags & Flag.Driving) !== 0;
  // Got off or out on a doorway: the player is put down beside the vehicle, which stands on the door and is a
  // body they cannot walk through. The hint said "get off to go in", so getting off there goes in.
  if (!riding && d.exitRide) {
    const id = d.exitRide;
    d.exitRide = "";
    inside = g.area.exits.find((ex) => ex.id === id) ?? inside;
  } else if (riding && !inside) d.exitRide = "";
  if (d.exitGuard) {
    if (!inside) d.exitGuard = false;
    return;
  }
  if (!inside) return;
  // Doors are for walkers: a player driving or riding over a doorway stays outside and in the seat (a race
  // past a shop's door, a mount on a doorstep), and is told once per crossing.
  if (riding) {
    if (d.exitRide !== inside.id) {
      const w = rideWords(g);
      g.emit({ t: "hint", about: "door_vehicle", text: `${capitalize(w.getOut)} to go in. You cannot ${w.go} inside.` });
    }
    d.exitRide = inside.id;
    return;
  }
  const mem = memory(g, g.area.id);
  const key = `exit:${inside.id}`;
  const unlocked = !!mem.objs[key]?.unlocked;
  if (!unlocked && inside.gate && !gateOpen(g, inside.gate)) {
    g.emit({ t: "hint", about: "locked", text: gateNeed(g, inside.gate, "This way") });
    d.exitGuard = true;
    return;
  }
  if (!unlocked && inside.gate) {
    gateConsume(g, inside.gate);
    (mem.objs[key] ??= {}).unlocked = true;
  }
  requestTransition(g, inside.toArea, inside.toAnchor);
}

/** Half the side of the square round a landmark's anchor in which the player is at it. */
export const LANDMARK_NEAR = 3;

/** Is the player at a landmark of the current area now (the test that marks a landmark seen)? */
export function atLandmark(g: Game, name: string): boolean {
  const a = g.area.anchors[name];
  if (!a || !g.spec.regions.some((r) => r.landmarks.some((l) => l.id === name))) return false;
  const p = g.player;
  return Math.abs(a.x - p.x) < LANDMARK_NEAR && Math.abs(a.y - p.y) < LANDMARK_NEAR;
}

function checkLandmarks(g: Game): void {
  if ((g.d.state.tick & 7) !== 0) return;
  for (const name in g.area.anchors) {
    if (g.d.landmarksSeen.includes(name)) continue;
    if (atLandmark(g, name)) {
      g.d.landmarksSeen.push(name);
      g.signal("enter_landmark", name, 0);
    }
  }
}

function checkWinLose(g: Game): void {
  const s = g.d.state;
  if (s.mode === "won" || s.mode === "lost") return;
  const w = g.spec.win;
  let won = false;
  switch (w.kind) {
    case "quest":
      won = w.ref
        ? g.d.quests.find((q) => q.id === w.ref)?.state === "done"
        : g.d.quests.length > 0 && g.d.quests.filter((q) => g.spec.quests.find((x) => x.id === q.id)?.main).every((q) => q.state === "done");
      break;
    case "boss":
      won = g.d.bossesDown.includes(w.ref);
      break;
    case "flag":
      won = !!s.flags[w.ref];
      break;
    case "survive":
      won = g.d.playTime >= w.n;
      break;
  }
  if (won) {
    endGame(g, "won", w.text);
    return;
  }
  const limit = g.spec.lose.timeLimit;
  if (limit > 0) {
    s.timeLeft = Math.max(0, limit - g.d.playTime);
    if (s.timeLeft <= 0) endGame(g, "lost", timeUpLine(g));
  }
}

export { Team };
