/**
 * The open core as an OpenSystem (order 0): it runs first in every hook, so other
 * systems see the clock, the district and the streamed world of this tick, and can add
 * to state.open after the core has reset it.
 */
import { OPEN, OPEN_FAIR, type Injection, type UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import type { OpenSystem } from "../systems";
import { tickAmbient } from "./ambient";
import { applyLighting, clockView, setHour, tickClock, tickSleep } from "./clock";
import { core, emptyOpenView, migrateCore, resetCache } from "./data";
import { currentRegion, settleDistrict, tickDistrict } from "./district";
import { composeMarkers, exploreAll, loadExplored, tickDiscovery } from "./map";
import { afterRespawn, handleDeath } from "./respawn";
import { respawnGrace } from "./safety";
import { tickAutosave } from "./save";
import { indexLive, stream, syncGone } from "./stream";

/** Hostile world spawns stay out during the respawn grace only near the player. */
function hostileOk(g: Game) {
  const grace = respawnGrace(g) > 0;
  const p = g.player;
  const R2 = OPEN_FAIR.minSpawnDistance * OPEN_FAIR.minSpawnDistance;
  return (x: number, y: number) => !grace || (x - p.x) ** 2 + (y - p.y) ** 2 >= R2;
}

/** Stream now (after a load, a teleport or an injection) instead of waiting for the next pass. */
export function streamNow(g: Game): void {
  if (!g.area.open) return;
  stream(g, hostileOk(g));
  core(g).streamT = OPEN.streamEvery;
}

export const coreSystem: OpenSystem = {
  id: "core",
  order: 0,

  load(g, fromSave) {
    const c = core(g);
    migrateCore(g, c);
    g.d.state.open ??= emptyOpenView();
    const k = resetCache(g);
    k.area = g.area.id;
    // The home is known from the start: no discovery toast for it.
    const home = g.spec.open?.home;
    if (home && !c.found.includes(home)) c.found.push(home);
    loadExplored(g);
    if (!g.area.open) return;
    syncGone(g, k);
    if (fromSave) indexLive(g, k);
    else {
      settleDistrict(g);
      streamNow(g);
    }
    applyLighting(g);
  },

  modes(g) {
    const mode = g.d.state.mode;
    if (mode === "dead") handleDeath(g);
    else if (mode === "sleep") tickSleep(g);
  },

  world(g) {
    afterRespawn(g);
    tickClock(g);
    tickDistrict(g);
    if (g.area.open) {
      if (--core(g).streamT <= 0) {
        streamNow(g);
        tickDiscovery(g);
      }
      tickAmbient(g);
    }
    tickAutosave(g);
  },

  ui(g: Game, cmd: UiCommand) {
    const s = g.d.state;
    const view = (s.open ??= emptyOpenView());
    if (cmd.type === "menu") {
      if (cmd.menu === "") {
        if (s.mode === "menu") s.mode = "playing";
        view.menu = null;
      } else if (s.mode === "playing" || s.mode === "menu") {
        s.mode = "menu";
        view.menu = cmd.menu;
      }
      return true;
    }
    if (cmd.type === "close" && s.mode === "menu") {
      s.mode = "playing";
      view.menu = null;
      return true;
    }
    if (cmd.type === "waypoint") {
      core(g).waypoint = cmd.clear ? null : { x: Math.round(cmd.x * 100) / 100, y: Math.round(cmd.y * 100) / 100 };
      return true;
    }
    return false;
  },

  sync(g) {
    const s = g.d.state;
    const v = (s.open ??= emptyOpenView());
    const c = core(g);
    v.region = currentRegion(g);
    clockView(c, v.clock);
    v.menu = s.mode === "menu" ? v.menu : null;
    v.waypoint = c.waypoint;
    v.explored = c.explored;
    const cur = g.spec.progression.currency;
    v.money = cur ? s.player.inventory[cur] ?? 0 : 0;
    composeMarkers(g, v.markers);
  },

  inject(g: Game, inj: Injection) {
    if (inj.hour !== undefined) setHour(g, inj.hour);
    if (inj.explore) exploreAll(g);
    if (inj.pos || inj.area) streamNow(g);
  },
};
