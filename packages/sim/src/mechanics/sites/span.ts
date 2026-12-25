import { SITE_TUNING, Tile, type SiteClock } from "@gen/spec";
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import { OBJECT_IMPLS, writeObjectCells } from "../../objects";

const SPAN_WARN = SITE_TUNING.warn;

const there = (g: Game): number => (g.side ? Tile.Solid : Tile.Empty);
const away = (g: Game): number => (g.side ? Tile.Empty : Tile.Pit);

type Look = "on" | "tell" | "spawn" | "off";

function lookOf(g: Game, e: Entity): Look {
  const o = e.obj!;
  if (o.gate) {
    const left = plateLeft(g, o.gate.ref);
    return !g.d.state.flags[o.gate.ref] ? "off" : left < SPAN_WARN ? "tell" : "on";
  }
  const c = o.clock as SiteClock;
  const t = (((g.d.playTime - (g.d.still ?? 0) - c.at) % c.every) + c.every) % c.every;
  if (t >= c.on) return c.every - t < SPAN_WARN ? "spawn" : "off";
  return c.on - t < Math.min(SPAN_WARN, c.on / 2) ? "tell" : "on";
}

function plateLeft(g: Game, flag: string): number {
  for (const e of g.d.state.entities as Entity[]) if (e.obj?.flag === flag && e.obj.clock) return (e.obj.left as number | undefined) ?? 9;
  return 9;
}

OBJECT_IMPLS.span = {
  init(g, e) {
    e.obj!.always = true;
    e.obj!.up = undefined;
    OBJECT_IMPLS.span!.update!(g, e);
  },
  update(g, e) {
    const o = e.obj!;
    const look = lookOf(g, e);
    const up = look === "on" || look === "tell";
    if (up !== o.up) {
      o.up = up;
      writeObjectCells(g, e, up ? there(g) : away(g));
      g.emit({ t: "object", id: e.id, ref: e.ref, type: "span", state: up ? "on" : "off", x: e.x, y: e.y });
    }
    setAnim(e, look);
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
