import type { GameSpec, Objective, Quest } from "@gen/spec";
import type { Ctx } from "../context";
import { buildModel } from "../solver/model";
import { search, type Union } from "../solver/search";
import { questsBefore } from "./held";

export interface NewPlaces {
  qi: number;
  si: number;
  quest: string;
  asked: number;
  sure: number;
  shut: string[];
  opened: string[];
}

const SEARCH_STATES = 20_000;
const NEVER: Objective = { type: "choice", ref: "__never", to: "", n: 1 } as Objective;

const countsPlaces = (o: Objective) => o.type === "discover" && o.ref !== "secret" && o.ref !== "collectible";

function placesIn(spec: GameSpec, kind: string): { id: string; region: string }[] {
  const home = spec.open?.home ?? "";
  return spec.regions
    .filter((r) => r.layout === "top_open")
    .flatMap((r) => r.landmarks.filter((l) => l.id !== home && (!kind || (l.poi ?? "landmark") === kind)).map((l) => ({ id: l.id, region: r.id })));
}

interface Reached {
  regions: Set<string>;
  all: boolean;
  stopped: boolean;
  sure: boolean;
}

interface Asked {
  done: ReadonlySet<string>;
  stopAt: string;
  stage: number;
  got: Reached;
}

function districtsReached(spec: GameSpec, done: ReadonlySet<string>, stopAt: string, stage: number, need?: ReadonlySet<string>): Reached {
  const s: GameSpec = JSON.parse(JSON.stringify(spec));
  for (const q of s.quests) {
    if (!q.mission || done.has(q.id)) continue;
    const k = q.id === stopAt ? stage : 0;
    const st = q.stages[k];
    if (!st) continue;
    st.objective = { ...NEVER };
    if (q.id !== stopAt) delete st.begin;
  }
  const model = buildModel(s);
  const until = need && ((u: Union) => [...need].every((r) => u.regions.has(r)));
  const plain = search(model, SEARCH_STATES, { until });
  if (plain.complete) return { regions: new Set(plain.union.regions), all: true, stopped: false, sure: true };
  if (until?.(plain.union)) return { regions: new Set(plain.union.regions), all: false, stopped: true, sure: false };
  const paced = search(model, SEARCH_STATES, { paced: true, until });
  const regions = new Set([...plain.union.regions, ...paced.union.regions]);
  return { regions, all: paced.complete, stopped: !paced.complete && !!until?.(paced.union), sure: false };
}

export class PlaceReach {
  private asked: Asked[] = [];

  constructor(private readonly spec: GameSpec) {}

  changed(): void {
    this.asked = [];
  }

  private ask(done: ReadonlySet<string>, stopAt: string, stage: number, need?: ReadonlySet<string>): Reached {
    const same = this.asked.find((a) => a.stopAt === stopAt && a.stage === stage && a.done.size === done.size && [...done].every((x) => a.done.has(x)));
    if (same && !same.got.stopped) return same.got;
    const got = districtsReached(this.spec, done, stopAt, stage, need);
    this.asked.push({ done, stopAt, stage, got });
    return got;
  }

  covers(done: ReadonlySet<string>, stopAt: string, stage: number, need: ReadonlySet<string>): boolean {
    const known = () => {
      const earlier = this.asked.filter((a) => [...a.done].every((x) => done.has(x)) && (!a.stopAt || done.has(a.stopAt) || (a.stopAt === stopAt && a.stage <= stage)));
      return [...need].every((r) => earlier.some((a) => a.got.regions.has(r)));
    };
    if (known()) return true;
    this.ask(done, "", 0, need);
    if (known()) return true;
    this.ask(done, stopAt, stage, need);
    return known();
  }

  exact(done: ReadonlySet<string>, stopAt: string, stage: number): Reached | null {
    const got = this.ask(done, stopAt, stage);
    return got.all ? got : null;
  }
}

function openerOf(spec: GameSpec, before: ReadonlySet<string>, fresh: (id: string) => { regions: string[]; sure: boolean }): { id: string; regions: string[] } | null {
  const order = [...before];
  const needs = new Map(order.map((id) => [id, questsBefore(spec, id)]));
  const open = new Set(order);
  const found = new Map<string, string[]>();
  while (open.size) {
    const left = [...open];
    const split = (id: string) => Math.min(left.filter((x) => needs.get(id)!.has(x)).length, left.filter((x) => needs.get(x)!.has(id)).length);
    const id = left.reduce((best, x) => (split(x) > split(best) ? x : best));
    open.delete(id);
    const { regions, sure } = fresh(id);
    if (regions.length) found.set(id, regions);
    if (!sure) continue;
    for (const x of left) {
      if (regions.length ? needs.get(id)!.has(x) && order.indexOf(x) > order.indexOf(id) : needs.get(x)!.has(id)) open.delete(x);
    }
  }
  let best: { id: string; regions: string[] } | null = null;
  for (const id of order) {
    const regions = found.get(id);
    if (regions && (!best || regions.length < best.regions.length)) best = { id, regions };
  }
  return best;
}

function visited(spec: GameSpec, q: Quest, upTo: number): string[] {
  const place = (id: string) => spec.npcs.find((n) => n.id === id)?.at ?? spec.objects.find((x) => x.id === id)?.at ?? id;
  return [q.mission?.giver ? place(q.mission.giver) : q.mission?.at ?? "", ...q.stages.slice(0, upTo).flatMap((st) => [place(st.objective.ref), place(st.objective.to)])];
}

export function newPlacesAt(spec: GameSpec, qi: number, si: number, reach = new PlaceReach(spec)): NewPlaces | null {
  const q = spec.quests[qi];
  const o = q?.stages[si]?.objective;
  if (!spec.open || !q?.mission || !o || !countsPlaces(o)) return null;
  const places = placesIn(spec, o.ref);
  const before = questsBefore(spec, q.id);
  if (reach.covers(before, q.id, si, new Set(places.map((p) => p.region)))) return null;
  const at = reach.exact(before, q.id, si);
  if (!at) return null;
  const now = at.regions;
  const shut = [...new Set(places.filter((p) => !now.has(p.region)).map((p) => p.region))];
  if (!shut.length) return null;

  const newSince = (was: Reached | null) => (was ? [...now].filter((r) => !was.regions.has(r) && spec.regions.some((x) => x.id === r && x.layout === "top_open")) : []);
  let opened = si > 0 ? newSince(reach.exact(before, q.id, 0)) : [];
  let opener = opened.length ? q.id : "";
  if (!opener) {
    const by = openerOf(spec, before, (id) => {
      const rest = new Set([...before].filter((x) => x !== id && !questsBefore(spec, x).has(id)));
      const was = reach.exact(rest, id, 0);
      return { regions: newSince(was), sure: !!was?.sure };
    });
    if (by) ({ id: opener, regions: opened } = by);
  }

  const seen = new Set(visited(spec, q, si));
  let found = 0;
  const kindMeets = (ref: string) => !ref || !o.ref || ref === o.ref;
  const count = (x: Quest, upTo: number) => {
    for (const st of x.stages.slice(0, upTo)) if (countsPlaces(st.objective) && kindMeets(st.objective.ref)) found += Math.max(1, st.objective.n);
  };
  count(q, si);
  for (const id of before) {
    const x = spec.quests.find((y) => y.id === id);
    if (!x) continue;
    for (const p of visited(spec, x, x.stages.length)) seen.add(p);
    if (questsBefore(spec, id).has(opener)) count(x, x.stages.length);
  }
  const fresh = places.filter((p) => opened.includes(p.region) && !seen.has(p.id)).length;
  return { qi, si, quest: q.id, asked: Math.max(1, o.n), sure: Math.max(0, fresh - found), shut, opened };
}

export function shutPlaces(spec: GameSpec): NewPlaces[] {
  const reach = new PlaceReach(spec);
  return spec.quests.flatMap((q, qi) => q.stages.flatMap((_, si) => {
    const at = newPlacesAt(spec, qi, si, reach);
    return at && at.asked > at.sure ? [at] : [];
  }));
}

export function checkNewPlaces(ctx: Ctx): void {
  for (const at of shutPlaces(ctx.spec)) {
    ctx.add("open.discover_shut", `quests[${at.qi}].stages[${at.si}].objective.n`,
      `Stage ${at.si + 1} of ${at.quest} asks for ${at.asked} new place${at.asked === 1 ? "" : "s"}, but only ${at.sure} can still be new when it begins: the rest are in ${at.shut.join(", ")}, which the player cannot enter yet.`,
      at.sure ? `Lower n to ${at.sure}.` : `Replace the stage with one the player can do where the story has got to, such as a reach or a talk.`);
  }
}
