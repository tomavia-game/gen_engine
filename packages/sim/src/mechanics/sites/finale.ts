import { ESCAPE_TUNING, type Site } from "@gen/spec";
import { hurtPlayer } from "../../combat/damage";
import type { Game } from "../../game";
import { endGame, requestTransition } from "../../modes";
import { hazardDamage } from "../../stats";
import { timeStopped } from "../power/time";
import { currentSite, sitesData } from "./state";
import { putBack } from "./back";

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

export function finaleTick(g: Game): void {
  const d = sitesData(g);
  const f = d.finale;
  if (!f || f.state === "done") return;
  const to = finaleArea(g);
  if (f.state === "wait") {
    if (g.area.id !== to) return requestTransition(g, to, "start");
    f.state = "in";
    const b = FINALE_BANNER[g.spec.signature!.finale]!;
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
  const lead = g.area.sites?.find((s) => s.chase);
  if (!lead?.chase || !g.player.alive) return;
  const c = lead.chase;
  const toward = c.to >= c.from ? 1 : -1;
  if (d.front === null) return startFront(g, c.from);
  if (!g.area.sites!.some((s) => !d.solved.includes(`${g.area.id}/${s.id}`))) return;
  if (timeStopped(g)) return;
  d.frontT += g.dt;
  if (d.frontT < ESCAPE_TUNING.grace) return;
  d.front += c.speed * toward * g.dt;
  const at = c.axis === "x" ? g.player.x : g.player.y;
  if ((d.front - at) * toward < 0) return;
  hurtPlayer(g, hazardDamage(g.spec, g.d.state.player.maxHp, g.balance), { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
  if (!g.player.alive) return;
  const here = currentSite(g, 1) ?? lead;
  putBack(g, here);
  const entry = here.entry!;
  startFront(g, (c.axis === "x" ? entry.x : entry.y) - toward * ESCAPE_TUNING.gap);
}

export function startFront(g: Game, at: number): void {
  const d = sitesData(g);
  d.front = at;
  d.frontT = 0;
}

export const chaseOf = (g: Game): Site | undefined => g.area.sites?.find((s) => s.chase);
