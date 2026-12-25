import { HOLD_ROUNDS, Shape, type ShapeId } from "@gen/spec";
import type { Concept } from "../../idea/concept";
import type { IdeaParts } from "../../idea/parts";
import { arr, clamp, clip, int, slug, str, tier, uniq, uniqueSlug } from "../../util/text";
import { normActions, type Ctx } from "../logic";
import type { Fix, IdeaWorld } from "./types";

type Rec = Record<string, unknown>;
const list = (x: unknown): Rec[] => arr(x).filter((v): v is Rec => !!v && typeof v === "object");

export function shapeOf(c: Concept, parts: IdeaParts, w: IdeaWorld, ctx: Ctx, fix: Fix): Shape | undefined {
  const kind = c.shape as ShapeId;
  if (kind === "journey") return { kind: "journey" };
  const raw = parts[kind] as Rec | undefined;
  const made = raw ? BUILD[kind](raw, w, ctx) : null;
  const r = made ? Shape.safeParse(made) : null;
  if (r?.success) return r.data;
  fix(`shape: ${kind} could not be built (${!raw ? "nothing was written for it" : r ? `${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}` : "the places or people it needs do not exist"}); the game is a journey`);
  return { kind: "journey" };
}

function named(xs: Rec[], max: number): (Rec & { id: string })[] {
  const used = new Set<string>();
  return xs.slice(0, max).map((x, i) => ({ ...x, id: uniqueSlug(slug(x.id || x.name, `part_${i + 1}`), used) }));
}

const acts = (xs: unknown, ctx: Ctx, max: number) => normActions(xs, ctx, max);

const BUILD: Record<Exclude<ShapeId, "journey">, (r: Rec, w: IdeaWorld, ctx: Ctx) => unknown> = {
  heist(r, w, ctx) {
    const { t } = ctx;
    const place = t.region.resolve(r.place);
    const target = t.item.resolve(r.target);
    if (!place || !target) return null;
    const out = [t.region.resolve(r.out), w.start, w.regions[0]!.id].find((x) => x && x !== place) ?? place;
    return {
      kind: "heist", target, place, out,
      approaches: named(list(r.approaches), 4).map((a) => ({ id: a.id, name: clip(a.name, 40), desc: clip(a.desc, 140), item: t.item.resolve(a.item), via: t.landmark.resolve(a.via) || t.region.resolve(a.via), do: acts(a.do, ctx, 4) })),
      intel: named(list(r.intel), 5).map((a) => ({ id: a.id, name: clip(a.name, 40), desc: clip(a.desc, 140), region: t.region.resolve(a.region) || w.start, at: t.landmark.resolve(a.at), from: t.npc.resolve(a.from), do: acts(a.do, ctx, 3) })),
      trouble: { text: clip(r.trouble, 140), do: acts(r.troubleDo, ctx, 5) },
    };
  },
  clock(r, _w, ctx) {
    const moments = named(list(r.moments), 8)
      .map((m) => ({ id: m.id, at: int(m.at, 5, 1, 10), name: clip(m.name, 50), text: clip(m.text, 140), saved: m.saved ? slug(m.saved, "") : `saved_${m.id}`.slice(0, 48), do: acts(m.do, ctx, 4) }))
      .sort((a, b) => a.at - b.at);
    return { kind: "clock", mode: r.mode === "loop" ? "loop" : "once", span: tier(r.span), what: clip(r.what, 60), moments };
  },
  case(r, w, ctx) {
    const { t } = ctx;
    const culprit = t.npc.resolve(r.culprit);
    if (!culprit) return null;
    const told = t.npc.resolve(r.hearer);
    const asked = uniq([culprit, ...arr(r.suspects).map((x) => t.npc.resolve(x)).filter(Boolean)]);
    const hearer = told && told !== culprit ? told : w.npcs.find((n) => !asked.includes(n.id))?.id ?? "";
    const others = w.npcs.map((n) => n.id).filter((id) => id !== hearer && !asked.includes(id));
    const suspects = [...asked.filter((id) => id !== hearer), ...others].slice(0, Math.max(3, Math.min(6, asked.length)));
    if (!hearer || suspects.length < 3) return null;
    const raw = named(list(r.clues), 10);
    const idOf = new Map(raw.map((x) => [str(x.name).toLowerCase(), x.id]));
    const clues = raw.flatMap((x) => {
      const npc = t.npc.resolve(x.ref);
      const thing = t.object.resolve(x.ref) || t.item.resolve(x.ref);
      const place = t.landmark.resolve(x.ref);
      const from = x.from === "person" && npc ? "person" : x.from === "place" && place ? "place" : thing ? "thing" : place ? "place" : npc ? "person" : "";
      if (!from) return [];
      const after = raw.find((y) => y.id === slug(x.after, ""))?.id ?? idOf.get(str(x.after).toLowerCase()) ?? "";
      return [{
        id: x.id, name: clip(x.name, 40), text: clip(x.text, 160), points: suspects.includes(t.npc.resolve(x.points)) ? t.npc.resolve(x.points) : "",
        clears: arr(x.clears).map((y) => t.npc.resolve(y)).filter((y) => y && y !== culprit && suspects.includes(y)).slice(0, 3),
        from, ref: from === "person" ? npc : from === "thing" ? thing : place, region: t.region.resolve(x.region) || w.start, after: after === x.id ? "" : after,
      }];
    });
    const against = clues.filter((x) => x.points === culprit).length;
    if (clues.length < 3 || !against) return null;
    return { kind: "case", question: clip(r.question, 120), suspects, culprit, hearer, need: clamp(int(r.need, 3, 1, 6), 1, against), clues };
  },
  hold(r, w, ctx) {
    const { t } = ctx;
    const region = t.region.resolve(r.region) || w.regions[w.regions.length - 1]!.id;
    const heart = t.object.resolve(r.heart) || t.landmark.resolve(r.heart) || w.regions.find((x) => x.id === region)?.landmarks[0]?.id;
    const material = t.item.resolve(r.material);
    if (!heart || !material) return null;
    return {
      kind: "hold", heart, region, rounds: HOLD_ROUNDS[tier(r.rounds) as 1], calm: tier(r.calm), material,
      builds: named(list(r.builds), 6).map((b) => ({ id: b.id, name: clip(b.name, 40), desc: clip(b.desc, 120), kind: b.kind, cost: tier(b.cost), look: clip(b.look, 140) })),
    };
  },
};
