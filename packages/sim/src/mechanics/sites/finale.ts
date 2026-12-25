import { ESCAPE_TUNING, Tile, type GuideView, type Site, type SiteChase } from "@gen/spec";
import { memory } from "../../area";
import { hurtPlayer } from "../../combat/damage";
import type { Entity } from "../../entity";
import { definite } from "../../guide/words";
import type { Game } from "../../game";
import { endGame, requestTransition } from "../../modes";
import { hazardDamage } from "../../stats";
import { timeStopped } from "../power/time";
import { currentSite, sitesData } from "./state";
import { putBack, repaint } from "./back";

export const finaleArea = (g: Game): string => {
  for (const id in g.world.areas) if (g.world.areas[id]!.sites?.some((s) => s.role === "finale")) return id;
  return "";
};

export const FINALE_BANNER: Record<string, { text: string; sub: string }> = {
  escape: { text: "Get out", sub: "The place is falling apart behind you." },
  mastery: { text: "One last stretch", sub: "Nobody gets out of here without {name}." },
  duel: { text: "One left", sub: "Its guard only drops when you use {name} close to it." },
  siege: { text: "Hold them off", sub: "Their guard only drops when you use {name} close to them." },
  verdict: { text: "One last stretch", sub: "Nobody gets out of here without {name}." },
};

export function holdForFinale(g: Game, result: "won" | "lost", text: string): boolean {
  if (result !== "won") return false;
  const d = sitesData(g);
  if (d.finale?.state === "done") return false;
  if (d.finale) return true;
  if (!finaleArea(g)) return false;
  d.finale = { text, state: "wait" };
  return true;
}

export function finaleGuide(g: Game): GuideView | undefined {
  const d = sitesData(g);
  if (d.finale?.state !== "in") return undefined;
  const next = g.area.sites?.find((s) => s.role === "finale" && !d.solved.includes(`${g.area.id}/${s.id}`));
  if (!next) return undefined;
  const foe = next.duel ? (g.d.state.entities as Entity[]).find((e) => e.kind === "enemy" && e.alive && e.ai.duel === `${g.area.id}/${next.id}`) : undefined;
  const last = g.area.sites![g.area.sites!.length - 1]!;
  const name = foe && g.spec.enemies.find((e) => e.id === foe.ref)?.name;
  const chased = !!chaseOf(g);
  return {
    instruction: name ? `Defeat ${definite(name)}.` : chased ? `Run to the ${g.side ? "right" : "north"} end.` : `Get to the ${g.side ? "right" : "north"} end.`,
    reason: name ? `Use ${g.spec.signature!.name} close to it to open its guard.` : chased ? "The place is falling apart behind you." : "",
    target: name ? { area: g.area.id, x: foe!.x, y: foe!.y, label: name, entity: foe!.id } : { area: g.area.id, ...last.goal, label: "the way out" },
  };
}

export function finaleTick(g: Game): void {
  const d = sitesData(g);
  const f = d.finale;
  if (!f || f.state === "done") return;
  const to = finaleArea(g);
  if (f.state === "wait") {
    if (g.area.id !== to) return requestTransition(g, to, "start");
    f.state = "in";
    const kind = g.spec.signature!.finale;
    const fought = g.area.sites!.some((x) => x.duel);
    const b = FINALE_BANNER[(kind === "duel" || kind === "siege") && !fought ? "mastery" : kind]!;
    g.emit({ t: "banner", text: b.text, sub: b.sub.replace("{name}", g.spec.signature!.name) });
  }
  if (g.area.id !== to || !g.player.alive) return;
  if (g.area.sites!.every((s) => d.solved.includes(`${to}/${s.id}`))) {
    f.state = "done";
    endGame(g, "won", f.text);
  }
}

export function chaseTick(g: Game): void {
  const d = sitesData(g);
  const lead = chaseOf(g);
  if (!lead?.chase || !g.player.alive) return;
  const c = lead.chase;
  const toward = c.to >= c.from ? 1 : -1;
  if (d.front === null) return startFront(g, c.from, c);
  if (!g.area.sites!.some((s) => !d.solved.includes(`${g.area.id}/${s.id}`))) return;
  if (timeStopped(g)) return;
  d.frontT += g.dt;
  if (d.frontT < ESCAPE_TUNING.grace) return;
  const was = d.front;
  d.front += c.speed * toward * g.dt;
  if (Math.floor(was) !== Math.floor(d.front)) fallAway(g, c, d.front);
  const at = c.axis === "x" ? g.player.x : g.player.y;
  if ((d.front - at) * toward < 0) return;
  hurtPlayer(g, hazardDamage(g.spec, g.d.state.player.maxHp, g.balance), { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  if (!g.player.alive) return;
  const here = currentSite(g, 1) ?? lead;
  putBack(g, here);
  const entry = here.entry!;
  startFront(g, (c.axis === "x" ? entry.x : entry.y) - toward * (c.gap ?? ESCAPE_TUNING.gap), c);
}

const lineOf = (g: Game, c: SiteChase, at: number): number[] => {
  const { w, h } = g.area;
  const k = Math.floor(at);
  if (k < 1 || k >= (c.axis === "x" ? w : h) - 1) return [];
  return Array.from({ length: c.axis === "x" ? h : w }, (_, j) => (c.axis === "x" ? j * w + k : k * w + j));
};

function fallAway(g: Game, c: SiteChase, at: number): void {
  const mem = memory(g, g.area.id).tiles;
  const gone = g.side ? Tile.Empty : Tile.Pit;
  const cells = lineOf(g, c, at);
  for (const i of cells) mem[i] = g.grid.tiles[i] = gone;
  if (!cells.length) return;
  g.grid.touch();
  g.shake(ESCAPE_TUNING.shake);
  const k = Math.floor(at) + 0.5;
  const p = g.player;
  g.emit({ t: "object", id: 0, ref: "tile", type: "breakable", state: "break", x: c.axis === "x" ? k : p.x, y: c.axis === "x" ? p.y : k });
}

export function startFront(g: Game, at: number, c: SiteChase): void {
  const d = sitesData(g);
  d.front = at;
  d.frontT = 0;
  const mem = memory(g, g.area.id).tiles;
  const toward = c.to >= c.from ? 1 : -1;
  let any = false;
  const last = (c.axis === "x" ? g.area.w : g.area.h) - 2;
  for (let k = Math.max(1, Math.min(last, Math.floor(at) + toward)); k >= 1 && k <= last; k += toward)
    for (const i of lineOf(g, c, k)) if (mem[i] !== undefined) {
      delete mem[i];
      g.grid.tiles[i] = g.area.tiles[i]!;
      any = true;
    }
  if (!any) return;
  g.grid.touch();
  repaint(g);
}

export const chaseOf = (g: Game): Site | undefined => g.area.sites?.find((s) => s.chase);
