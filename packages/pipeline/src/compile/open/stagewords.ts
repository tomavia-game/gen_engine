import type { Region, WorldObject } from "@gen/spec";
import { clip, slug, str } from "../../util/text";
import { nearScore } from "../ids";
import type { Ctx } from "../logic";
import { o, titleish, type Rec } from "./context";

type Fix = (m: string) => void;
const USED = new Set<string>(["altar", "switch", "torch"]);
const GOES_TO: Record<string, { key: "ref" | "to"; words: string }> = { reach: { key: "ref", words: "to|reach|at" }, drive: { key: "to", words: "to" } };

const say = (x: unknown) => ` ${slug(x, "").replace(/_/g, " ")} `;

export function landmarksNamed(text: string, regions: readonly Region[]): { id: string; name: string; region: string }[] {
  const said = say(text);
  const hits = regions.flatMap((r) => r.landmarks.map((l) => ({ id: l.id, name: l.name, region: r.id }))).filter((l) => l.name.length > 2 && said.includes(say(l.name)));
  return hits.filter((h) => !hits.some((x) => x !== h && x.name.length > h.name.length && say(x.name).includes(say(h.name))));
}

function place(raw: Rec, ctx: Ctx, regions: readonly Region[], mission: Rec): { told?: { id: string; name: string; region: string }; hints: Set<string> } {
  const named = landmarksNamed(str(raw.text), regions);
  const m = o(mission.mission);
  const hints = [ctx.t.landmark.resolve(o(raw.objective).to), ...named.map((l) => l.id)].filter(Boolean);
  if (!hints.length) hints.push(...[...landmarksNamed(str(mission.title), regions).map((l) => l.id), ctx.t.landmark.resolve(m.at)].filter(Boolean));
  return { ...(named.length === 1 ? { told: named[0]! } : {}), hints: new Set(hints) };
}

function usedObject(raw: Rec, ctx: Ctx, objects: WorldObject[], regions: readonly Region[], mission: Rec, fix: Fix): string {
  const ob = o(raw.objective);
  const { told, hints } = place(raw, ctx, regions, mission);
  const near = objects.filter((x) => hints.has(x.at)).map((x) => x.id);
  const id = ctx.t.object.resolve(ob.ref, undefined, 0.5, near);
  const cur = objects.find((x) => x.id === id);
  const at = (lm: string) => objects.filter((x) => x.at === lm && (USED.has(x.type) || x.type === cur?.type))
    .sort((a, b) => Number(b.type === cur?.type) - Number(a.type === cur?.type) || nearScore(str(raw.text), b.name) - nearScore(str(raw.text), a.name))[0];
  if (!told) return cur?.id ?? [...hints].map((lm) => at(lm)?.id).find(Boolean) ?? "";
  if (cur && (!cur.at || cur.at === told.id || say(raw.text).includes(say(cur.name)) || Number(ob.n) > 1 || !USED.has(cur.type))) return cur.id;
  const there = at(told.id);
  if (there) {
    fix(`mission ${slug(mission.id)}: "${str(raw.text)}" names ${told.name}, so it uses ${there.id} there${cur ? `, not ${cur.id}` : ""}`);
    return there.id;
  }
  const home = cur && regions.flatMap((r) => r.landmarks).find((l) => l.id === cur.at);
  const what = (cur ? cur.name.replace(home?.name ?? "", "") : titleish(slug(ob.ref, "").replace(told.id, ""))).replace(/\s+/g, " ").trim() || "Marker";
  const name = clip(`${told.name} ${what}`, 40);
  const made = ctx.t.object.add(slug(name), name);
  objects.push({ id: made, type: cur?.type ?? "altar", name, ...(cur?.look ? { look: { ...cur.look } } : {}), region: told.region, at: told.id, item: "", flag: "", text: "", hidden: false } as WorldObject);
  fix(`mission ${slug(mission.id)}: "${str(raw.text)}" names ${told.name}, where nothing could be used; ${made} stands there now${cur ? ` (it used ${cur.id})` : ""}`);
  return made;
}

export function objectiveBySay(raw: Rec, ctx: Ctx, objects: WorldObject[], regions: readonly Region[], mission: Rec, fix: Fix): Rec {
  const ob = o(raw.objective);
  const type = slug(ob.type, "");
  if (type === "activate") {
    const ref = usedObject(raw, ctx, objects, regions, mission, fix);
    return ref ? { ...ob, ref } : ob;
  }
  const goes = GOES_TO[type];
  const id = goes ? ctx.t.landmark.resolve(ob[goes.key]) : "";
  if (!goes || !id) return ob;
  const named = landmarksNamed(str(raw.text), regions);
  if (named.length !== 1 || named[0]!.id === id || !new RegExp(` (?:${goes.words})(?: the)?${say(named[0]!.name)}`).test(say(raw.text))) return ob;
  fix(`mission ${slug(mission.id)}: "${str(raw.text)}" names ${named[0]!.name}, so it goes there, not to ${id}`);
  return { ...ob, [goes.key]: named[0]!.id };
}

