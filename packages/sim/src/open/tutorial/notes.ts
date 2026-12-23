import { Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { itemCount, landmarkName } from "../../guide/names";
import { knowledge } from "../../guide";
import { capitalize, definite, indefinite, plural } from "../../guide/words";
import { core } from "../core";
import type { TutorialData } from "./data";

const CAUSE_RADIUS = 12;

function lawName(g: Game): string {
  const id = g.spec.open?.wanted?.faction || g.spec.factions?.find((f) => f.kind === "law")?.id || "";
  const f = g.spec.factions?.find((x) => x.id === id);
  return f ? definite(f.name) : "the law";
}

function nearestFoe(g: Game): string {
  const p = g.player;
  let best: Entity | null = null;
  let bd = CAUSE_RADIUS * CAUSE_RADIUS;
  for (const e of g.d.state.entities as Entity[]) {
    if (!e.alive || e.team !== Team.Hostile || (e.kind !== "enemy" && e.kind !== "boss" && e.kind !== "vehicle")) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = e);
  }
  if (!best) return "";
  if (best.kind === "boss") return definite(g.spec.bosses.find((b) => b.id === best!.ref)?.name ?? "the boss");
  const faction = (best.ai?.faction as string | undefined) ?? "";
  const f = faction ? g.spec.factions?.find((x) => x.id === faction) : undefined;
  if (f) return definite(f.name);
  const name = g.spec.enemies.find((x) => x.id === best!.ref)?.name ?? g.spec.vehicles?.find((x) => x.id === best!.ref)?.name ?? "";
  return name ? indefinite(name) : "";
}

function placeHere(g: Game): string {
  const a = g.area;
  const p = g.player;
  let best = "";
  let bd = 40 * 40;
  for (const poi of a.open?.pois ?? []) {
    const d = (poi.x - p.x) ** 2 + (poi.y - p.y) ** 2;
    if (d < bd) (bd = d), (best = poi.id);
  }
  if (best) return landmarkName(knowledge(g), best);
  const r = g.spec.regions.find((x) => x.id === a.regionId);
  return r ? r.name : "";
}

function nightFoes(g: Game): string {
  const ids = new Set<string>();
  for (const r of g.spec.regions) for (const e of r.enemies ?? []) if ((e as { when?: string }).when === "night") ids.add(e.enemy);
  const names = [...ids].map((id) => g.spec.enemies.find((x) => x.id === id)?.name).filter((x): x is string => !!x).slice(0, 2).map((n) => plural(n));
  return names.join(" and ");
}

export function noteDeath(g: Game, t: TutorialData): void {
  if (t.cause) return;
  t.cause = nearestFoe(g) || "-";
}

export function tickNotes(g: Game, t: TutorialData): void {
  const cur = g.spec.progression.currency;
  const money = cur ? g.d.state.player.inventory[cur] ?? 0 : 0;
  const c = core(g);
  if (c.respawns !== t.respawns) {
    t.respawns = c.respawns;
    const at = placeHere(g);
    const arrest = c.arrested;
    if (arrest) {
      delete c.arrested;
      const cost = arrest.cost > 0 && cur ? ` It cost you ${itemCount(knowledge(g), cur, arrest.cost)}.` : "";
      g.emit({ t: "toast", text: `You were arrested.${cost} You kept your weapons and were let go${at ? ` at ${at}` : ""}.` });
    } else {
      const cause = t.cause && t.cause !== "-" ? `${capitalize(t.cause)} took you down. ` : "You went down. ";
      const lost = t.money - money;
      const cost = lost > 0 && cur ? ` You lost ${itemCount(knowledge(g), cur, lost)}.` : "";
      g.emit({ t: "toast", text: `${cause}You woke up${at ? ` at ${at}` : ""}.${cost}` });
    }
    t.cause = "";
  }
  t.money = money;

  const phase = c.phase;
  if (phase !== t.phase) {
    const was = t.phase;
    t.phase = phase;
    if (phase === "night" && was && (g.spec.open?.clock.nights ?? 0) > 0) {
      const foes = nightFoes(g);
      const sleep = g.spec.open?.clock.sleep ?? true;
      const text = `Night has fallen. ${foes ? `${foes} come out` : "Danger comes out"} in the dark, away from light. Stay near lit torches or your home${sleep ? ", or sleep in a bed until morning" : ""}.`;
      if (!g.d.hints.includes("night_danger")) g.hint("night_danger", text);
      else g.emit({ t: "toast", text: "Night has fallen. Stay near light." });
    } else if (phase === "dawn" && was === "night" && (g.spec.open?.clock.nights ?? 0) > 0) {
      g.emit({ t: "toast", text: "Morning: the night's danger is going." });
    }
  }

  const w = g.d.state.open?.wanted?.level ?? 0;
  if (w !== t.wanted) {
    const law = lawName(g);
    if (t.wanted === 0 && w > 0 && t.shown !== "wanted") {
      g.emit({ t: "toast", text: `${capitalize(law)} are after you. Get out of their sight and leave the search circle on the minimap.` });
    } else if (w === 0 && t.wanted > 0 && g.d.playTime - c.respawnAt > 1) {
      g.emit({ t: "toast", text: `You lost ${law}.` });
    }
    t.wanted = w;
  }
}
