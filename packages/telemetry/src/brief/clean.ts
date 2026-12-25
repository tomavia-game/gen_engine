import {
  FALL_WORDS, FAULT_WORDS, LOAD_CLASSES, OBJECTIVES, STUCK_KINDS, TELEMETRY_ACTIONS, TELEMETRY_DEVICES, TELEMETRY_INPUTS, UI_WORDS, type SessionTrace, type TelemetryEvent,
} from "@gen/spec";
import { dict, getOwn } from "../aggregate/util";
import type { BriefCatalog } from "./catalog";
import { UNKNOWN, safeId } from "./text";

const FALLS = new Set<string>(FALL_WORDS);
const ACTIONS = new Set(TELEMETRY_ACTIONS);
const oneOf = <T extends string>(words: readonly T[], value: T): T => (words.includes(value) ? value : (UNKNOWN as T));

export class IdWall {
  constructor(readonly catalog: BriefCatalog | null) {}

  private known(id: string, table: (c: BriefCatalog) => Record<string, unknown>): string {
    if (this.catalog && getOwn(table(this.catalog), id) === undefined) return UNKNOWN;
    return safeId(id);
  }

  quest = (id: string): string => this.known(id, (c) => c.quests);
  area = (id: string): string => this.known(id, (c) => c.areas);
  weapon = (id: string): string => this.known(id, (c) => c.weapons);
  vehicle = (id: string): string => this.known(id, (c) => c.vehicles);
  boss = (id: string): string => (this.catalog && getOwn(this.catalog.sources, id)?.kind !== "boss" ? UNKNOWN : safeId(id));
  source = (id: string): string => (FALLS.has(id) ? id : this.known(id, (c) => c.sources));
  action = (id: string): string => (ACTIONS.has(id) ? id : UNKNOWN);
  objective = (type: string): string => (getOwn(OBJECTIVES as Record<string, unknown>, type) ? type : UNKNOWN);

  tally(rec: Readonly<Record<string, number>> | undefined, id: (k: string) => string): Record<string, number> {
    const out = dict<number>();
    for (const [k, n] of Object.entries(rec ?? {})) out[id(k)] = (out[id(k)] ?? 0) + n;
    return out;
  }

  event(ev: TelemetryEvent): TelemetryEvent {
    const e = { ...ev } as Record<string, unknown>;
    const fix = (k: string, id: (v: string) => string) => {
      if (typeof e[k] === "string") e[k] = id(e[k]);
    };
    fix("q", this.quest);
    fix("k", this.objective);
    fix("a", this.area);
    fix("ga", this.area);
    fix("by", this.source);
    fix("boss", this.boss);
    fix("ref", this.boss);
    if (Array.isArray(e.p)) e.p = (e.p as string[]).map(this.action);
    if (ev.e === "again") e.id = ev.what === "area" ? this.area(ev.id) : ev.what === "boss" ? this.boss(ev.id) : this.quest(ev.id);
    if (ev.e === "stuck" && !STUCK_KINDS.includes(ev.how)) e.how = "wander";
    return e as TelemetryEvent;
  }

  trace(t: SessionTrace): SessionTrace {
    const allowed = (ev: TelemetryEvent) => (ev.e !== "fault" || FAULT_WORDS.includes(ev.why)) && (ev.e !== "ui" || UI_WORDS.includes(ev.w));
    return {
      ...t,
      id: /^[0-9a-f]{12}$/.test(t.id) ? t.id : UNKNOWN,
      dev: oneOf(TELEMETRY_DEVICES, t.dev),
      inp: t.inp.map((x) => oneOf(TELEMETRY_INPUTS, x)),
      r: t.r.map((x) => oneOf(["2d", "3d"], x)),
      ...(t.load === undefined ? {} : { load: oneOf(LOAD_CLASSES, t.load) }),
      acts: this.tally(t.acts, this.action),
      veh: t.veh && this.tally(t.veh, this.vehicle),
      wpn: t.wpn && this.tally(t.wpn, this.weapon),
      dmg: t.dmg && this.tally(t.dmg, this.source),
      b: t.b.map((b) => ({ q: b.q, ev: b.ev.filter(allowed).map((ev) => this.event(ev)) })),
      path: t.path.map((p) => ({ a: this.area(p.a), p: p.p })),
    };
  }
}
