import type { GameSpec, Objective, Quest } from "@gen/spec";
import type { Ctx } from "../context";
import { buildModel } from "../solver/model";
import { search } from "../solver/search";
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

function districtsReached(spec: GameSpec, done: ReadonlySet<string>, stopAt: string, stage: number): Set<string> | null {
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
  const plain = search(model, SEARCH_STATES);
  if (plain.complete) return new Set(plain.union.regions);
  const paced = search(model, SEARCH_STATES, { paced: true });
  return paced.complete ? new Set([...plain.union.regions, ...paced.union.regions]) : null;
}

function visited(spec: GameSpec, q: Quest, upTo: number): string[] {
  const place = (id: string) => spec.npcs.find((n) => n.id === id)?.at ?? spec.objects.find((x) => x.id === id)?.at ?? id;
  return [q.mission?.giver ? place(q.mission.giver) : q.mission?.at ?? "", ...q.stages.slice(0, upTo).flatMap((st) => [place(st.objective.ref), place(st.objective.to)])];
}

export function newPlacesAt(spec: GameSpec, qi: number, si: number): NewPlaces | null {
  const q = spec.quests[qi];
  const o = q?.stages[si]?.objective;
  if (!spec.open || !q?.mission || !o || !countsPlaces(o)) return null;
  const places = placesIn(spec, o.ref);
  const before = questsBefore(spec, q.id);
  const now = districtsReached(spec, before, q.id, si);
  if (!now) return null;
  const shut = [...new Set(places.filter((p) => !now.has(p.region)).map((p) => p.region))];
  if (!shut.length) return null;

  let opened: string[] = [];
  let opener = "";
  const newSince = (was: Set<string> | null) => (was ? [...now].filter((r) => !was.has(r) && spec.regions.some((x) => x.id === r && x.layout === "top_open")) : []);
  if (si > 0) {
    opened = newSince(districtsReached(spec, before, q.id, 0));
    if (opened.length) opener = q.id;
  }
  if (!opener) {
    for (const id of before) {
      const rest = new Set([...before].filter((x) => x !== id && !questsBefore(spec, x).has(id)));
      const fresh = newSince(districtsReached(spec, rest, id, 0));
      if (fresh.length && (!opener || fresh.length < opened.length)) (opened = fresh), (opener = id);
    }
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
  return spec.quests.flatMap((q, qi) => q.stages.flatMap((_, si) => {
    const at = newPlacesAt(spec, qi, si);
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
