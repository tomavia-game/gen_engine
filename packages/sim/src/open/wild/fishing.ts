/**
 * Fishing (tool kind `rod`, creatures of kind `fish`, POI kind `fishing`).
 *
 * With a rod in the inventory, interact facing water within NEEDS.castReach casts the
 * line. A bite comes NEEDS.biteMin..biteMax seconds later (sooner with a better rod and
 * near a fishing spot) and must be answered with interact within NEEDS.biteWindow; the
 * catch is a fish of the district (by abundance) and gives its drops. Answering before
 * the bite, waiting too long, walking off or swinging reels the line in empty. Every step
 * emits the `fish` event.
 */
import { NEEDS, Tile, districtAt, type Creature } from "@gen/spec";
import type { Game } from "../../game";
import { bestTool } from "../survival/tools";
import { indefinite } from "../../guide/words";
import { giveDrops } from "./creatures";
import { say, wd, wildSpec } from "./data";
import { skyAt } from "../../world/sky";

/** The best rod held (item id "" and tier 0 for none). */
export function rodHeld(g: Game): { item: string; tier: number } {
  return wildSpec(g.spec).rod ? bestTool(g, "rod") : { item: "", tier: 0 };
}

/**
 * The water tile in front of the player within NEEDS.castReach, as the bobber point; null when none.
 * Open sky (an airy islands channel, Water for collision) is not water: nothing is cast into it.
 */
export function waterAhead(g: Game): { x: number; y: number } | null {
  const a = g.area;
  if (!a.open) return null;
  const p = g.player;
  const cx = Math.cos(p.dir);
  const cy = Math.sin(p.dir);
  for (let s = 0.8; s <= NEEDS.castReach + 1e-6; s += 0.4) {
    const x = p.x + cx * s;
    const y = p.y + cy * s;
    if (g.grid.atf(x, y) === Tile.Water && !skyAt(a, Math.floor(x), Math.floor(y))) return { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
  }
  return null;
}

/** Fish that live where the bobber is: those named for its district, else every fish named for no region. */
export function fishHere(g: Game, x: number, y: number): Creature[] {
  const fish = wildSpec(g.spec).fish;
  const region = g.area.open ? districtAt(g.area, x, y) : "";
  const named = fish.filter((c) => c.regions.length && c.regions.includes(region));
  return named.length ? named : fish.filter((c) => !c.regions.length);
}

/** Near a fishing spot (POI kind fishing)? */
function nearSpot(g: Game, x: number, y: number): boolean {
  for (const poi of g.area.open?.pois ?? []) {
    if (poi.kind !== "fishing") continue;
    if ((poi.x - x) ** 2 + (poi.y - y) ** 2 <= NEEDS.spotRadius ** 2) return true;
  }
  return false;
}

/** Cast the line onto water ahead. Returns "" or why not. */
export function cast(g: Game): string {
  const rod = rodHeld(g);
  if (!rod.item) return "You need a fishing rod.";
  const w = waterAhead(g);
  if (!w) return "Face the water to cast.";
  const d = wd(g);
  let wait = NEEDS.biteMin + g.rand() * (NEEDS.biteMax - NEEDS.biteMin);
  wait *= Math.max(0.4, 1 - NEEDS.rodTierBite * (rod.tier - 1));
  if (nearSpot(g, w.x, w.y)) wait *= NEEDS.spotBite;
  const p = g.player;
  d.line = { state: "wait", x: w.x, y: w.y, px: p.x, py: p.y, biteAt: g.d.playTime + wait, endAt: g.d.playTime + wait + NEEDS.biteWindow };
  g.emit({ t: "fish", state: "cast", item: rod.item });
  g.hint("fishing", "Wait for a bite, then press {interact} at once to reel it in.");
  return "";
}

/** Interact while the line is out: catch on a bite, else reel in empty. */
export function reel(g: Game): "catch" | "miss" | "none" {
  const d = wd(g);
  const line = d.line;
  if (!line) return "none";
  d.line = null;
  const rod = rodHeld(g).item;
  if (line.state !== "bite") {
    g.emit({ t: "fish", state: "miss", item: rod });
    say(g, "fishing", "Too early. Wait until the float dips, then press {interact}.");
    return "miss";
  }
  const pool = fishHere(g, line.x, line.y);
  const c = pick(g, pool);
  if (!c) {
    g.emit({ t: "fish", state: "miss", item: rod });
    say(g, "fishing", "Nothing lives in this water.");
    return "miss";
  }
  const item = c.drops[0]?.item ?? "";
  d.caught[c.id] = (d.caught[c.id] ?? 0) + 1;
  giveDrops(g, c, { x: line.x, y: line.y });
  g.emit({ t: "fish", state: "catch", item });
  g.emit({ t: "toast", text: `You caught ${indefinite(c.name)}.` });
  return "catch";
}

function pick(g: Game, pool: Creature[]): Creature | undefined {
  if (pool.length <= 1) return pool[0];
  let total = 0;
  for (const c of pool) total += c.abundance;
  let r = g.rand() * total;
  for (const c of pool) {
    r -= c.abundance;
    if (r <= 0) return c;
  }
  return pool[pool.length - 1];
}

/** World hook: the bite comes and goes; walking off or attacking reels in. */
export function tickFishing(g: Game): void {
  const d = wd(g);
  const line = d.line;
  if (!line) return;
  const p = g.player;
  const now = g.d.playTime;
  const moved = (p.x - line.px) ** 2 + (p.y - line.py) ** 2 > 1.5 * 1.5;
  if (moved || !g.area.open || g.d.pl.swing || !p.alive || !rodHeld(g).item) {
    d.line = null;
    g.emit({ t: "fish", state: "miss", item: "" });
    return;
  }
  if (line.state === "wait" && now >= line.biteAt) {
    line.state = "bite";
    g.emit({ t: "fish", state: "bite", item: "" });
  } else if (line.state === "bite" && now > line.endAt) {
    d.line = null;
    g.emit({ t: "fish", state: "miss", item: "" });
    say(g, "fishing", "It got away. Cast again with {interact} and press it as soon as the float dips.");
  }
}
