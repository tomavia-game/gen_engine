import type { GameSpec, Quest, View } from "@gen/spec";
import { clip } from "../../util/text";
import { late } from "./late";
import type { Fix, IdeaWorld } from "./types";

type Stage = Quest["stages"][number];

const stage = (text: string, type: Stage["objective"]["type"], ref: string, n = 1): Stage => ({ text: clip(text, 80), objective: { type, ref, to: "", n }, then: [] });
const nameIn = (xs: readonly { id: string; name: string }[], id: string) => xs.find((x) => x.id === id)?.name ?? id;
const LEAD = 3;

export function shapeStages(shape: NonNullable<GameSpec["shape"]>, authored: readonly Stage[], w: IdeaWorld): Stage[] | null {
  const lead = (stop: (s: Stage) => boolean) => {
    const at = authored.findIndex(stop);
    return (at < 0 ? [...authored] : authored.slice(0, at)).filter((s) => s.objective.type !== "defeat").slice(0, LEAD);
  };
  if (shape.kind === "heist") {
    const { place, target, out } = shape;
    return [
      ...lead((s) => s.objective.ref === place || s.objective.ref === target),
      stage(`Get into ${nameIn(w.regions, place)}`, "reach", place),
      stage(`Take the ${nameIn(w.items, target).replace(/^the /i, "")}`, "collect", target),
      stage(`Get out to ${nameIn(w.regions, out)}`, "reach", out),
    ];
  }
  if (shape.kind === "case") {
    const asked = new Set(authored.filter((s) => s.objective.type === "talk").map((s) => s.objective.ref));
    const suspects = shape.suspects.filter((id) => !asked.has(id));
    return [
      ...lead((s) => s.objective.ref === shape.hearer).slice(0, LEAD),
      ...suspects.map((id) => stage(`Question ${nameIn(w.npcs, id)}`, "talk", id)),
      stage(`Tell ${nameIn(w.npcs, shape.hearer)} who did it`, "talk", shape.hearer),
    ];
  }
  if (shape.kind === "hold") {
    return [
      ...lead((s) => s.objective.type === "survive" || s.objective.type === "defend"),
      stage(`Get to ${nameIn(w.regions, shape.region)}`, "reach", shape.region),
      stage(`Hold ${nameIn(w.regions, shape.region)}`, "survive", "", shape.rounds),
    ];
  }
  return null;
}

function fromEngine(shape: NonNullable<GameSpec["shape"]>, main: Quest, w: IdeaWorld, view: View, fix: Fix): boolean {
  if (!late.applyShape || shape.kind === "journey") return false;
  const last = main.stages[main.stages.length - 1];
  const finale = last && last.objective.type === "defeat" && w.bosses.some((b) => b.id === last.objective.ref) ? [last] : undefined;
  const made = late.applyShape({ ...w, shape, win: { kind: "quest", ref: main.id, n: 0 }, meta: { title: main.title, view } } as unknown as GameSpec, finale);
  const quest = made.quests.find((q) => q.id === main.id);
  if (!quest?.stages.length) return false;
  if (JSON.stringify(quest.stages) !== JSON.stringify(main.stages)) fix(`main quest ${main.id}: steps built from the ${shape.kind}`);
  main.stages = quest.stages;
  for (const r of made.regions) Object.assign(w.regions.find((x) => x.id === r.id) ?? {}, r, r.waves ? {} : { waves: undefined });
  return true;
}

export function shapeQuest(shape: GameSpec["shape"], main: Quest, w: IdeaWorld, view: View, fix: Fix): void {
  if (!shape || fromEngine(shape, main, w, view, fix)) return;
  const stages = shapeStages(shape, main.stages, w);
  if (stages) {
    main.stages = stages.filter((s, i) => i === 0 || s.objective.type !== stages[i - 1]!.objective.type || s.objective.ref !== stages[i - 1]!.objective.ref);
    fix(`main quest ${main.id}: steps built from the ${shape.kind}`);
  }
  if (shape.kind === "heist") {
    const place = w.regions.find((r) => r.id === shape.place)!;
    const placed = w.regions.some((r) => r.beats.some((b) => b.ref === shape.target)) || w.objects.some((o) => o.item === shape.target);
    if (!placed) {
      const at = place.beats.findIndex((b) => b.beat === "exit" || b.beat === "boss");
      place.beats.splice(at < 0 ? place.beats.length : at, 0, { beat: "treasure", ref: shape.target });
      fix(`heist: ${shape.target} was nowhere; placed in ${place.id}`);
    }
  }
  if (shape.kind === "hold") {
    const r = w.regions.find((x) => x.id === shape.region)!;
    r.waves = { count: shape.rounds, seconds: r.waves?.seconds ?? 30 };
    if (!r.beats.some((b) => b.beat === "waves")) r.beats.splice(Math.max(1, r.beats.length - 1), 0, { beat: "waves", ref: "" });
  }
}

export function savedFlags(w: Pick<GameSpec, "shape" | "start" | "regions" | "rules" | "quests" | "dialogues" | "objects">, fix: Fix): void {
  const shape = w.shape;
  if (shape?.kind !== "clock") return;
  const set = new Set<string>();
  const scan = (xs: readonly { do: string; ref: string }[]) => xs.forEach((a) => a.do === "set_flag" && set.add(a.ref));
  w.rules.forEach((r) => scan(r.do));
  w.quests.forEach((q) => (scan(q.rewards), q.stages.forEach((s) => scan(s.then))));
  w.dialogues.forEach((d) => d.nodes.forEach((n) => (scan(n.do), n.choices.forEach((c) => scan(c.do)))));
  w.objects.forEach((o) => o.flag && set.add(o.flag));
  const places = w.regions.filter((r) => r.id !== w.start).flatMap((r) => r.landmarks.map((l) => l.id));
  shape.moments.forEach((m, i) => {
    if (!m.saved || set.has(m.saved)) return;
    const at = places.length ? places[i % places.length]! : "";
    const region = w.regions[(i + 1) % w.regions.length]!.id;
    w.rules.push({ id: `reach_${m.id}`.slice(0, 48), on: at ? "enter_landmark" : "enter_region", ref: at || region, n: 0, if: [], do: [{ do: "set_flag", ref: m.saved, n: 0, at: "", text: "" }], once: true });
    fix(`clock: nothing could prevent "${m.name}"; getting to ${at || region} in time now does`);
  });
}
