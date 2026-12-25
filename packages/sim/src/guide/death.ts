import { districtAt, Tile, type GameSpec } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import type { HitOpts } from "../combat/damage";
import { capitalize, indefinite, inPlace, proper } from "./words";

export function deathLine(g: Game, o: HitOpts | null): string {
  return deathCard(g, o).line;
}

export function deathCard(g: Game, o: HitOpts | null): { title: string; line: string } {
  const src = o && o.source ? g.get(o.source) : undefined;
  const owner = src?.kind === "projectile" ? src.proj?.owner : src?.kind === "zone" ? (src.ai.source as number | undefined) : undefined;
  const killer = owner ? g.get(owner) ?? src : src;
  const { what, tip, fell } = cause(g, o, killer);
  const title = fell ? "You fell" : "Knocked down";
  if (loseTextFits(g, killer)) return { title, line: g.spec.lose.text };
  const where = regionHere(g);
  const at = where ? ` ${inPlace(where)}` : "";
  return { title, line: `${capitalize(what)}${at}. ${tip}` };
}

function cause(g: Game, o: HitOpts | null, k: Entity | undefined): { what: string; tip: string; fell?: boolean } {
  const p = g.player;
  const kind = o?.kind;
  if (k?.kind === "boss") {
    const name = proper(g.spec.bosses.find((b) => b.id === k.ref)?.name || "the boss");
    return { what: `${name} knocked you down`, tip: `Watch for its warning before each attack, dodge it, then hit ${name} while it recovers.` };
  }
  if (k?.kind === "enemy") {
    const name = indefinite(g.spec.enemies.find((e) => e.id === k.ref)?.name || "an enemy");
    if (kind === "shot") return { what: `${name} shot you down`, tip: "Watch for its aim line, step aside before it fires, then close in and strike." };
    if (kind === "area") return { what: `${name} caught you in a blast`, tip: "Step out of the marked ground before it goes off." };
    return { what: `${name} knocked you down`, tip: "Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can." };
  }
  if (k?.kind === "vehicle") {
    const name = indefinite(g.spec.vehicles?.find((v) => v.id === k.ref)?.name || "vehicle");
    return { what: `${name} ran you down`, tip: "Keep to the pavement and watch the road before you cross." };
  }
  if (k?.kind === "creature") {
    const name = indefinite(g.spec.creatures?.find((c) => c.id === k.ref)?.name || "wild animal");
    return { what: `${name} knocked you down`, tip: "Keep your distance from wild animals, or fight them with full health." };
  }
  if (k?.kind === "ped") return { what: "A passer-by knocked you down", tip: "Leave people alone, or be ready to fight back." };
  if (k?.kind === "object") {
    const name = indefinite(g.spec.objects.find((x) => x.id === k.ref)?.name || (k.variant || "trap").replace(/_/g, " "));
    return { what: `${name} knocked you down`, tip: "Watch its rhythm and pass while it is off." };
  }
  if (kind === "hazard") {
    const pit = !g.side && g.grid.atf(p.x, p.y) === Tile.Pit;
    if (pit || (g.side && p.y > g.grid.h)) return { what: "You fell", tip: "Look before you jump, and land on solid ground.", fell: true };
    if (g.spec.open) return { what: "The fall knocked you down", tip: "Climb down where it is low instead of jumping.", fell: true };
    return { what: "The spikes knocked you down", tip: "Go around the spikes, or dash over them." };
  }
  if (kind === "status") {
    const what = p.burnT > 0 ? "The flames burned you down" : p.poisonT > 0 ? "The poison wore you down" : "Your wounds wore you down";
    return { what, tip: "Heal before you go on, and keep away from what hurt you." };
  }
  return { what: "You went down", tip: "Heal up before the next fight and try again." };
}

function loseTextFits(g: Game, k: Entity | undefined): boolean {
  const text = g.spec.lose.text?.trim();
  if (!text) return false;
  const lower = text.toLowerCase();
  const named = g.spec.bosses.filter((b) => b.name && lower.includes(b.name.toLowerCase())).map((b) => b.id);
  const finals = named.length ? named : finalBoss(g.spec);
  if (!finals.length) return false;
  if (k?.kind === "boss" && finals.includes(k.ref)) return true;
  const here = regionIdHere(g);
  if (!g.spec.regions.some((r) => r.id === here && !!r.boss && finals.includes(r.boss))) return false;
  return (g.d.state.entities as Entity[]).some((e) => e.kind === "boss" && finals.includes(e.ref) && !!e.boss && e.boss.st !== "dormant" && e.hp > 0);
}

function finalBoss(spec: GameSpec): string[] {
  if (spec.win.kind === "boss" && spec.win.ref) return [spec.win.ref];
  const last = [...spec.regions].reverse().find((r) => !!r.boss);
  return last?.boss ? [last.boss] : [];
}

function regionIdHere(g: Game): string {
  return g.area.open ? districtAt(g.area, g.player.x, g.player.y) : g.area.regionId;
}

function regionHere(g: Game): string {
  const id = regionIdHere(g);
  return g.spec.regions.find((r) => r.id === id)?.name ?? "";
}

export function timeUpLine(g: Game): string {
  const text = g.spec.lose.text?.trim() ?? "";
  const lower = text.toLowerCase();
  const names = [...g.spec.bosses.map((b) => b.name), ...g.spec.enemies.map((e) => e.name)].filter((n) => n && n.trim().length > 2);
  if (text && !names.some((n) => lower.includes(n.toLowerCase()))) return text;
  return "Time ran out. Follow the marker straight to the next step and leave side paths for later.";
}
