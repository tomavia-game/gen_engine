import type { Game } from "../../game";
import { itemCount, landmarkName } from "../../guide/names";
import { knowledge } from "../../guide";
import { capitalize, definite, plural } from "../../guide/words";
import { core } from "../core";
import type { TutorialData } from "./data";

function lawName(g: Game): string {
  const id = g.spec.open?.wanted?.faction || g.spec.factions?.find((f) => f.kind === "law")?.id || "";
  const f = g.spec.factions?.find((x) => x.id === id);
  return f ? definite(f.name) : "the law";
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

export function tickNotes(g: Game, t: TutorialData): void {
  const c = core(g);
  if (c.respawns !== t.respawns) {
    t.respawns = c.respawns;
    const at = placeHere(g);
    const arrest = c.arrested;
    if (arrest) {
      delete c.arrested;
      const cur = g.spec.progression.currency;
      const cost = arrest.cost > 0 && cur ? ` It cost you ${itemCount(knowledge(g), cur, arrest.cost)}.` : "";
      g.emit({ t: "toast", text: `You were arrested${at ? ` and released at ${at}` : ""}.${cost}` });
    } else if (at) g.emit({ t: "toast", text: `You are back at ${at}.` });
  }

  const phase = c.phase;
  if (phase !== t.phase) {
    const was = t.phase;
    t.phase = phase;
    if (phase === "night" && was && (g.spec.open?.clock.nights ?? 0) > 0) {
      const foes = nightFoes(g);
      const sleep = g.spec.open?.clock.sleep ?? true;
      const text = `It is night. ${foes ? `${foes} come out` : "Enemies come out"} in the dark, so stay near a light${sleep ? " or sleep until morning" : ""}.`;
      if (!g.d.hints.includes("night_danger")) g.hint("night_danger", text);
    }
  }

  const w = g.d.state.open?.wanted?.level ?? 0;
  if (w !== t.wanted) {
    const law = lawName(g);
    if (t.wanted === 0 && w > 0 && t.shown !== "wanted" && !t.done.includes("wanted")) {
      g.emit({ t: "toast", text: `${capitalize(law)} are after you.` });
    } else if (w === 0 && t.wanted > 0 && g.d.playTime - c.respawnAt > 1) {
      g.emit({ t: "toast", text: `${capitalize(law)} have stopped looking for you.` });
    }
    t.wanted = w;
  }
}
