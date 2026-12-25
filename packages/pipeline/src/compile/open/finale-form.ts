import { FINALE_FORMS, type OpenPlan } from "@gen/design";
import { placeInSentence, type Action, type GameSpec, type Landmark, type Quest, type QuestStage, type Region } from "@gen/spec";
import type { Ctx } from "../logic";

type Spec = Pick<GameSpec, "npcs" | "regions" | "items" | "enemies" | "bosses" | "objects" | "start"> & { vehicles: NonNullable<GameSpec["vehicles"]>; dialogues?: GameSpec["dialogues"] };
export interface FormWorld {
  spec: Spec;
  home: string;
  law: string;
}

const MOST = 5;
const HOLD_SECONDS = 45;
const HUNTED = 3;
const FINALE_TIMER = 2;

const stage = (text: string, type: QuestStage["objective"]["type"], ref: string, to = "", n = 1, more: Partial<QuestStage> = {}): QuestStage =>
  ({ text: text.slice(0, 80), objective: { type, ref, to, n }, then: [], ...more });
const begin = (a: Partial<Action> & Pick<Action, "do">): Action => ({ ref: "", n: 1, at: "", text: "", ...a });
const districts = (s: Spec): Region[] => s.regions.filter((r) => r.layout === "top_open");
const placesOf = (s: Spec): { region: Region; at: Landmark }[] => districts(s).flatMap((region) => region.landmarks.map((at) => ({ region, at })));

export const finaleOf = (quests: readonly Quest[]): Quest | undefined => {
  const missions = quests.filter((q) => q.mission);
  return missions.find((q) => q.mission!.kind === "finale") ?? [...missions].reverse().find((q) => q.mission!.kind === "story");
};

function farthest(w: FormWorld, not: string): { region: Region; at: Landmark } | undefined {
  const all = placesOf(w.spec).filter((p) => p.at.id !== not && p.at.id !== w.home);
  return [...all].sort((a, b) => b.region.difficulty - a.region.difficulty || a.at.id.localeCompare(b.at.id))[0];
}

const homeName = (w: FormWorld): string => placeInSentence(placesOf(w.spec).find((p) => p.at.id === w.home)?.at.name ?? "home");

function awayStages(w: FormWorld): QuestStage[] {
  const back = stage(`Get back to ${homeName(w)}`, "reach", w.home);
  if (!w.law) return [{ ...back, timer: FINALE_TIMER, fail: [{ kind: "time_out", ref: "", n: 0 }] }];
  return [stage("Lose the pursuit", "escape", "", "", 1, { begin: [begin({ do: "add_wanted", n: HUNTED })] }), back];
}

function holdStage(w: FormWorld, q: Quest, ctx: Ctx): QuestStage | null {
  const used = q.stages.map((s) => w.spec.objects.find((x) => x.id === s.objective.ref)).find((x) => x?.type === "pylon");
  const standing = used ?? w.spec.objects.find((x) => x.type === "pylon" && !x.hidden);
  if (standing) return stage(`Protect ${placeInSentence(standing.name)}`, "defend", standing.id, "", HOLD_SECONDS);
  const p = farthest(w, "");
  if (!p) return null;
  const id = ctx.t.object.add("signal_beacon", "Signal Beacon");
  w.spec.objects.push({ id, type: "pylon", name: "Signal Beacon", region: p.region.id, at: p.at.id, item: "", flag: "", text: "", hidden: false });
  return stage("Protect the Signal Beacon", "defend", id, "", HOLD_SECONDS);
}

function raceStage(w: FormWorld, q: Quest): QuestStage | null {
  const last = q.stages[q.stages.length - 1]?.objective;
  const here = last && placesOf(w.spec).some((p) => p.at.id === last.to) ? last.to : "";
  const p = farthest(w, here);
  if (!p) return null;
  const timed = { timer: FINALE_TIMER, fail: [{ kind: "time_out" as const, ref: "", n: 0 }] };
  return stage(`Reach ${placeInSentence(p.at.name)} in time`, "reach", p.at.id, "", 1, timed);
}

function theftStages(w: FormWorld): QuestStage[] {
  const wheels = w.spec.vehicles.filter((v) => !v.siren && v.kind !== "boat" && v.kind !== "mount").sort((a, b) => b.price - a.price || a.id.localeCompare(b.id))[0];
  if (wheels) return [stage(`Steal the ${wheels.name} and bring it to ${homeName(w)}`, "steal", wheels.id, w.home)];
  const thing = w.spec.items.find((i) => i.kind === "quest" && !w.spec.npcs.some((n) => n.shop.some((s) => s.item === i.id)));
  const p = farthest(w, "");
  if (!thing || !p) return [];
  return [
    stage(`Take the ${thing.name}`, "collect", thing.id, "", 1, { begin: [begin({ do: "spawn_item", ref: thing.id, at: p.at.id })] }),
    stage(`Bring it back to ${homeName(w)}`, "reach", w.home),
  ];
}

function choiceStage(w: FormWorld, quests: readonly Quest[]): QuestStage | null {
  const asked = new Set(quests.flatMap((q) => q.stages).filter((s) => s.objective.type === "choice").map((s) => s.objective.ref));
  for (const d of w.spec.dialogues ?? []) {
    const who = w.spec.npcs.find((n) => n.dialogue === d.id);
    if (!who) continue;
    for (const c of d.nodes.flatMap((n) => n.choices)) for (const a of c.do) if (a.do === "set_flag" && a.ref.startsWith("chose_") && !asked.has(a.ref)) return stage(`Tell ${who.name} your choice`, "choice", a.ref);
  }
  return null;
}

function formStages(form: OpenPlan["finale"], w: FormWorld, quests: readonly Quest[], q: Quest, ctx: Ctx): QuestStage[] {
  const one = (s: QuestStage | null) => (s ? [s] : []);
  switch (form) {
    case "escape": return awayStages(w);
    case "defence": return one(holdStage(w, q, ctx));
    case "race": return one(raceStage(w, q));
    case "theft": return theftStages(w);
    case "choice": return one(choiceStage(w, quests));
    case "fight": return [];
  }
}

const PROOF: Record<OpenPlan["finale"], (q: Quest) => boolean> = {
  escape: (q) => q.stages.some((s) => s.objective.type === "escape" || (!!s.timer && (s.objective.type === "reach" || s.objective.type === "drive"))),
  defence: (q) => q.stages.some((s) => s.objective.type === "defend" || s.objective.type === "survive"),
  race: (q) => q.stages.some((s) => s.objective.type === "race" || (!!s.timer && ["reach", "drive", "deliver"].includes(s.objective.type))),
  theft: (q) => q.stages.some((s) => s.objective.type === "steal" || s.objective.type === "collect"),
  choice: (q) => q.stages.some((s) => s.objective.type === "choice"),
  fight: (q) => q.stages.some((s) => s.objective.type === "defeat" || s.objective.type === "clear"),
};
export const hasForm = (form: OpenPlan["finale"], q: Quest): boolean => PROOF[form](q);

export function settleFinaleForm(plan: OpenPlan | undefined, quests: Quest[], w: FormWorld, ctx: Ctx, fix: (m: string) => void): void {
  const q = plan && finaleOf(quests);
  if (!plan || !q || hasForm(plan.finale, q)) return;
  const made = formStages(plan.finale, w, quests, q, ctx);
  if (!made.length) return fix(`finale ${q.id}: this world has nothing to build ${FINALE_FORMS[plan.finale].label.toLowerCase()} from; it ends as written`);
  const empty = (s: QuestStage) => s.objective.type === "defeat" && !s.objective.ref;
  const kept = q.stages.filter((s) => !empty(s)).slice(0, MOST - made.length);
  q.stages = [...kept, ...made];
  fix(`finale ${q.id}: ends as ${FINALE_FORMS[plan.finale].label.toLowerCase()} (${made.map((s) => s.objective.type).join(", ")}), which this game is built around`);
}
