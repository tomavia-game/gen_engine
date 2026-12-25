import { SITE_TUNING, type PowerId, type PowerUse, type Site } from "@gen/spec";
import type { Game } from "../../game";
import { siteKey, type SitesData } from "./state";

const WHEN: Record<PowerUse, (name: string) => string> = {
  tap: (n) => `Press {power} for ${n}.`,
  hold: (n) => `Hold {power} for ${n}.`,
  land: (n) => `${n} happens every time you land from a jump.`,
  strike: (n) => `${n} happens every time you hit something.`,
  beat: (n) => `${n} happens by itself on a steady beat.`,
};

const WHAT: Record<PowerId, string> = {
  gravity_flip: "You fall to the ceiling and walk there until you turn back.",
  time_stop: "Everything but you stands still for a moment.",
  recall: "You snap back to where you stood a few seconds ago.",
  world_swap: "Walls and floors of one version of the place are gone in the other.",
  size_shift: "Small, you fit through low gaps. Full size, you are heavy and hit harder.",
  pour: "Throw it where you aim.",
};

const STUCK: Record<string, string> = {
  ceiling_walk: "Cross the gap on the ceiling.",
  over_wall: "Go over the wall on the ceiling, then turn back for the next one.",
  spike_weave: "Turn over in the clear spots between the spikes.",
  block_lift: "The loose block falls up with you and presses the plate, which holds the door open.",
  timed_gate: "Pull the lever, stop time at once, and run through the door before time starts again.",
  flicker_bridge: "Wait until the bridge appears, stop time, and cross.",
  two_spans: "The two bridges take turns. Stop time when the one in front of you appears, cross to the middle, and do it again.",
  shot_steps: "Stop time while the stones are over the gap and cross on them.",
  far_lever: "Walk from the door to the lever, pull it, and snap back to the door before it shuts.",
  burnt_bridge: "The lever drops the bridge behind you. Pull it, then snap back to the side you came from.",
  drop_lever: "Drop down, pull the lever, and snap back up.",
  vault: "The door shuts behind you. Pull the lever inside, then snap back out.",
  twin_vaults: "Both rooms shut behind you. Pull the lever in one, snap back out, then do the other.",
  ghost_walls: "Each wall is only there in one version of the place. Swap at every wall.",
  split_bridge: "Each stretch of the bridge is only there in one version. Swap on the solid ground between them.",
  thorn_halls: "The thorns are only there in one version of the place. Swap before each row.",
  tower: "Swap on every ledge to make the next one appear.",
  crawl: "Shrink and go through the low gap.",
  thin_floor: "The thin floor only holds you while you are small.",
  heavy_plate: "The plate only sinks when you stand on it at full size.",
  brush_wall: "Set fire to the dry brush and stand back while it burns.",
  tinder_bridge: "The bridge burns too. Cross it first, then light the brush from the far side.",
  slab_rope: "Burn the rope. The slab it holds will fall and make a bridge.",
  ice_gate: "Throw fire at the ice until the way is open.",
  fill_trench: "Fill the trench with water. The water carries the charge across to the lock.",
  hot_bars: "The bars are red hot. Cool them and they crack. Then put out the flames behind them.",
  freeze_pool: "Freeze the water in front of you and cross the ice before it melts.",
  socket_line: "Throw at the metal strip. The charge runs along it to the lock.",
  own_floor: "The metal floor carries the charge to you too. Stand on the stone before you throw.",
  oil_fuse: "A charge lights oil. Throw it at the oil from far away and let the fire reach the brush.",
  eye_gate: "The gate stays shut while the eye sees you. Throw smoke in front of it and walk up.",
  two_eyes: "Each gate has its own eye. Throw smoke in front of each one.",
  oil_torch: "Pour a line of oil from the brush to the torch, then stand back.",
  oil_on_water: "Oil floats on water and still burns. Pour it from the brush to the torch, then stand back.",
  flood_and_charge: "Fill the trench with water first. Then charge the water.",
  long_fuse: "Pour the oil first, then light it from far away.",
  duel: "Its guard drops for a moment when you use {name} close to it. Strike then.",
  siege: "Their guard drops for a moment when you use {name} close to them. Strike then.",
};

export const powerLesson = (g: Game, power: PowerId): string => {
  const s = g.spec.signature!;
  return `${WHEN[s.use](s.name)} ${WHAT[power]}`;
};

export const siteHow = (g: Game, s: Site): string => (STUCK[s.kind] ?? "").replace("{name}", g.spec.signature!.name);

export function siteHints(g: Game, s: Site, d: SitesData): void {
  if (!s.required && s.role !== "bonus") return;
  const lesson = `power:${s.power}`;
  if (!g.d.hints.includes(lesson) && d.hereT > 0.6) {
    g.hint(lesson, powerLesson(g, s.power));
    d.hereT = 0;
  }
  const key = `site:${siteKey(g.area, s)}`;
  if (d.hereT < SITE_TUNING.stuckHint || g.d.hints.includes(key)) return;
  const how = siteHow(g, s);
  if (how) g.hint(key, how);
}
