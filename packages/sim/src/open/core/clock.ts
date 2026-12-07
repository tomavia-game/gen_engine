/**
 * The clock, day and night (docs/OPENWORLD.md, "Clock, day and night, spawning").
 *
 * The hour advances with play time at 24 hours per CLOCK.dayLength[tier] seconds. Phase
 * changes emit a `clock` event, fire `night_began` / `day_began`, and set the lighting of
 * the open area (interiors keep their own). Every whole hour fires `time_of_day`. Before a
 * dangerous night a warning hint shows at least CLOCK.duskWarning seconds ahead, earlier
 * when the player is far from shelter (night.ts), and says where to go.
 *
 * Sleeping (bed or safehouse) enters mode "sleep": the clock runs to CLOCK.wake over
 * CLOCK.sleepSeconds, then the player is healed, the respawn point set and a save emitted.
 */
import { CLOCK, DT, type ClockView } from "@gen/spec";
import { Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { setCheckpoint } from "../../modes";
import { core, phaseOf, type CoreData } from "./data";
import { atShelter, carriedLight, dangerousNights, eveningOf, nearestShelter, nightPressing, secondsToNight, sheltered, warnLead } from "./night";
import { emitSave } from "./save";

const tierIdx = (n: number) => Math.max(0, Math.min(4, Math.round(n) - 1));

/** Seconds of play per 24-hour day. */
export function dayLength(g: Game): number {
  return CLOCK.dayLength[tierIdx(g.spec.open?.clock.dayLength ?? 3)]!;
}

/** Hours per second of play. */
const rate = (g: Game) => 24 / dayLength(g);

/** Lighting of the open area for a phase. */
export function phaseLighting(phase: CoreData["phase"]): string {
  return phase === "night" ? "night" : phase === "day" ? "day" : "dusk";
}

/** Sun light 0 (midnight) to 1 (noon), smooth, without transcendental functions. */
export function sunAt(hour: number): number {
  const x = 1 - Math.abs(hour - 12) / 12;
  return Math.round(x * x * (3 - 2 * x) * 1000) / 1000;
}

export function clockView(c: CoreData, out: ClockView): void {
  out.hour = Math.round(c.hour * 1000) / 1000;
  out.day = c.day;
  out.phase = c.phase;
  out.sun = sunAt(c.hour);
}

/**
 * Move the clock forward by `hours`, firing every whole-hour and phase change on the way.
 * Used by play time, sleep and set_time, so rules see the same signals in all three.
 */
export function advanceClock(g: Game, hours: number): void {
  const c = core(g);
  let left = hours;
  // Step whole-hour boundaries one at a time; at most 24 per call in practice.
  while (left > 0) {
    const next = Math.floor(c.hour) + 1;
    const step = Math.min(left, next - c.hour);
    c.hour += step;
    left -= step;
    if (c.hour >= next - 1e-9) {
      c.hour = next;
      if (c.hour >= 24) {
        c.hour = 0;
        c.day++;
      }
      g.signal("time_of_day", "", c.hour);
    }
    setPhase(g, phaseOf(c.hour));
  }
}

/** Jump the clock to an hour without firing hour signals (injection), but keeping phase and lighting right. */
export function setHour(g: Game, hour: number): void {
  const c = core(g);
  c.hour = ((hour % 24) + 24) % 24;
  setPhase(g, phaseOf(c.hour));
}

function setPhase(g: Game, phase: CoreData["phase"]): void {
  const c = core(g);
  if (phase === c.phase) return;
  c.phase = phase;
  g.emit({ t: "clock", phase, day: c.day });
  if (phase === "night") g.signal("night_began", "", c.day);
  else if (phase === "dawn") g.signal("day_began", "", c.day);
  applyLighting(g);
}

/** The open area's lighting follows the phase; interiors keep theirs. */
export function applyLighting(g: Game): void {
  if (!g.area.open) return;
  const s = g.d.state;
  const want = phaseLighting(core(g).phase);
  if (s.lighting === want) return;
  s.lighting = want;
  g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
}

/** Ticks between checks of the walk to shelter while the dusk warning may be due. */
const WARN_CHECK = 15;

/**
 * Per playing tick: advance with play time and warn before a dangerous night, early enough
 * to walk back to shelter from where the player is (night.ts, `warnLead`), and mark the
 * evening once the player has got to shelter (`safeNight`).
 */
export function tickClock(g: Game): void {
  const c = core(g);
  advanceClock(g, g.dt * rate(g));
  if (!dangerousNights(g)) return;
  // Got to shelter after the warning (or at night): the guide stops sending the player back tonight.
  if (g.d.state.tick % WARN_CHECK === 0 && nightPressing(g) && c.safeNight !== eveningOf(g) && atShelter(g, g.player.x, g.player.y)) c.safeNight = eveningOf(g);
  if (c.warned === c.day) return;
  const left = secondsToNight(g, rate(g));
  if (left <= 0 || left > CLOCK.warnMax) return;
  // The walk home is measured every few ticks (not every one); the floor is exact.
  if (left > CLOCK.duskWarning && g.d.state.tick % WARN_CHECK !== 0) return;
  if (left > CLOCK.duskWarning && (!g.area.open || left > warnLead(g))) return;
  c.warned = c.day;
  g.emit({ t: "hint", about: "night", text: nightWarning(g, left) });
}

/** "Night falls in about 50 seconds." and what to do, from where the player stands. */
export function nightWarning(g: Game, left: number): string {
  const sleep = g.spec.open?.clock.sleep ?? true;
  const soon = `Night falls in about ${Math.max(10, Math.round(left / 10) * 10)} seconds.`;
  const p = g.player;
  const s = g.area.open && !sheltered(g, p.x, p.y) ? nearestShelter(g, p.x, p.y) : null;
  if (s) {
    const light = carriedLight(g);
    return `${soon} Go back to ${s.label} now${light ? `, or place ${indefiniteName(light.name)} and stay in its light` : ""}.`;
  }
  return sleep ? `${soon} Stay in the light, or sleep in a bed until morning.` : `${soon} Stay in the light until morning.`;
}

const indefiniteName = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;

/* ------------------------------------------------------------------ sleep */

/** Can the player sleep now? Returns "" when yes, else the reason in plain words. */
export function sleepBlocker(g: Game): string {
  if (!(g.spec.open?.clock.sleep ?? true)) return "You cannot sleep here.";
  const h = core(g).hour;
  if (!(h >= CLOCK.sleepFrom || h < CLOCK.sleepUntil)) return "You can only sleep in the evening or at night.";
  const p = g.player;
  const r2 = CLOCK.sleepClear * CLOCK.sleepClear;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.alive && e.team === Team.Hostile && (e.kind === "enemy" || e.kind === "boss") && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < r2) {
      return "You cannot sleep with enemies nearby.";
    }
  }
  return "";
}

/** Begin sleeping until CLOCK.wake. The caller checked `sleepBlocker`. */
export function startSleep(g: Game): void {
  const c = core(g);
  const hours = (CLOCK.wake - c.hour + 24) % 24;
  const s = g.d.state;
  c.sleep = { t: 0, hours, from: c.hour };
  s.mode = "sleep";
  g.player.vx = g.player.vy = 0;
}

/** Mode "sleep", once per step: run the clock fast, then wake. */
export function tickSleep(g: Game): void {
  const c = core(g);
  const sl = c.sleep;
  const s = g.d.state;
  if (!sl) {
    s.mode = "playing";
    return;
  }
  const before = Math.min(1, sl.t / CLOCK.sleepSeconds);
  sl.t += DT;
  const after = Math.min(1, sl.t / CLOCK.sleepSeconds);
  advanceClock(g, (after - before) * sl.hours);
  if (after < 1) return;
  c.sleep = null;
  s.mode = "playing";
  const p = g.player;
  setCheckpoint(g, p.x, p.y, true);
  rememberRest(g, p.x, p.y);
  emitSave(g);
}

/** Record a bed or safehouse as a respawn point (once per spot). */
export function rememberRest(g: Game, x: number, y: number): void {
  const c = core(g);
  const area = g.area.id;
  if (c.rests.some((r) => r.area === area && Math.abs(r.x - x) < 2 && Math.abs(r.y - y) < 2)) return;
  c.rests.push({ area, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
}
