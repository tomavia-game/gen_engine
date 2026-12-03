/**
 * The city system (OpenSystem "city", order 25: after crime, before survival and
 * missions). Everything but selling is off unless the game uses it (`usesCity`: side
 * jobs, property or armour items), so an open world without them steps, saves and
 * renders exactly as before.
 *
 *   load   rebuild a lost fare or target after an area load or Sim.load()
 *   modes  carry out an arrest decided last step (through the core's respawn)
 *   world  respawns end the job and the armour; the job's step; leftovers; the job
 *          cooldown; income and visits; the law's arrest of a player who gave up
 *   sync   state.open.job, state.open.properties, map markers, PlayerView.armor
 *   ui     job (start or stop), buy_property, shop_sell
 *   inject Injection.properties (owned at start, for tests and the bots)
 */
import type { Injection, JobView, MapMarker, PropertyView, UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import { takeItem } from "../../logic/items";
import { refreshShop } from "../../logic/shop";
import { core, openArea } from "../core";
import { giveMoney } from "../crime";
import type { OpenSystem } from "../systems";
import { armorView, dropArmor } from "./armor";
import { carryOutBust, watchSurrender } from "./busted";
import { collect, seen } from "./events";
import { city, jobDef, jobsOf, propertiesOf, propertyDef, usesCity } from "./data";
import {
  endJob, jobInstruction, jobOffer, jobPlace, jobTarget, kindOf, payFor, restoreStep, startJob, tickJob, tickLeftovers,
} from "./jobs";
import { buyProperty, grantProperty, incomeOf, owns, priceOf, propertyDoor, propertyHere, tickProperty } from "./property";
import { sellOffers } from "./sell";

function toast(g: Game, text: string): void {
  if (text) g.emit({ t: "toast", text });
}

export const citySystem: OpenSystem = {
  id: "city",
  order: 25,

  load(g) {
    if (!usesCity(g)) return;
    restoreStep(g);
  },

  modes(g) {
    if (!usesCity(g)) return;
    carryOutBust(g);
  },

  world(g) {
    if (!usesCity(g) || g.d.state.mode !== "playing") return;
    const d = city(g);
    const c = core(g);
    if (c.respawns !== d.respawns) {
      d.respawns = c.respawns;
      dropArmor(g);
      if (d.run) endJob(g, "failed", "you were knocked out.");
    }
    if (d.cd > 0) d.cd = Math.max(0, d.cd - g.dt);
    const attacked = seen(g).attacked;
    tickJob(g);
    tickLeftovers(g);
    if (propertiesOf(g).length) tickProperty(g);
    watchSurrender(g, attacked);
  },

  sync(g) {
    const s = g.d.state;
    if (!usesCity(g) || !s.open) return;
    collect(g);
    s.open.job = jobView(g);
    if (propertiesOf(g).length) s.open.properties = propertyViews(g);
    const armor = armorView(g);
    if (armor > 0 || s.player.armor !== undefined) s.player.armor = armor;
    markers(g, s.open.markers);
  },

  ui(g, cmd: UiCommand) {
    switch (cmd.type) {
      case "job": {
        if (!usesCity(g)) return false;
        const d = city(g);
        if (d.run && (!cmd.job || cmd.job === d.run.job)) endJob(g, "stopped");
        else toast(g, startJob(g, cmd.job || jobOffer(g)?.id || ""));
        return true;
      }
      case "buy_property": {
        if (!usesCity(g)) return false;
        toast(g, buyProperty(g, cmd.property || propertyHere(g)?.id || ""));
        return true;
      }
      case "shop_sell":
        sell(g, cmd.item, cmd.n);
        return true;
      default:
        return false;
    }
  },

  inject(g, inj: Injection) {
    if (!inj.properties?.length) return;
    for (const id of inj.properties) {
      const p = propertyDef(g, id);
      if (p) grantProperty(g, p, 0);
    }
  },
};

/** Sell up to n of an item to the open shop at its sell price. */
function sell(g: Game, item: string, n: number): void {
  const s = g.d.state;
  if (!s.shop) return;
  const stock = g.spec.npcs.find((x) => x.id === s.shop!.npc)?.shop ?? [];
  const offer = sellOffers(g.spec, s.player.inventory, stock).find((o) => o.item === item);
  if (!offer) {
    toast(g, "The shop will not buy that.");
    return;
  }
  const count = Math.max(1, Math.min(offer.n, Math.floor(n) || 1));
  const took = takeItem(g, item, count);
  if (took <= 0) return;
  const pay = took * offer.price;
  giveMoney(g, pay);
  g.emit({ t: "sell", item, n: took, money: pay });
  refreshShop(g);
}

function jobView(g: Game): JobView | null {
  const run = city(g).run;
  if (run) {
    const job = jobDef(g, run.job);
    if (!job) return null;
    const s = run.step;
    return {
      job: job.id, name: job.name, kind: job.kind, instruction: jobInstruction(g), target: jobTarget(g), done: run.done, earned: run.earned,
      timeLeft: s.limit >= 0 ? Math.max(0, Math.ceil(s.limit - s.t)) : -1, state: "running", pay: payFor(job, run.done),
    };
  }
  const job = jobOffer(g);
  const impl = job && kindOf(job);
  if (!job || !impl) return null;
  return { job: job.id, name: job.name, kind: job.kind, instruction: impl.offer(g, job), target: null, done: 0, earned: 0, timeLeft: -1, state: "offer", pay: payFor(job, 0) };
}

function propertyViews(g: Game): PropertyView[] {
  const d = city(g);
  const here = propertyHere(g)?.id ?? "";
  const out: PropertyView[] = [];
  for (const p of propertiesOf(g)) {
    const door = propertyDoor(g, p);
    out.push({
      id: p.id, name: p.name, owned: owns(g, p.id), price: priceOf(p), income: incomeOf(p), x: door?.x ?? 0, y: door?.y ?? 0,
      here: here === p.id, bank: d.bank[p.id] ?? 0, safehouse: p.safehouse,
    });
  }
  return out;
}

/** Properties (for sale or owned) and job places on the map, and the running job's step. */
function markers(g: Game, list: MapMarker[]): void {
  const a = openArea(g);
  if (!a) return;
  const put = (m: MapMarker) => {
    const i = list.findIndex((x) => x.id === m.id);
    if (i >= 0) list[i] = m;
    else list.push(m);
  };
  for (const p of propertiesOf(g)) {
    const door = propertyDoor(g, p);
    if (!door) continue;
    const mine = owns(g, p.id);
    put({
      id: `poi:${p.at}`, icon: mine ? (p.safehouse ? "safehouse" : "property") : "property", area: a.id, x: door.x, y: door.y,
      label: mine ? p.name : `For sale: ${p.name} (${priceOf(p)})`, pin: false,
    });
  }
  for (const job of jobsOf(g)) {
    const at = jobPlace(g, job);
    if (at) put({ id: `poi:${job.at}`, icon: "job", area: a.id, x: at.x, y: at.y, label: job.name, pin: false });
  }
  const t = city(g).run ? jobTarget(g) : null;
  if (t) put({ id: "job:step", icon: "target", area: t.area, x: t.x, y: t.y, label: t.label, entity: t.entity, pin: true });
}

