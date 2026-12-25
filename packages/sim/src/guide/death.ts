import { districtAt, Tile, type GameSpec } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import type { HitOpts } from "../combat/damage";
import { playerCanFight } from "../rooms";
import { capitalize, indefinite, inPlace, proper } from "./words";

export function deathLine(g: Game, o: HitOpts | null): string {
  return deathCard(g, o).line;
}

export function deathCard(g: Game, o: HitOpts | null): { title: string; line: string } {
  const src = o && o.source ? g.get(o.source) : undefined;
  const owner = src?.kind === "projectile" ? src.proj?.owner : src?.kind === "zone" ? (src.ai.source as number | undefined) : undefined;
  const killer = owner ? g.get(owner) ?? src : src;
  const { what, tips, fell } = cause(g, o, killer);
  const tip = tips[g.d.state.stats.deaths % tips.length]!;
  const title = fell ? "You fell" : "Knocked down";
  if (loseTextFits(g, killer)) return { title, line: g.spec.lose.text };
  const where = regionHere(g);
  const at = where ? ` ${inPlace(where)}` : "";
  return { title, line: `${capitalize(what)}${at}. ${tip}` };
}

function cause(g: Game, o: HitOpts | null, k: Entity | undefined): { what: string; tips: string[]; fell?: boolean } {
  const p = g.player;
  const kind = o?.kind;
  const fights = playerCanFight(g);
  if (k?.kind === "boss") {
    const name = proper(g.spec.bosses.find((b) => b.id === k.ref)?.name || "the boss");
    return { what: `${name} knocked you down`, tips: fights ? ["Each of its attacks shows a warning first. Dodge when you see it, and attack while the boss recovers.", "The boss stops for a moment after each attack, and that is the best time to hit it."] : ["Each of its attacks shows a warning first. Step aside when you see it.", "Every attack shows a warning, so watch for it and keep moving."] };
  }
  if (k?.kind === "enemy") {
    const name = indefinite(g.spec.enemies.find((e) => e.id === k.ref)?.name || "an enemy");
    if (kind === "shot") return { what: `${name} shot you down`, tips: ["You can step out of the line it aims along before it fires.", ...(fights ? ["It has to wait between shots, so move closer then."] : [])] };
    if (kind === "area") return { what: `${name} caught you in a blast`, tips: ["The ground is marked before the blast, so you have time to leave."] };
    return { what: `${name} knocked you down`, tips: fights ? ["Wait until it has attacked, then hit it.", "Try to fight one enemy at a time."] : ["Stay out of its reach."] };
  }
  if (k?.kind === "vehicle") {
    const name = indefinite(g.spec.vehicles?.find((v) => v.id === k.ref)?.name || "vehicle");
    return { what: `${name} ran you down`, tips: ["Stay off the road when something is coming."] };
  }
  if (k?.kind === "creature") {
    const name = indefinite(g.spec.creatures?.find((c) => c.id === k.ref)?.name || "wild animal");
    return { what: `${name} knocked you down`, tips: [fights ? "Keep away from it, or fight it when your health is full." : "Keep away from it."] };
  }
  if (k?.kind === "ped") return { what: "A passer-by knocked you down", tips: [fights ? "Some people fight back when you attack or rob them." : "Some people fight back when you rob them."] };
  if (k?.kind === "object") {
    const name = indefinite(g.spec.objects.find((x) => x.id === k.ref)?.name || (k.variant || "trap").replace(/_/g, " "));
    return { what: `${name} knocked you down`, tips: ["Wait until it is off before you go past."] };
  }
  if (kind === "hazard") {
    const pit = !g.side && g.grid.atf(p.x, p.y) === Tile.Pit;
    if (pit) return { what: "You fell", tips: [g.has("dash") ? "You can dash across a gap, or stay back from the edge." : "Stay back from the edge."], fell: true };
    if (g.side && p.y > g.grid.h) return { what: "You fell", tips: ["Make sure there is ground where you want to land."], fell: true };
    if (g.spec.open) return { what: "The fall knocked you down", tips: ["Look for a lower place to climb down."], fell: true };
    return { what: "The spikes knocked you down", tips: [g.has("dash") ? "Spikes hurt when you touch them, so go around or dash over them." : "Spikes hurt when you touch them, so go around."] };
  }
  if (kind === "status") {
    const what = p.burnT > 0 ? "The fire knocked you down" : p.poisonT > 0 ? "The poison knocked you down" : "Your wounds knocked you down";
    return { what, tips: ["Heal before you go on."] };
  }
  return { what: "You lost all your health", tips: [fights ? "Heal before the next fight." : "Keep away from what hurt you."] };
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
  return "You ran out of time. Go straight to the marker next time.";
}
