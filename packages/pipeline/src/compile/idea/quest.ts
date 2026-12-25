import { OBJECTIVES, SHAPE_FLAG, applyShape, caseOf, clockOf, heistOf, holdOf, shapeFlags, type GameSpec, type Quest } from "@gen/spec";
import type { IdeaParts } from "../../idea/parts";
import { clip, str } from "../../util/text";
import type { Fix, IdeaWorld } from "./types";

type Stage = Quest["stages"][number];

const stage = (text: string, type: Stage["objective"]["type"], ref: string, n = 1): Stage => ({ text: clip(text, 80), objective: { type, ref, to: "", n }, then: [] });
const nameIn = (xs: readonly { id: string; name: string }[], id: string) => xs.find((x) => x.id === id)?.name ?? id;
const LEAD = 3;
const HOLD_SECONDS = 40;

function journeySteps(shape: NonNullable<GameSpec["shape"]>, authored: readonly Stage[], w: Told): Stage[] | null {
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
  if (shape.kind === "hold" && w.open) return [
    stage(`Get to ${nameIn(w.regions, shape.region)}`, "reach", shape.region),
    stage(`Protect ${nameIn(w.objects, shape.heart)}`, "defend", shape.heart, HOLD_SECONDS),
  ];
  if (shape.kind === "hold") {
    return [
      ...lead((s) => s.objective.type === "survive" || s.objective.type === "defend"),
      stage(`Get to ${nameIn(w.regions, shape.region)}`, "reach", shape.region),
      stage(`Hold ${nameIn(w.regions, shape.region)}`, "survive", "", shape.rounds),
    ];
  }
  return null;
}

type Told = Pick<GameSpec, "quests" | "win" | "regions" | "npcs" | "items" | "objects" | "bosses" | "enemies" | "open">;
const lives = (s: Told, ref: string) => !ref || [s.regions, s.npcs, s.items, s.objects, s.bosses, s.enemies].some((xs) => xs.some((x) => x.id === ref)) || s.regions.some((r) => r.landmarks.some((l) => l.id === ref));

export function plainQuest(s: Told, shape: GameSpec["shape"]): void {
  const main = s.quests.find((q) => q.id === s.win.ref && q.main) ?? s.quests.find((q) => q.main);
  if (!shape || shape.kind === "journey" || !main || (shape.kind === "clock" && s.open)) return;
  const flags = new Set(shapeFlags({ shape }));
  const kept = main.stages.filter((x) => !(x.objective.type === "choice" && flags.has(x.objective.ref)));
  const last = s.regions[s.regions.length - 1]!;
  const go = stage(`Reach ${last.name}`, "reach", last.id);
  const made = (journeySteps(shape, kept, s) ?? [...kept, go]).filter((x) => lives(s, x.objective.ref) && x.objective.type in OBJECTIVES);
  main.stages = made.length ? made : [go];
}

function writtenSteps(w: Pick<GameSpec, "shape">, parts: IdeaParts): Stage[] {
  const said = (part: "heist" | "clock" | "case" | "hold", key: string) => str(parts[part]?.[key]).trim();
  const heist = heistOf(w), clock = clockOf(w);
  const lines: [string, Stage["objective"]["type"], string][] = heist
    ? [[said("heist", "choose"), "choice", SHAPE_FLAG.heistWay], [said("heist", "take"), "collect", heist.target], [said("heist", "leave"), "choice", SHAPE_FLAG.heistOut]]
    : clock ? [[said("clock", "task"), "choice", clock.mode === "loop" ? SHAPE_FLAG.clockBroken : SHAPE_FLAG.clockOver]]
      : caseOf(w) ? [[said("case", "find"), "choice", SHAPE_FLAG.caseReady], [said("case", "tell"), "choice", SHAPE_FLAG.caseNamed]]
        : holdOf(w) ? [[said("hold", "stand"), "choice", SHAPE_FLAG.holdDone]] : [];
  return lines.filter(([text]) => text).map(([text, type, ref]) => stage(text, type, ref));
}

export function shapeQuest(main: Quest | undefined, w: IdeaWorld, parts: IdeaParts | null, fix: Fix): void {
  if (!w.shape || w.shape.kind === "journey") return;
  if (main && parts) w.win = { ...w.win, kind: "quest", ref: main.id, n: 0 };
  const last = main?.stages[main.stages.length - 1];
  const fight = parts && last?.objective.type === "defeat" && w.bosses.some((b) => b.id === last.objective.ref) ? [last] : undefined;
  if (main && parts) {
    main.stages = [...writtenSteps(w, parts), ...main.stages];
    fix(`main quest ${main.id}: steps built from the ${w.shape.kind}`);
  }
  const made = applyShape(w as unknown as GameSpec, parts ? fight ?? [] : undefined);
  w.quests.splice(0, w.quests.length, ...made.quests);
  w.dialogues.splice(0, w.dialogues.length, ...made.dialogues);
  w.win = made.win;
  w.regions.forEach((r, i) => {
    const next = made.regions[i]!;
    if (next === r) return;
    delete r.waves;
    Object.assign(r, next);
  });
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
