/**
 * The life system as an OpenSystem (id "life", order 50): bystanders who answer and
 * react, barks, companions and street events (docs/FLESHOUT.md, L1).
 *
 * Per playing tick (`world`): lines over heads fade; with the life block, the player's
 * swing lands on bystanders, bystanders react to this step's hits, shots and wrecks,
 * callers come off the witness list, a wanted player is pointed out, a plain Interact on
 * a bystander does the first act, and the street event runs or the scheduler starts one;
 * companions move, fight and heal; characters with barks call out. `sync` fills
 * state.open.companions, .nearby and .event and the event's map marker; `ui` takes the
 * `act` command; `inject` takes `companions` and `worldEvent`.
 *
 * Games without spec.open.life and without barks never reach any of it: nothing here
 * draws a random number, creates saved data or touches a view for them.
 */
import type { CompanionView, Injection, SimEvent, UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import { core } from "../core";
import type { OpenSystem } from "../systems";
import { tickBarks } from "./barks";
import { keepCallersOffWitnessList, reactTo, swingAtPeds, watchWanted } from "./bystanders";
import { companionMaxHp, companionsLoaded, companionsRespawned, entityOf, recruit, tickCompanions } from "./companions";
import { hasBarks, hasLife, life } from "./data";
import { eventLabel, eventView, finishEvent, startEvent, tickEvents } from "./events";
import { doAct, interactPress, nearbyView } from "./nearby";
import { tickSay } from "./say";
import { npcName } from "./texts";

/** Where reading this step's events stopped (per Game, not saved: a save is taken between steps). */
const cursors = new WeakMap<Game, { list: SimEvent[]; i: number }>();

function scanEvents(g: Game): void {
  let cur = cursors.get(g);
  if (!cur || cur.list !== g.events) {
    cur = { list: g.events, i: 0 };
    cursors.set(g, cur);
  }
  const list = g.events;
  for (; cur.i < list.length; cur.i++) reactTo(g, list[cur.i]!);
}

const used = (g: Game): boolean => hasLife(g) || hasBarks(g) || !!g.d.ow?.life;

export const lifeSystem: OpenSystem = {
  id: "life",
  order: 50,

  load(g, fromSave) {
    cursors.delete(g);
    if (!g.d.ow?.life) return;
    const d = life(g);
    if (!fromSave) {
      // An area change: the event's people stayed behind.
      if (d.evt) finishEvent(g, "missed");
      d.leftovers.length = 0;
    }
    companionsLoaded(g, fromSave);
  },

  active(_g, e) {
    return !!e.ai.lfComp || !!e.ai.lfEvt;
  },

  world(g) {
    if (!used(g)) return;
    tickSay(g);
    if (!g.area.open) return;
    const life_ = hasLife(g);
    if (life_ || g.d.ow?.life) checkRespawn(g);
    if (life_) {
      swingAtPeds(g);
      scanEvents(g);
      keepCallersOffWitnessList(g);
      watchWanted(g);
      interactPress(g);
      tickEvents(g);
    }
    tickCompanions(g);
    if (hasBarks(g)) tickBarks(g);
  },

  sync(g) {
    const v = g.d.state.open;
    if (!v || !used(g)) return;
    const comps = g.d.ow?.life ? life(g).comps : [];
    if (hasLife(g) || comps.length) v.companions = comps.map((rec): CompanionView => {
      const e = entityOf(g, rec);
      const state: CompanionView["state"] = rec.state === "down" ? "down" : rec.riding ? "riding" : rec.state === "wait" ? "wait" : rec.fx ? "fight" : "follow";
      return { npc: rec.npc, name: npcName(g, rec.npc), entity: e?.id ?? 0, hp: Math.max(0, Math.ceil(e?.hp ?? rec.hp)), maxHp: e?.maxHp ?? companionMaxHp(), state };
    });
    if (!hasLife(g)) return;
    v.nearby = nearbyView(g);
    const ev = eventView(g);
    v.event = ev;
    if (ev && g.area.open) v.markers.push({ id: `event:${ev.kind}`, icon: "custom", area: g.area.id, x: ev.x, y: ev.y, label: eventLabel(ev.kind), pin: true });
  },

  ui(g, cmd: UiCommand) {
    if (cmd.type !== "act" || !used(g)) return false;
    if (g.d.state.mode === "playing") doAct(g, cmd.act);
    return true;
  },

  inject(g, inj: Injection) {
    if (inj.companions?.length) for (const npc of inj.companions) recruit(g, npc);
    if (inj.worldEvent) startEvent(g, inj.worldEvent);
  },
};

/** A respawn ends the event in progress; companions get up and regroup. */
function checkRespawn(g: Game): void {
  const d = life(g);
  const n = core(g).respawns;
  if (d.respawns === n) return;
  d.respawns = n;
  if (d.evt) finishEvent(g, "missed");
  companionsRespawned(g);
}
