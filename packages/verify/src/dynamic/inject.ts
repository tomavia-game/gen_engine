/**
 * The "inject" stage: targeted checks that put the game into a situation with
 * Sim.inject instead of replaying from the start.
 *
 * - Boss phases: start each fight at each phase (with the player made
 *   invulnerable, so this tests the fight's mechanics, not its difficulty)
 *   and require the phases to advance to a win.
 * - Gates: in front of every gated door and exit, without the requirement
 *   the player must not get through; with it injected, they must.
 * - Main quest stages: from the situation recorded when each stage began in
 *   the main playthrough, the stage must complete.
 */
import { Tile, type Area, type BuiltWorld, type GameSpec, type Injection, type Issue, type Sim } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { VerifyStage } from "../pipeline";
import { Bot } from "./bot";
import type { PlanHints } from "./brain";
import { WorldKnowledge, type GateRef } from "./knowledge";
import { dyn, issue, stageBudget, timed, placePath, worldFor } from "./shared";
import type { Task } from "./types";

/**
 * Is the door (centre x, y; w by h tiles) within a tile of one of the area's exits gated by the same lock (same
 * kind, or key and items alike, on the same ref with the same count)? An exit gated by something else (a key door
 * beside an ability exit) does not stand in for the door: its check tests only its own gate.
 */
export function doorInExit(area: Pick<BuiltWorld["areas"][string], "exits">, x: number, y: number, w: number, h: number, gate: { kind: string; ref: string; n?: number }): boolean {
  return area.exits.some((e) => sameLock(e.gate, gate) && x + w / 2 >= e.rect.x - 1 && x - w / 2 <= e.rect.x + e.rect.w + 1 && y + h / 2 >= e.rect.y - 1 && y - h / 2 <= e.rect.y + e.rect.h + 1);
}

/** The same lock: same ref and count, and the same kind (a key and an items gate on one item count as one). */
function sameLock(g: { kind: string; ref?: string; n?: number } | undefined, gate: { kind: string; ref: string; n?: number }): boolean {
  const lockish = (k: string) => k === "key" || k === "items";
  if (!g || g.ref !== gate.ref) return false;
  if (!(g.kind === gate.kind || (lockish(g.kind) && lockish(gate.kind)))) return false;
  return (g.n ?? 1) === (gate.n ?? 1);
}

export interface InjectLimits {
  /** Simulated seconds per boss-phase check. */
  bossSeconds: number;
  gateSeconds: number;
  stageSeconds: number;
  /** Wall-clock budget for the whole stage (ms). */
  budgetMs: number;
}

export const INJECT_LIMITS: InjectLimits = { bossSeconds: 120, gateSeconds: 7, stageSeconds: 150, budgetMs: 4000 };

export interface InjectResult {
  issues: Issue[];
  checks: { kind: "boss" | "gate" | "stage"; what: string; pass: boolean; note: string }[];
  /**
   * Checks the wall-clock budget left unrun, one entry per check, by kind ("boss phase", "gated door", "gated
   * exit", "quest stage"). Reported, never a verdict: under load the same tree runs fewer checks, and the report
   * says how many (inject.budget). A door's way-back run is part of its door check and has no budget of its own.
   */
  skipped?: string[];
}

function fresh(spec: GameSpec, world: BuiltWorld, seed: number, inj: Injection, hints: PlanHints): { sim: Sim; bot: Bot } {
  const sim = createSim({ spec, world, seed, autostart: true });
  sim.inject(inj);
  sim.drainEvents();
  // The player is invulnerable in these checks, so forward-model dodging would only cost time.
  return { sim, bot: new Bot(sim, spec, { seed, hints, maxBossAttempts: 1, maxDodges: inj.godMode ? 0 : undefined, fearless: !!inj.godMode }) };
}

/* ------------------------------------------------------------- bosses */

export function checkBossPhases(spec: GameSpec, world: BuiltWorld, seed: number, hints: PlanHints, starts: { ref: string; at: Injection }[], lim = INJECT_LIMITS, budgetEnd = Infinity): InjectResult {
  const out: InjectResult = { issues: [], checks: [], skipped: [] };
  const know = new WorldKnowledge(spec, world);
  spec.bosses.forEach((b, bi) => {
    const pl = know.placements(b.id, "boss")[0];
    if (!pl) return;
    const area = world.areas[pl.area]!;
    const start = starts.find((s) => s.ref === b.id)?.at ?? { area: pl.area, pos: approach(area, pl.spawn.x, pl.spawn.y) };
    for (let phase = 0; phase < b.phases.length; phase++) {
      if (performance.now() > budgetEnd) { out.skipped!.push("boss phase"); continue; }
      const { sim, bot } = fresh(spec, world, seed, { ...start, area: pl.area, godMode: true }, hints);
      let ok = true;
      try {
        sim.inject({ bossPhase: { ref: b.id, phase } });
      } catch {
        ok = false;
      }
      sim.drainEvents();
      let maxPhase = phase + 1;
      const task: Task = { kind: "boss", area: pl.area, ref: b.id, x: pl.spawn.x, y: pl.spawn.y, why: `defeat ${b.id} from phase ${phase + 1}` };
      const r = ok ? bot.runUntil(() => {
        maxPhase = Math.max(maxPhase, sim.state.boss?.phase ?? 0);
        return bot.bossesDown.has(b.id);
      }, lim.bossSeconds, task) : { ok: false, reason: "boss not present" };
      const advanced = phase === b.phases.length - 1 || maxPhase > phase + 1;
      const pass = r.ok && advanced;
      const note = pass ? "" : !r.ok ? `not won within ${lim.bossSeconds}s (${r.reason}; boss at ${sim.state.boss ? Math.round((100 * sim.state.boss.hp) / sim.state.boss.maxHp) : "?"}% health, phase ${sim.state.boss?.phase ?? "?"})` : "phase never advanced";
      out.checks.push({ kind: "boss", what: `${b.id} phase ${phase + 1}`, pass, note });
      if (!pass) {
        out.issues.push(issue("inject.boss_phase", `bosses[${bi}].phases[${phase}]`,
          `Started at phase ${phase + 1}, the fight with ${b.id} was ${note} even with the player invulnerable.`,
          `Check that phase ${phase + 1}'s attacks leave the boss hittable (no permanent shield or invulnerable pattern) and that its untilHpPct is above the next phase's.`));
      }
    }
  });
  return out;
}

/** A free point a few tiles from (x, y) on the same floor, for placing the player. */
function approach(area: Area, x: number, y: number): { x: number; y: number } {
  const side = area.view === "side";
  for (const d of [5, -5, 4, -4, 6, -6, 3, -3, 8, -8]) {
    const px = x + d;
    const cx = Math.floor(px);
    if (cx < 1 || cx >= area.w - 1) continue;
    if (side) {
      const row = Math.round(y);
      const below = area.tiles[row * area.w + cx];
      const body = area.tiles[(row - 1) * area.w + cx];
      if ((below === Tile.Solid || below === Tile.OneWay) && body === Tile.Empty) return { x: cx + 0.5, y: row };
    } else if (area.tiles[Math.floor(y) * area.w + cx] === Tile.Empty) return { x: cx + 0.5, y: Math.floor(y) + 0.5 };
  }
  return { x, y };
}

/* -------------------------------------------------------------- gates */

function requirement(g: GateRef): Injection | null {
  switch (g.kind) {
    case "key": return { items: { [g.ref]: 1 } };
    case "items": return { items: { [g.ref]: Math.max(1, g.n) } };
    case "ability": return { abilities: [g.ref] };
    case "flag": return { flags: { [g.ref]: true } };
    case "quest": return { quests: { [g.ref]: -1 } };
    default: return null;
  }
}

function standable(area: Area, x: number, y: number): boolean {
  const cx = Math.floor(x);
  if (cx < 0 || cx >= area.w) return false;
  if (area.view === "side") {
    const row = Math.round(y);
    const t = (yy: number) => area.tiles[yy * area.w + cx];
    const open = (v: number | undefined) => v === Tile.Empty || v === Tile.OneWay || v === Tile.Ladder;
    return (t(row) === Tile.Solid || t(row) === Tile.OneWay) && open(t(row - 1)) && open(t(row - 2));
  }
  return area.tiles[Math.floor(y) * area.w + cx] === Tile.Empty;
}

export function checkGates(spec: GameSpec, world: BuiltWorld, seed: number, hints: PlanHints, lim = INJECT_LIMITS, budgetEnd = Infinity): InjectResult {
  const out: InjectResult = { issues: [], checks: [], skipped: [] };
  const know = new WorldKnowledge(spec, world);
  for (const [areaId, area] of Object.entries(world.areas)) {
    const side = area.view === "side";
    // Gated doors.
    for (const s of area.spawns) {
      if (s.kind !== "object" || know.typeOf(s) !== "door") continue;
      const gate = know.gateOf(s);
      if (!gate) continue;
      const req = requirement(gate);
      if (!req) continue;
      const w = s.props?.w ?? 1;
      const h = s.props?.h ?? (side ? 3 : 1);
      // A door standing in an exit: its far side is the next area, and the ground "beyond" it in this
      // area is reached by walking round, which is no leak. The exit check below proves it.
      if (doorInExit(area, s.x, s.y, w, h, gate)) continue;
      const vertical = h >= w;
      const cy = side ? s.y : s.y;
      const pts: { x: number; y: number }[] = [];
      for (const d of [2, 3, 4, 5, 6, 7]) {
        for (const sgn of [-1, 1]) {
          const p = vertical ? { x: s.x + sgn * (w / 2 + d - 0.5), y: cy } : { x: s.x, y: s.y + sgn * (h / 2 + d - 0.5) };
          if (standable(area, p.x, p.y)) pts.push(p);
        }
      }
      const a = pts[0];
      const b = a && pts.find((p) => (vertical ? Math.sign(p.x - s.x) !== Math.sign(a.x - s.x) : Math.sign(p.y - s.y) !== Math.sign(a.y - s.y)));
      if (!a || !b) continue;
      if (performance.now() > budgetEnd) { out.skipped!.push("gated door"); continue; }
      // On the given side of the doorway and still beside it (a long way round elsewhere is not a leak of this door).
      const onSide = (sim: Sim, to: { x: number; y: number }) => {
        const p = sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
        return vertical
          ? Math.sign(p.x - s.x) === Math.sign(to.x - s.x) && Math.abs(p.x - s.x) > w / 2 + 0.3 && Math.abs(p.x - s.x) < w / 2 + 8 && Math.abs(p.y - to.y) < h / 2 + 2
          : Math.sign(p.y - s.y) === Math.sign(to.y - s.y) && Math.abs(p.y - s.y) > h / 2 + 0.3 && Math.abs(p.y - s.y) < h / 2 + 8 && Math.abs(p.x - to.x) < w / 2 + 2;
      };
      const crossed = (sim: Sim) => onSide(sim, b);
      const label = `${gate.kind} gate (${gate.ref}) door ${s.ref} in ${areaId}`;
      const task: Task = { kind: "go", area: areaId, x: b.x, y: b.y, r: 0.4, why: `pass ${label}` };
      const base: Injection = { area: areaId, pos: a, godMode: true, clearEnemies: true };
      const without = fresh(spec, world, seed, base, hints);
      // Hold nothing the gate wants (the start inventory might).
      without.sim.inject({ items: gate.kind === "key" || gate.kind === "items" ? { [gate.ref]: 0 } : undefined });
      without.bot.runUntil(() => crossed(without.sim), lim.gateSeconds, task);
      const leaked = crossed(without.sim);
      const withReq = fresh(spec, world, seed, { ...base, ...req }, hints);
      withReq.bot.runUntil(() => crossed(withReq.sim), lim.gateSeconds, task);
      const opened = crossed(withReq.sim);
      const pass = !leaked && opened;
      out.checks.push({ kind: "gate", what: label, pass, note: leaked ? "passable without its requirement" : opened ? "" : "did not open with its requirement" });
      const where = placePath(spec, world, areaId, s.x, s.y);
      // A door that repeats the lock of the way on beyond it (the exit past the door checks the same item and
      // count) is said as a warning, not a refusal, only when the player who got past it can also get back:
      // from where the leak left them, with the door still shut and nothing it wants held, the bot walks or
      // jumps back to the near side. Otherwise a player past the door early stands between a shut door and a
      // shut exit, a softlock, and the leak stays an error (stream A's clock tower: a gate tower beside high
      // ground on every world seed).
      const lockedOn = leaked && leakHeldBeyond(gate, exitBeyond(area, s.x, s.y, vertical, b), () => {
        const pl = without.sim.state.entities.find((e) => e.id === without.sim.state.player.entity)!;
        const back = fresh(spec, world, seed, { ...base, pos: { x: pl.x, y: pl.y } }, hints);
        back.sim.inject({ items: { [gate.ref]: 0 } });
        back.bot.runUntil(() => onSide(back.sim, a), lim.gateSeconds * 2, { kind: "go", area: areaId, x: a.x, y: a.y, r: 0.4, why: `come back past ${label}` });
        return onSide(back.sim, a);
      });
      if (leaked) out.issues.push(issue("inject.gate_leaks", where.path, `The ${label} let the player through without ${gate.ref}${lockedOn ? "; the way on stays locked at the exit beyond it, which checks the same gate, and the player can get back" : ""}.`, `Close the way around the door at ${where.where}, or move the door to a chokepoint.`, lockedOn ? "warn" : undefined));
      if (!opened) out.issues.push(issue("inject.gate_open", where.path, `Holding ${gate.ref}, the player still could not get through the ${label} at ${where.where}.`, `Check the door's gate matches what the player is given (${gate.kind} ${gate.ref}).`));
    }
    // Gated exits.
    for (const e of area.exits) {
      if (!e.gate) continue;
      const gate: GateRef = { kind: e.gate.kind, ref: e.gate.ref, n: e.gate.n };
      const req = requirement(gate);
      if (!req) continue;
      if (performance.now() > budgetEnd) { out.skipped!.push("gated exit"); continue; }
      const anchor = area.anchors[`to:${e.toArea}`] ?? { x: e.rect.x + e.rect.w / 2, y: e.rect.y + e.rect.h };
      const start = approach(area, anchor.x, anchor.y);
      const left = (sim: Sim) => sim.state.areaId !== areaId || sim.state.mode === "transition";
      const task: Task = { kind: "go", area: e.toArea, x: 0, y: 0, r: 1e9, why: `leave through ${e.id}` };
      const base: Injection = { area: areaId, pos: start, godMode: true, clearEnemies: true };
      const without = fresh(spec, world, seed, base, hints);
      without.sim.inject({ items: gate.kind === "key" || gate.kind === "items" ? { [gate.ref]: 0 } : undefined });
      without.bot.runUntil(() => left(without.sim), lim.gateSeconds, { kind: "go", area: areaId, x: e.rect.x + e.rect.w / 2, y: e.rect.y + e.rect.h / 2, r: 0.2, why: "walk into the exit" });
      const leaked = left(without.sim);
      const withReq = fresh(spec, world, seed, { ...base, ...req }, hints);
      withReq.bot.runUntil(() => left(withReq.sim), lim.gateSeconds * 2, task);
      const opened = left(withReq.sim);
      const label = `${gate.kind} gate (${gate.ref}) on the exit from ${areaId} to ${e.toArea}`;
      out.checks.push({ kind: "gate", what: label, pass: !leaked && opened, note: leaked ? "passable without its requirement" : opened ? "" : "did not open with its requirement" });
      const ri = spec.regions.findIndex((r) => r.id === area.regionId);
      const ci = ri >= 0 ? spec.regions[ri]!.connections.findIndex((c) => c.to === world.areas[e.toArea]?.regionId) : -1;
      const path = ci >= 0 ? `regions[${ri}].connections[${ci}].gate` : `regions[${ri}]`;
      if (leaked) out.issues.push(issue("inject.gate_leaks", path, `The ${label} let the player leave without ${gate.ref}.`, `Make the exit check its gate.`));
      if (!opened) out.issues.push(issue("inject.gate_open", path, `Holding ${gate.ref}, the player could not take the ${label}.`, `Check the route to the exit and that the gate kind matches what the player is given.`));
    }
  }
  return out;
}

/* ------------------------------------------------------- quest stages */

export function checkStages(spec: GameSpec, world: BuiltWorld, seed: number, hints: PlanHints, starts: { quest: string; stage: number; at: Injection; seconds: number }[], lim = INJECT_LIMITS, budgetEnd = Infinity): InjectResult {
  const out: InjectResult = { issues: [], checks: [], skipped: [] };
  const seen = new Set<string>();
  for (const st of starts) {
    const qi = spec.quests.findIndex((q) => q.id === st.quest);
    const q = spec.quests[qi];
    if (!q?.main) continue;
    const key = `${st.quest}:${st.stage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (performance.now() > budgetEnd) { out.skipped!.push("quest stage"); continue; }
    const { sim, bot } = fresh(spec, world, seed, { ...st.at, godMode: true, ...heldBossAt(spec, world, q.stages[st.stage]!.objective, st.at) }, hints);
    const done = () => {
      const v = sim.state.quests.find((x) => x.id === st.quest);
      return !!v && (v.state === "done" || v.stage > st.stage);
    };
    const r = bot.runUntil(done, stageCap(spec, q.stages[st.stage]?.objective, lim));
    const pass = r.ok;
    const p = sim.state.entities.find((e) => e.id === sim.state.player.entity)!;
    const where = placePath(spec, world, sim.state.areaId, p.x, p.y);
    out.checks.push({ kind: "stage", what: `${st.quest} stage ${st.stage + 1}`, pass, note: pass ? "" : `${r.reason} at ${where.where}` });
    if (!pass) {
      out.issues.push(issue("inject.quest_stage", `quests[${qi}].stages[${st.stage}]`,
        `From the situation where it begins, stage ${st.stage + 1} of ${st.quest} ("${q.stages[st.stage]!.text}") did not complete: ${r.reason}; the player ended at ${where.where}.`,
        `Make the stage's target reachable from where the previous stage leaves the player.`));
    }
  }
  return out;
}

/**
 * Simulated seconds a replayed stage may take: the fixed cap to get there and start, plus what the
 * stage itself asks for, so a longer stage never outruns it (the scarecrow arena's "Survive 12 waves",
 * twelve 45 s waves, against a flat 150 s). A survive stage in a game with waves gets each wave's
 * time limit plus the break after it (logic/waves.ts: a wave ends when its enemies are down or its
 * time runs out, the next comes after a short break); without waves, its n seconds. A defend stage
 * counts only seconds held while under attack: twice its n.
 */
export const WAVE_BREAK_ALLOWANCE = 5;
export function stageCap(spec: GameSpec, o: { type: string; ref: string; n: number } | undefined, lim = INJECT_LIMITS): number {
  if (!o) return lim.stageSeconds;
  if (o.type === "survive") {
    const waved = spec.regions.filter((r) => r.waves && r.enemies.length > 0);
    if (!waved.length) return lim.stageSeconds + o.n;
    const own = waved.find((r) => r.id === o.ref);
    const wave = Math.max(...(own ? [own] : waved).map((r) => r.waves!.seconds));
    return lim.stageSeconds + o.n * (wave + WAVE_BREAK_ALLOWANCE);
  }
  if (o.type === "defend") return lim.stageSeconds + 2 * o.n;
  // A stage that ends with a boss down is replayed against the boss as written, at full health: the balance pass
  // has not run yet, and a boss it later eases (Sting Operation's Hornet Queen, health x0.4) can take an
  // invulnerable bot longer than the flat cap. The fight gets the boss checks' own time on top, so the check stays
  // what it is, whether the stage can be finished from where it begins, and is not a race (GitHub #271: weaker
  // attacks moved that replay from under 150 s to over it, and the easier boss "could not reach the end").
  if (o.type === "defeat" && spec.bosses.some((b) => b.id === o.ref)) return lim.stageSeconds + lim.bossSeconds;
  return lim.stageSeconds;
}

export const injectStage: VerifyStage = {
  name: "inject",
  kind: "dynamic",
  run(ctx) {
    timed(ctx, "inject", () => {
    const d = dyn(ctx);
    const main = d.main;
    if (!main) return;
    const spec = ctx.spec;
    const world = worldFor(ctx, main.seed);
    const end = performance.now() + stageBudget(ctx, 0.3, 800, INJECT_LIMITS.budgetMs);
    const parts = [
      checkBossPhases(spec, world, main.seed, d.hints, main.bot.bossStarts, INJECT_LIMITS, end),
      checkGates(spec, world, main.seed, d.hints, INJECT_LIMITS, end),
      checkStages(spec, world, main.seed, d.hints, main.bot.stageStarts, INJECT_LIMITS, end),
    ];
    const r = injectReport(parts);
    ctx.report.issues.push(...r.issues);
    ctx.report.checklist.push(r.checklist);
    });
  },
};

/**
 * The inject stage's issues and checklist line from its parts. Checks the wall-clock budget skipped are said, as
 * one info issue (inject.budget) and in the checklist note, never counted for or against the game: the verdict is
 * what it was, and a replay under load shows why it ran fewer checks.
 */
export function injectReport(parts: InjectResult[]): { issues: Issue[]; checklist: { id: string; pass: boolean; note: string } } {
  const issues = parts.flatMap((p) => p.issues);
  const checks = parts.flatMap((p) => p.checks);
  const skipped = parts.flatMap((p) => p.skipped ?? []);
  const total = checks.length + skipped.length;
  const byKind = [...new Set(skipped)].map((k) => `${k} ${skipped.filter((x) => x === k).length}`).join(", ");
  const said = skipped.length ? `${skipped.length} of ${total} injection checks were not run for lack of time (kinds: ${byKind})` : "";
  if (said) issues.push(issue("inject.budget", "", `${said}.`, "Nothing to change in the game: run the checks again on a less busy machine to see them."));
  return { issues, checklist: { id: "inject", pass: checks.every((c) => c.pass), note: `${checks.filter((c) => c.pass).length}/${checks.length} injection checks passed${said ? `; ${said}` : ""}` } };
}

/**
 * A defeat stage whose boss the world holds back until the area's last wave (worldgen top/arena.ts, #68): the
 * stage begins once the waves are done, but a snapshot does not carry the area's wave memory, so the injected
 * replay would run every wave again before the boss appears. The boss is brought in as the waves end would
 * (the sim's bossPhase injection of a held boss marks the waves done and spawns it).
 */
export function heldBossAt(spec: GameSpec, world: BuiltWorld, o: { type: string; ref: string }, at: Injection): Pick<Injection, "bossPhase"> {
  if (o.type !== "defeat" || !spec.bosses.some((b) => b.id === o.ref) || !at.area) return {};
  const held = world.areas[at.area]?.spawns.some((sp) => sp.kind === "boss" && sp.ref === o.ref && sp.dormant);
  return held ? { bossPhase: { ref: o.ref, phase: 0 } } : {};
}

/**
 * The exit that lies beyond a door: the nearest exit of the area on the far side (the side of `far`) of the
 * doorway, along the door's crossing axis. A door guards the way to that exit, not to every exit of a hub.
 */
export function exitBeyond<E extends { rect: { x: number; y: number; w: number; h: number } }>(area: { exits: readonly E[] }, x: number, y: number, vertical: boolean, far: { x: number; y: number }): E | undefined {
  const side = vertical ? Math.sign(far.x - x) : Math.sign(far.y - y);
  let best: E | undefined;
  let bestD = Infinity;
  for (const e of area.exits) {
    const c = vertical ? e.rect.x + e.rect.w / 2 - x : e.rect.y + e.rect.h / 2 - y;
    if (Math.sign(c) !== side) continue;
    if (Math.abs(c) < bestD) { bestD = Math.abs(c); best = e; }
  }
  return best;
}

/**
 * Does this exit (the one beyond a door) check the same lock as the door: a key or items gate on the same item
 * and the same count? Then a player past the door early is still stopped at the way on. Side-view key gates are
 * never on exits (worldgen exitGateFor: the door is the only lock), so a key door that leaks stays an error.
 */
/**
 * Is a door's leak held, so a warning rather than an error? Only when the exit beyond the door checks the same
 * lock (same item, same count) AND the player who got past can come back to the near side with the door shut
 * (`cameBack`, a third injection; it runs only when the exit matches). Anything less is a possible softlock.
 */
export function leakHeldBeyond(gate: { kind: string; ref: string; n?: number }, beyond: { gate?: { kind: string; ref?: string; n?: number } } | undefined, cameBack: () => boolean): boolean {
  return exitHoldsLock(beyond, gate) && cameBack();
}

export function exitHoldsLock(exit: { gate?: { kind: string; ref?: string; n?: number } } | undefined, gate: { kind: string; ref: string; n?: number }): boolean {
  return sameLock(exit?.gate, gate);
}
