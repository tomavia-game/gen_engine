import { Tile } from "@gen/spec";
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import { OBJECT_IMPLS, writeObjectCells } from "../../objects";

const SPAN_WARN = 0.6;

const there = (g: Game): number => (g.side ? Tile.Solid : Tile.Empty);
const away = (g: Game): number => (g.side ? Tile.Empty : Tile.Pit);

function phaseIn(g: Game, e: Entity): number {
  const c = e.obj!.clock as { every: number; on: number; at: number };
  return (((g.d.playTime - (g.d.still ?? 0) - c.at) % c.every) + c.every) % c.every;
}

OBJECT_IMPLS.span = {
  init(g, e) {
    e.obj!.always = true;
    e.obj!.up = undefined;
    OBJECT_IMPLS.span!.update!(g, e);
  },
  update(g, e) {
    const o = e.obj!;
    const t = phaseIn(g, e);
    const up = t < o.clock.on;
    if (up !== o.up) {
      o.up = up;
      writeObjectCells(g, e, up ? there(g) : away(g));
      g.emit({ t: "object", id: e.id, ref: e.ref, type: "span", state: up ? "on" : "off", x: e.x, y: e.y });
    }
    setAnim(e, up ? (t > o.clock.on - SPAN_WARN ? "tell" : "on") : "off");
  },
  restore(g, e) {
    writeObjectCells(g, e, e.obj!.up ? there(g) : away(g));
  },
};

OBJECT_IMPLS.power_source = {
  init(_g, e) {
    e.light = 3;
    setAnim(e, "on");
  },
};
