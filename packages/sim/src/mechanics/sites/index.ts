import { SITE_TUNING, type Site } from "@gen/spec";
import type { Game } from "../../game";
import { registerMechanic } from "../systems";
import { fitPlayer } from "../power/fit";
import { paintPhase, hasPhases } from "../power/phase";
import { powerData } from "../power/core";
import { recallMark } from "../power/recall";
import { chaseOf, chaseTick, finaleGuide, finaleTick, holdForFinale } from "./finale";
import { foesOf, openedBy, tickDuel } from "./duel";
import { putBack, resetSite } from "./back";
import { removeSite, restoreSite, spawnSite } from "./spawn";
import { siteShots } from "./shots";
import { clearSite, currentSite, markLoose, openSites, paintSites, siteKey, sitesData } from "./state";
import { siteHints } from "./hints";
import "./span";

const at = (g: Game, q: { x: number; y: number }, r: number): boolean => {
  const p = g.player;
  return Math.abs(p.x - q.x) <= r && Math.abs(p.y - q.y) <= (g.side ? 1.7 : r);
};

function crossed(g: Game, s: Site): boolean {
  const p = g.player;
  if (!g.side) {
    const down = Math.abs(s.goal.y - s.entry!.y) >= Math.abs(s.goal.x - s.entry!.x);
    const [along, across] = down ? [p.y - s.goal.y, p.x - s.goal.x] : [p.x - s.goal.x, p.y - s.goal.y];
    return Math.abs(along) <= SITE_TUNING.goalReach && Math.abs(across) <= SITE_TUNING.goalAcross;
  }
  if (!at(g, s.goal, SITE_TUNING.goalReach)) return false;
  const beyond = (p.x - s.goal.x) * Math.sign(s.goal.x - s.entry!.x) > 0;
  return p.grounded || beyond || !sitesData(g).entered.includes(siteKey(g.area, s));
}

const inside = (g: Game, r: { x: number; y: number; w: number; h: number }): boolean => {
  const p = g.player;
  const y = g.side ? p.y - p.h / 2 : p.y;
  return p.x >= r.x && p.x < r.x + r.w && y >= r.y && y < r.y + r.h;
};

function solve(g: Game, s: Site): void {
  const d = sitesData(g);
  const key = siteKey(g.area, s);
  d.solved.push(key);
  if (d.entered.includes(key) && !d.passed.includes(key)) d.passed.push(key);
  removeSite(g, s);
  clearSite(g, s);
  markLoose(g);
  if (hasPhases(g)) paintPhase(g, powerData(g).on);
  for (const o of openSites(g)) restoreSite(g, o);
  fitPlayer(g, true);
  d.here = "";
}

function watch(g: Game): void {
  const d = sitesData(g);
  const s = currentSite(g);
  const key = s ? siteKey(g.area, s) : "";
  g.calm = s?.role === "teach";
  if (key !== d.here) {
    d.here = key;
    d.hereT = 0;
    d.trapT = 0;
  }
  if (!s || !g.player.alive) return;
  d.hereT += g.dt;
  if (s.entry && at(g, s.entry, 1.6) && !d.entered.includes(key)) d.entered.push(key);
  siteHints(g, s, d);
  siteShots(g, s);
  if (s.duel) {
    tickDuel(g, s);
    if (d.entered.includes(key) && !foesOf(g, s).length) return solve(g, s);
    return;
  }
  if (crossed(g, s)) return solve(g, s);
  trapped(g, s);
}

function trapped(g: Game, s: Site): void {
  const d = sitesData(g);
  const t = s.traps?.find((r) => inside(g, r));
  if (!t) return void (d.trapT = 0);
  if (t.soft) return putBack(g, s);
  if (!g.side || (g.player.grounded && !g.player.groundRef)) {
    g.d.pl.safeX = g.player.x;
    g.d.pl.safeY = g.player.y;
  }
  const pd = powerData(g);
  const out = pd.power === "recall" ? recallMark(g, pd) : null;
  const saves = !!out && !(out.x >= t.x && out.x < t.x + t.w && out.y > t.y && out.y <= t.y + t.h);
  d.trapT = saves ? 0 : d.trapT + g.dt;
  if (d.trapT < SITE_TUNING.trapped) return;
  d.trapT = 0;
  d.resets++;
  resetSite(g, s);
  putBack(g, s);
}

registerMechanic({
  id: "sites",
  order: 5,
  on: (spec) => !!spec.signature && !spec.open,
  load(g, fromSave) {
    paintSites(g);
    markLoose(g);
    const d = sitesData(g);
    if (fromSave) for (const s of openSites(g)) restoreSite(g, s);
    else {
      d.here = "";
      d.open = 0;
      const lead = chaseOf(g);
      d.front = lead?.chase ? lead.chase.from : null;
      d.frontT = 0;
      for (const s of openSites(g)) spawnSite(g, s);
    }
  },
  postPlayer: watch,
  world(g) {
    chaseTick(g);
    finaleTick(g);
  },
  event(g, ev) {
    const d = sitesData(g);
    if (ev.t === "death" && ev.kind === "player") d.died = true;
    else if (ev.t === "respawn" && d.died) {
      d.died = false;
      d.open = 0;
      for (const s of openSites(g)) resetSite(g, s);
    } else if (ev.t === "power" && (ev.state === "on" || ev.state === "off" || ev.state === "use")) {
      const s = currentSite(g);
      if (s?.duel) openedBy(g, s);
    }
  },
  holdEnd: holdForFinale,
  guide: finaleGuide,
});

registerMechanic({
  id: "sites_view",
  order: 15,
  on: (spec) => !!spec.signature && !spec.open,
  sync(g) {
    const v = g.d.state.power;
    if (!v) return;
    const d = sitesData(g);
    v.passed = [...d.solved];
    const lead = chaseOf(g);
    if (lead?.chase && d.front !== null) v.front = { axis: lead.chase.axis, at: d.front, toward: lead.chase.to >= lead.chase.from ? 1 : -1 };
    const s = currentSite(g);
    const foe = s?.duel ? foesOf(g, s)[0] : undefined;
    if (foe) v.duel = { hp: foe.hp, maxHp: foe.maxHp, open: d.open > 0, x: foe.x, y: foe.y };
  },
});
