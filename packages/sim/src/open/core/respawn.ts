/**
 * Death and respawn in an open world (docs/OPENWORLD.md, "Death and respawn").
 *
 * When the player falls the core picks the nearest respawn point (the home; discovered
 * safehouses and clinics; beds and safehouse objects the player used), takes
 * ECONOMY.deathCost[spec.open.deathCost] percent of the money, and lets the core respawn
 * there. Items and tools stay. On respawn the counter `respawns` goes up and
 * `respawnAt` records the time: other systems react to that (S3 clears the wanted level
 * and ignores crimes for WANTED.respawnGrace, S5 fails an active timed or escort stage).
 * Nothing hostile spawns for OPEN_FAIR.respawnGrace, and ambient enemies near the
 * respawn point leave.
 */
import { ECONOMY, OPEN_FAIR } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { takeItem } from "../../logic/items";
import { itemCount } from "../../guide/names";
import { knowledge } from "../../guide";
import { core, openArea, type RestPoint } from "./data";
import { poiKind } from "./poi";
import { ambientKind } from "./ambient";

/** Where a point of any area is on the open map: itself in the open area, its building's door inside an interior. */
export function worldPoint(g: Game, area: string, x: number, y: number): { x: number; y: number } | null {
  const a = openArea(g);
  if (!a) return null;
  if (area === a.id) return { x, y };
  const poi = a.open!.pois.find((p) => p.interior === area);
  if (poi) return poi.door ?? { x: poi.x, y: poi.y };
  const door = a.anchors[`door:${area}`];
  return door ?? null;
}

/** Respawn candidates in the order they were unlocked. */
export function respawnPoints(g: Game): RestPoint[] {
  const a = openArea(g);
  const out: RestPoint[] = [];
  if (!a) return out;
  const c = core(g);
  const home = g.spec.open?.home ?? "";
  for (const poi of a.open!.pois) {
    const ok = poi.id === home || (poiKind(poi.kind).respawn && c.found.includes(poi.id));
    if (!ok) continue;
    const at = poi.door ?? poi;
    out.push({ area: a.id, x: at.x, y: at.y });
  }
  for (const r of c.rests) out.push(r);
  return out;
}

/** Mode "dead" seen for the first time: choose where to wake and take the cost. */
export function handleDeath(g: Game): void {
  const c = core(g);
  if (c.dying || g.spec.lose.death === "permadeath") return;
  c.dying = true;
  const at = worldPoint(g, g.area.id, g.player.x, g.player.y);
  if (at) {
    let best: RestPoint | null = null;
    let bd = Infinity;
    for (const r of respawnPoints(g)) {
      const w = worldPoint(g, r.area, r.x, r.y);
      if (!w) continue;
      const d = (w.x - at.x) ** 2 + (w.y - at.y) ** 2;
      if (d < bd) {
        bd = d;
        best = r;
      }
    }
    if (best) g.d.checkpoint = { area: best.area, x: best.x, y: best.y };
  }
  const currency = g.spec.progression.currency;
  const pct = ECONOMY.deathCost[Math.max(0, Math.min(5, g.spec.open?.deathCost ?? 0))] ?? 0;
  const have = currency ? g.d.state.player.inventory[currency] ?? 0 : 0;
  const lose = Math.floor((have * pct) / 100);
  if (lose > 0) {
    takeItem(g, currency, lose);
    g.emit({ t: "money", n: -lose, total: have - lose });
    // #134: the down card says what the knockout cost, not only what caused it.
    const s = g.d.state;
    if (s.deathText) s.deathText = `${s.deathText} It cost you ${itemCount(knowledge(g), currency, lose)}.`;
  }
}

/** First playing tick after a respawn: grace starts, ambient enemies near the player leave. */
export function afterRespawn(g: Game): void {
  const c = core(g);
  if (!c.dying || !g.player.alive) return;
  c.dying = false;
  c.respawns++;
  c.respawnAt = g.d.playTime;
  const p = g.player;
  const R2 = OPEN_FAIR.minSpawnDistance * OPEN_FAIR.minSpawnDistance;
  for (const e of g.d.state.entities as Entity[]) {
    if (ambientKind(e) && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < R2) g.remove(e);
  }
}
