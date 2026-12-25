import { clockOf, heistOf, holdOf, type Action, type GameSpec, type Quest, type Region } from "@gen/spec";
import type { Fix, IdeaWorld } from "./types";

export const openMain = (w: Pick<IdeaWorld, "open" | "quests">): Quest | undefined => (w.open ? w.quests.find((q) => q.mission?.kind === "finale") : undefined);

const special = (r: Region | undefined): boolean => !!r && r.layout !== "top_open";

const holds = (w: IdeaWorld, r: Region, id: string): boolean =>
  !!id && (r.id === id || r.boss === id || r.landmarks.some((l) => l.id === id) || w.npcs.some((n) => n.id === id && n.region === r.id) || w.objects.some((o) => o.id === id && o.region === r.id));

function wantedBefore(w: IdeaWorld, r: Region): Quest | undefined {
  const last = openMain(w);
  return w.quests.find((q) => q !== last && [q.mission?.giver, q.mission?.at, ...q.stages.flatMap((s) => [s.objective.ref, s.objective.to, ...(s.begin ?? []).map((a) => a.at)])].some((id) => holds(w, r, id ?? "")));
}

function journey(w: IdeaWorld, why: string, fix: Fix): void {
  fix(`shape: ${w.shape!.kind} could not be the last mission (${why}); the game is a journey`);
  w.shape = { kind: "journey" };
}

function lastPlace(w: IdeaWorld, wished: string, of: string, fix: Fix): Region | string {
  const inside = w.regions.filter(special);
  const place = inside.find((r) => r.id === wished) ?? inside.find((r) => !wantedBefore(w, r));
  if (!place) return "no place in this world lies behind a door of its own";
  const early = wantedBefore(w, place);
  if (early) return `${early.id} already goes to ${place.id}`;
  if (place.id !== wished) fix(`${of}: ${wished} is a district anybody can walk into; it happens in ${place.id}`);
  return place;
}

function shutOnlyBy(w: IdeaWorld, place: string): void {
  for (const r of w.regions) for (const c of r.connections) if (c.to === place && r.layout === "top_open") delete c.gate;
}

function boundary(w: IdeaWorld, id: string): string {
  return w.regions.find((r) => r.layout === "top_open" && (r.id === id || r.landmarks.some((l) => l.id === id)))?.id ?? "";
}

export function settleOpenShape(w: IdeaWorld, fix: Fix): void {
  if (!w.open || !w.shape || w.shape.kind === "journey") return;
  if (!openMain(w)) return journey(w, "the story has no finale", fix);
  const heist = heistOf(w), hold = holdOf(w), clock = clockOf(w);
  if (heist) {
    const place = lastPlace(w, heist.place, "heist", fix);
    if (typeof place === "string") return journey(w, place, fix);
    heist.place = place.id;
    if (!boundary(w, heist.out)) {
      fix(`heist: ${heist.out} is not a place in the open; the player gets out to ${w.start}`);
      heist.out = w.start;
    }
    heist.intel = heist.intel.filter((x) => boundary(w, x.region));
    shutOnlyBy(w, place.id);
  }
  if (hold) {
    const place = lastPlace(w, hold.region, "hold", fix);
    if (typeof place === "string") return journey(w, place, fix);
    hold.region = place.id;
    const heart = w.objects.find((o) => o.id === hold.heart);
    if (heart && heart.region !== place.id) Object.assign(heart, { region: place.id, at: place.landmarks[0]?.id ?? "" });
  }
  if (clock?.mode === "loop") {
    clock.mode = "once";
    fix("clock: in an open world the clock runs once over the whole story; the day does not repeat");
  }
}

export function tieMoments(w: IdeaWorld, fix: Fix): void {
  const clock = w.open ? clockOf(w) : undefined;
  if (!clock) return;
  const lists = (q: Quest): Action[][] => [q.rewards, ...q.stages.map((s) => s.then)];
  const tied = new Set(w.quests.flatMap((q) => lists(q).flat()).filter((a) => a.do === "set_flag").map((a) => a.ref));
  const free = [...w.quests.filter((q) => q.mission?.kind === "side"), ...w.quests.filter((q) => q.mission?.kind === "story").slice(1)].filter((q) => q.rewards.length < 6);
  for (const m of clock.moments) {
    if (!m.saved || tied.has(m.saved)) continue;
    const q = free.shift();
    if (!q) {
      m.saved = "";
      continue;
    }
    q.rewards.push({ do: "set_flag", ref: m.saved, n: 0, at: "", text: "" });
    fix(`clock: nothing could prevent "${m.name}"; finishing "${q.title}" in time now does`);
  }
}

export function oneEndingList(spec: GameSpec, fix: Fix): void {
  const story = spec.open?.story;
  if (!story) return;
  const had = story.endings.length;
  if (had > 1 && !spec.endings) {
    spec.endings = story.endings;
    fix(`endings: the ${had} endings of the story are the game's endings`);
  }
  story.endings = [];
  const known = new Set((spec.endings ?? []).map((e) => e.id));
  const keep = (acts: Action[]) => acts.filter((a) => a.do !== "set_ending" || known.has(a.ref));
  for (const q of spec.quests) {
    q.rewards = keep(q.rewards);
    for (const s of q.stages) (s.then = keep(s.then)), s.begin && (s.begin = keep(s.begin));
  }
  for (const d of spec.dialogues) for (const n of d.nodes) {
    n.do = keep(n.do);
    for (const c of n.choices) c.do = keep(c.do);
  }
  for (const r of spec.rules) r.do = keep(r.do);
  spec.rules = spec.rules.filter((r) => r.do.length);
}
