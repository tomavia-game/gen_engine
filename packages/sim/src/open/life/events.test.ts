/** Street events (L1): the five kinds, fairness, the scheduler, and that they stay optional. */
import { describe, expect, it } from "vitest";
import { Button, LIFE, NO_INPUT, districtAt, type InputFrame, type SimEvent, type WorldEvent } from "@gen/spec";

type WorldEventKind = WorldEvent;
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { hostileSpawnOk, inSafeZone, onScreen } from "../core";
import { walkable } from "../core";
import { inputs, openGame } from "../core/test-helpers";
import { reachableDistricts } from "../city/places";
import { clearAmbient } from "../vehicles/testkit";
import { giveMoney, money } from "../crime/economy";
import { life } from "./data";
import { EVENTS, busyStage, eventEvery } from "./events";
import { traderItem, traderPrice } from "./events/trader";
import { ROAD_Y, act, entities, lifeGame, lifeSpec, secs, stand, step } from "./testkit";

const X = 100;
const KINDS: WorldEventKind[] = ["mugging", "ambush", "supply_drop", "trader", "stranded"];

type WorldEv = Extract<SimEvent, { t: "world_event" }>;
const worldEvents = (ev: SimEvent[]) => ev.filter((x): x is WorldEv => x.t === "world_event");

function eventGame(kinds = KINDS, tier = 0, god = true, seed = 1): Game {
  const g = lifeGame(lifeSpec({ events: tier, eventKinds: kinds }), seed, god);
  stand(g, X, ROAD_Y, 0);
  giveMoney(g, 200);
  return g;
}

function start(g: Game, kind: string): { ev: SimEvent[]; parts: Entity[] } {
  g.inject({ worldEvent: kind });
  const ev = g.drainEvents();
  const rec = life(g).evt!;
  expect(rec?.kind).toBe(kind);
  return { ev, parts: rec.ids.map((id) => g.get(id)!).filter(Boolean) };
}

describe("street events", () => {
  for (const kind of KINDS) {
    it(`${kind}: starts out of sight at least LIFE.eventMin away, announced with engine text, a card and a marker`, () => {
      const g = eventGame();
      const { ev, parts } = start(g, kind);
      const w = worldEvents(ev);
      expect(w).toHaveLength(1);
      expect(w[0]).toMatchObject({ kind, state: "start" });
      expect(w[0]!.text.length).toBeGreaterThan(10);
      expect(parts.length).toBeGreaterThan(0);
      const p = g.player;
      for (const e of parts) {
        expect(onScreen(g, e.x, e.y)).toBe(false);
        expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeGreaterThanOrEqual(LIFE.eventMin - 4);
        expect(inSafeZone(g, e.x, e.y)).toBe(false);
        if (e.kind === "enemy") expect(hostileSpawnOk(g, e.x, e.y)).toBe(true);
      }
      step(g, 1);
      const view = g.state.open!.event!;
      expect(view.kind).toBe(kind);
      expect(view.text).toBe(w[0]!.text);
      expect(view.timeLeft).toBeGreaterThan(LIFE.eventSeconds - 1);
      expect(g.state.open!.markers.some((m) => m.id === `event:${kind}` && m.pin)).toBe(true);
    });
  }

  it("mugging: stopping the thief is the reward, and no crime", () => {
    const g = eventGame();
    start(g, "mugging");
    const rec = life(g).evt!;
    const thief = g.get(rec.n.thief!)!;
    const before = money(g);
    thief.alive = false;
    const ev = step(g, 2);
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["done"]);
    expect(money(g)).toBeGreaterThan(before);
    expect(ev.some((x) => x.t === "crime")).toBe(false);
    expect(life(g).evt).toBeNull();
    expect(g.state.open!.event).toBeNull();
  });

  it("ambush: they close in on the player, and beating them all is the reward", () => {
    const g = eventGame();
    const { parts } = start(g, "ambush");
    const d0 = Math.min(...parts.map((e) => Math.hypot(e.x - g.player.x, e.y - g.player.y)));
    step(g, secs(3));
    const d1 = Math.min(...parts.filter((e) => e.alive).map((e) => Math.hypot(e.x - g.player.x, e.y - g.player.y)));
    expect(d1).toBeLessThan(d0);
    for (const e of parts) e.alive = false;
    const before = money(g);
    const ev = step(g, 2);
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["done"]);
    expect(money(g)).toBeGreaterThan(before);
  });

  it("supply_drop: reaching the crate first is the reward", () => {
    const g = eventGame();
    start(g, "supply_drop");
    const rec = life(g).evt!;
    const crate = g.get(rec.n.crate!)!;
    const before = money(g);
    stand(g, crate.x, crate.y);
    const ev = step(g, 10);
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["done"]);
    expect(money(g)).toBeGreaterThan(before);
  });

  it("trader: facing them offers to buy at the engine price; buying ends it as done when they move on", () => {
    const g = eventGame();
    start(g, "trader");
    const rec = life(g).evt!;
    const t = g.get(rec.n.trader!)!;
    stand(g, t.x - 1.2, t.y, 0);
    step(g, 1);
    const nb = g.state.open!.nearby!;
    expect(nb.acts[0]!.id).toBe("trade");
    expect(nb.acts[0]!.label).toContain(String(traderPrice()));
    const before = money(g);
    act(g, "trade");
    expect(before - money(g)).toBe(traderPrice());
    const ev = step(g, secs(LIFE.eventSeconds));
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["done"]);
  });

  it("stranded: they follow once asked and pay on arrival", () => {
    const g = eventGame();
    start(g, "stranded");
    const rec = life(g).evt!;
    const e = g.get(rec.n.who!)!;
    stand(g, e.x - 1.2, e.y, 0);
    step(g, 1);
    expect(g.state.open!.nearby!.acts[0]!.id).toBe("help");
    // A plain press of Interact takes the first act.
    step(g, 1, { buttons: Button.Interact });
    expect(e.ai.lf).toBe("follow");
    expect(g.state.open!.event!.text).toContain("Take them to");
    // Walk them there (placed beside the player at the door).
    const before = money(g);
    stand(g, rec.n.dx!, rec.n.dy!);
    e.x = rec.n.dx! + 1;
    e.y = rec.n.dy!;
    const ev = step(g, 3);
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["done"]);
    expect(money(g)).toBeGreaterThan(before);
  });

  it("an event nobody answers ends by itself after LIFE.eventSeconds and its people leave", () => {
    const g = eventGame();
    const { parts } = start(g, "mugging");
    const ev = step(g, secs(LIFE.eventSeconds) + 2);
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["missed"]);
    expect(life(g).evt).toBeNull();
    for (const e of parts) if (e.kind === "ped") expect(e.ai.owPin).toBeUndefined();
  });
});

describe("the event scheduler", () => {
  it("starts one event at a time every LIFE.eventEvery seconds, after LIFE.eventQuiet", () => {
    const g = eventGame(["supply_drop"], 5);
    const wait = Math.max(eventEvery(5), LIFE.eventQuiet);
    let ev = step(g, secs(wait - 2));
    expect(worldEvents(ev)).toHaveLength(0);
    ev = step(g, secs(4));
    expect(worldEvents(ev).map((x) => x.state)).toEqual(["start"]);
    // One at a time: starts and ends alternate, with at least LIFE.eventQuiet between an end and the next start.
    let t = 0;
    let lastEnd = -1;
    let running = true;
    for (let i = 0; i < secs(400); i++) {
      for (const w of worldEvents(step(g, 1))) {
        if (w.state === "start") {
          expect(running).toBe(false);
          expect(t - lastEnd).toBeGreaterThanOrEqual(LIFE.eventQuiet - 0.1);
          running = true;
        } else {
          expect(running).toBe(true);
          running = false;
          lastEnd = t;
        }
      }
      t += 1 / 60;
    }
    expect(lastEnd).toBeGreaterThan(0);
  });

  it("starts nothing while the player is in a safe place", () => {
    const g = eventGame(["supply_drop"], 5);
    const safe = g.area.open!.safe[0]!;
    stand(g, safe.x, safe.y);
    expect(inSafeZone(g, g.player.x, g.player.y)).toBe(true);
    const ev = step(g, secs(eventEvery(5) + LIFE.eventQuiet + 10));
    expect(worldEvents(ev)).toHaveLength(0);
  });

  it("counts escort, tail, chase, race and timed stages as busy", () => {
    const spec = lifeSpec({ events: 5, eventKinds: ["supply_drop"] }, (s) => {
      s.quests = [structuredClone(OPEN_FIXTURES.open_saltmarrow!.quests.find((q) => q.id === "m4_witness")!)];
    });
    const g = lifeGame(spec);
    const q = g.d.quests[0]!;
    q.state = "active";
    q.stage = 0;
    expect(busyStage(g)).toBe(false);
    q.stage = 1;
    expect(busyStage(g)).toBe(true);
  });

  it("starts nothing in a game without the life block or with events at 0", () => {
    const g = eventGame(KINDS, 0);
    expect(worldEvents(step(g, secs(200)))).toHaveLength(0);
  });

  it("every shipped kind fits the city reference game", () => {
    const spec = lifeSpec();
    for (const k of KINDS) expect(EVENTS[k]!.unfit(spec)).toBe("");
  });
});

describe("fairness and determinism over a long run", () => {
  /** Several minutes of random walking with every event kind at the busiest tier. */
  function longRun(g: Game, frames: InputFrame[], record: boolean, check?: (g: Game) => void): SimEvent[] {
    const next = inputs(7);
    const out: SimEvent[] = [];
    const n = secs(240);
    for (let i = 0; i < n; i++) {
      const f = record ? { ...NO_INPUT, ...next(i) } : frames[i]!;
      if (record) frames.push(f);
      g.step(f);
      out.push(...g.drainEvents());
      check?.(g);
    }
    return out;
  }

  it("nothing hostile from an event appears in the player's view", () => {
    const g = eventGame(["mugging", "ambush", "supply_drop"], 5, true, 3);
    const seen = new Set<number>();
    let hostiles = 0;
    const ev = longRun(g, [], true, (h) => {
      for (const e of entities(h)) {
        if (!e.ai.lfEvt || e.kind !== "enemy" || seen.has(e.id)) continue;
        seen.add(e.id);
        hostiles++;
        expect(onScreen(h, e.x, e.y)).toBe(false);
      }
    });
    expect(worldEvents(ev).filter((x) => x.state === "start").length).toBeGreaterThan(1);
    expect(hostiles).toBeGreaterThan(0);
  });

  it("a recorded input stream replays to the same state", () => {
    const frames: InputFrame[] = [];
    const a = eventGame(KINDS, 5, false, 5);
    const ea = longRun(a, frames, true);
    const b = eventGame(KINDS, 5, false, 5);
    const eb = longRun(b, frames, false);
    expect(worldEvents(ea).length).toBeGreaterThan(0);
    expect(JSON.stringify(eb)).toBe(JSON.stringify(ea));
    expect(b.save()).toBe(a.save());
  });
});

describe("street events stay where the player can go (issue #151)", () => {
  it("with a district sealed, no event picks a spot inside it", () => {
    // Harbor Row's bridge into the Cinder Yards waits on a flag no one has set.
    const spec = lifeSpec({ events: 0, eventKinds: KINDS });
    const g = openGame(spec, { camps: 0 }, 1);
    clearAmbient(g);
    const a = g.area;
    const sealed = "cinder_yards";
    expect(reachableDistricts(g).has(sealed)).toBe(false);
    // A spot in an open district within an event's reach of the sealed one.
    let at: { x: number; y: number } | null = null;
    const ok = reachableDistricts(g);
    for (let y = 1; y < a.h - 1 && !at; y += 2) {
      for (let x = 1; x < a.w - 1 && !at; x += 2) {
        if (!ok.has(districtAt(a, x, y)) || !walkable(g, x + 0.5, y + 0.5)) continue;
        const r = LIFE.eventMin + 6;
        if (districtAt(a, Math.min(a.w - 1, x + r), y) === sealed || districtAt(a, Math.max(0, x - r), y) === sealed || districtAt(a, x, Math.min(a.h - 1, y + r)) === sealed || districtAt(a, x, Math.max(0, y - r)) === sealed) at = { x: x + 0.5, y: y + 0.5 };
      }
    }
    expect(at).not.toBeNull();
    stand(g, at!.x, at!.y);
    giveMoney(g, 200);
    let started = 0;
    for (let i = 0; i < 40; i++) {
      g.inject({ worldEvent: "trader" });
      g.drainEvents();
      const rec = life(g).evt;
      if (!rec) continue;
      started++;
      expect(districtAt(a, rec.x, rec.y)).not.toBe(sealed);
      expect(ok.has(districtAt(a, rec.x, rec.y))).toBe(true);
    }
    expect(started).toBeGreaterThan(10);
  });

  it("the trader's card puts an article before a single thing they sell", () => {
    const spec = lifeSpec({ events: 0, eventKinds: ["trader"] }, (s) => {
      s.items.find((i) => i.id === traderItem(s))!.name = "Revolver";
    });
    const g = lifeGame(spec, 1, true);
    stand(g, X, ROAD_Y, 0);
    giveMoney(g, 200);
    const { ev } = start(g, "trader");
    expect(worldEvents(ev)[0]!.text).toMatch(/, selling a Revolver that no shop sells\. Go and buy one before they move on\.$/);
  });
});
