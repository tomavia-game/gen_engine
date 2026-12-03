/**
 * X1 exploration as an OpenSystem (order 15, after vehicles, before crime):
 *
 * - `modes`: while the player is up on a roof or mid-move, Interact is kept from the
 *   systems that run before this one (no getting into a car parked below a roof).
 * - `prePlayer`: moves in progress, the jump button's moves (climb, vault, jump, zip,
 *   drop) and walking on roofs; returns true whenever it moved the player itself, so the
 *   street controller and its interact pass stay out. Interact searches a stash or reads
 *   a note within reach.
 * - `world`: collectibles walked into, the `discovered` trigger for places the core
 *   discovered this tick, and `entered_building` after going through a door.
 * - `sync`: state.open.explore and the player's `level`, `z` and Raised flag.
 *
 * Runs only when spec.open.explore is set.
 */
import { Button, DT, EXPLORE, Flag, type ExploreView, type SimEvent } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { isDriving } from "../core";
import type { OpenSystem } from "../systems";
import { cache, ed, exploring, roofUnder } from "./data";
import { climbName } from "./guide";
import { applyLevel, begin, jumpOption, roofWalk, settleLevel, tickAct } from "./move";
import { find, grabCollectibles, searchable } from "./secrets";

interface Scratch {
  ev: number;
  interact: boolean;
  pending: { type: "entered_building" | "discovered"; ref: string }[];
}
const scratch = new WeakMap<Game, Scratch>();
function sc(g: Game): Scratch {
  let s = scratch.get(g);
  if (!s) scratch.set(g, (s = { ev: 0, interact: false, pending: [] }));
  return s;
}

/** Is another interactable thing nearer than `d`? Then interact is theirs. */
function otherNearer(g: Game, d: number): boolean {
  const p = g.player;
  const near = g.spatial.query(p.x - d, p.y - d, p.x + d, p.y + d, g.q3);
  for (const e of near as Entity[]) {
    if (e === p || !(e.flags & Flag.Interactable) || !e.alive) continue;
    if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < d * d) return true;
  }
  return false;
}

export const exploreSystem: OpenSystem = {
  id: "explore",
  order: 15,

  load(g, fromSave) {
    if (!exploring(g)) return;
    const d = ed(g);
    const c = cache(g);
    if (!fromSave && d.lastArea !== g.area.id) {
      // Through a door: a fresh area puts the player on the ground.
      d.act = null;
      d.level = 0;
      d.roof = -1;
      const s = sc(g);
      const inside = (id: string) => c.interiorOf.has(id) || !!c.open?.open?.pois.some((p) => p.interior === id);
      const poiOf = (id: string) => c.open?.open?.pois.find((p) => p.interior === id)?.id ?? "";
      if (inside(g.area.id)) {
        if (!d.entered.includes(g.area.id)) d.entered.push(g.area.id);
        g.emit({ t: "building", state: "enter", x: round(g.player.x), y: round(g.player.y) });
        s.pending.push({ type: "entered_building", ref: poiOf(g.area.id) });
      } else if (d.lastArea && inside(d.lastArea)) {
        g.emit({ t: "building", state: "leave", x: round(g.player.x), y: round(g.player.y) });
      }
    }
    d.lastArea = g.area.id;
    applyLevel(g, d);
  },

  inject(g, inj) {
    // A position on a walkable roof puts the player up there (state injection, bots).
    if (!exploring(g) || !inj.pos) return;
    const d = ed(g);
    const c = cache(g);
    d.act = null;
    const r = c.open && g.area.id === c.open.id ? roofUnder(c, g.player.x, g.player.y) : -1;
    d.level = r >= 0 ? 1 : 0;
    d.roof = r;
    applyLevel(g, d);
  },

  modes(g) {
    if (!exploring(g)) return;
    const s = sc(g);
    s.ev = g.events.length;
    s.interact = g.pressed(Button.Interact);
    const d = ed(g);
    if ((d.level > 0 || d.act) && g.input.buttons & Button.Interact) g.input = { ...g.input, buttons: g.input.buttons & ~Button.Interact };
  },

  prePlayer(g) {
    if (!exploring(g) || isDriving(g) || !g.player.alive) return false;
    const d = ed(g);
    const s = sc(g);
    settleLevel(g, d);
    if (d.vcd > 0) d.vcd -= DT;
    if (d.act) {
      tickAct(g, d);
      return true;
    }
    if (g.pressed(Button.Jump)) {
      const o = jumpOption(g);
      if (o) {
        begin(g, d, o);
        tickAct(g, d);
        return true;
      }
    }
    if (s.interact) {
      const st = searchable(g, d);
      if (st && (d.level > 0 || !otherNearer(g, Math.hypot(st.x - g.player.x, st.y - g.player.y)))) {
        g.d.pl.interactBuf = 0;
        find(g, d, st);
      }
    }
    if (d.level > 0) {
      roofWalk(g, d);
      return true;
    }
    return false;
  },

  world(g) {
    if (!exploring(g)) return;
    const d = ed(g);
    const s = sc(g);
    if (!d.act) grabCollectibles(g, d);
    for (let i = s.ev; i < g.events.length; i++) {
      const e = g.events[i] as SimEvent;
      if (e.t === "discover") s.pending.push({ type: "discovered", ref: `${e.poi}|${e.kind}` });
    }
    s.ev = g.events.length;
    const list = s.pending.splice(0);
    for (const x of list) g.signal(x.type, x.ref, 0);
  },

  sync(g) {
    if (!exploring(g)) return;
    const st = g.d.state;
    const view = st.open;
    if (!view) return;
    const d = ed(g);
    const c = cache(g);
    applyLevel(g, d);
    const foundColl = d.found.filter((id) => c.byId.get(id)?.kind === "collectible").length;
    const foundStash = d.found.filter((id) => c.byId.get(id)?.kind === "stash").length;
    const total = g.spec.open?.explore?.collectible ? c.collectibles : 0;
    const v: ExploreView = { level: d.level, prompt: "", found: foundColl, total, stashes: foundStash, stashTotal: c.stashes, what: "", foundIds: d.found };
    if (st.mode === "playing" && !d.act && !isDriving(g)) promptFor(g, v);
    view.explore = v;
  },
};

/** What the buttons would do here, and what on. */
function promptFor(g: Game, v: ExploreView): void {
  const d = ed(g);
  const c = cache(g);
  const s = searchable(g, d);
  if (s) {
    v.prompt = "search";
    v.what = s.kind === "note" ? `the ${g.spec.items.find((i) => i.id === s.item)?.name ?? "note"}` : "the hidden stash";
    return;
  }
  const o = jumpOption(g);
  if (o) {
    v.prompt = o.kind;
    if (o.kind === "climb") {
      const p = g.player;
      const cl = c.climbs.find((x) => x.kind !== "zipline" && (d.level === 0 ? Math.hypot(x.x - p.x, x.y - p.y) : Math.hypot(x.to.x - p.x, x.to.y - p.y)) <= EXPLORE.useRange);
      v.what = climbName(cl?.kind ?? "ladder");
    } else v.what = o.kind === "zip" ? "the zip line" : o.kind === "jump" ? "the next roof" : o.kind === "drop" ? "the street" : "the obstacle";
    return;
  }
  if (d.level === 0 && c.open && g.area.id === c.open.id) {
    const p = g.player;
    for (const b of c.buildings) {
      if (b.door && b.interior && Math.hypot(b.door.x - p.x, b.door.y - p.y) <= 1.6) {
        v.prompt = "enter";
        v.what = "the building";
        return;
      }
    }
  }
}

const round = (v: number) => Math.round(v * 100) / 100;
