/**
 * A `tame` stage written with no animal, and a mount the player holds before the mission that
 * gives it (issue #82, Woolwind: "Feed it to Barley to tame your first sky-goat" tamed a Cloud
 * Sheep, and its reward was the mount Bramble the player had from the start).
 *
 * - An empty tame ref names the animal the mission means: the steed whose mount the mission
 *   gives, else the tamable animal its words name ("goat" in "sky-goat"). Run before the flesh
 *   settle, which then checks that animal's food can be had.
 * - A start vehicle that a story mission gives (as a reward or by taming its steed) is not held
 *   from the start, unless a mission before that one needs a vehicle.
 */
import type { GameSpec, Quest } from "@gen/spec";

type Fix = (m: string) => void;
const TAMABLE = new Set(["herd", "pet", "steed"]);
const VEHICLE_OBJECTIVES = new Set(["drive", "race", "chase", "steal", "escort", "tail"]);

const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
const gives = (q: Quest) => [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])].filter((a) => a.do === "give_vehicle").map((a) => a.ref);

export function resolveTameRefs(spec: GameSpec, fix: Fix): void {
  const tamable = (spec.creatures ?? []).filter((c) => TAMABLE.has(c.kind) && c.food);
  if (!tamable.length) return;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    const text = words(`${q.title} ${q.desc} ${q.stages.map((s) => s.text).join(" ")}`);
    const given = gives(q);
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "tame" || o.ref) return;
      const steed = tamable.find((c) => c.kind === "steed" && c.vehicle && given.includes(c.vehicle));
      const named = tamable.find((c) => words(c.name).some((w) => text.includes(w) || text.some((t) => t.endsWith(w) && t.length - w.length <= 1)));
      const pick = steed ?? named;
      if (!pick) return;
      o.ref = pick.id;
      fix(`mission ${q.id} stage ${si + 1}: the tame stage named no animal; it tames ${pick.id}, ${steed ? `whose mount ${pick.vehicle} the mission gives` : "which its words name"}`);
      if (!st.text.toLowerCase().includes(pick.name.toLowerCase())) st.text = `Tame the ${pick.name}`;
    });
  }
  settleStartMount(spec, fix);
}

/** Missions done before `q` is offered (what it requires, transitively). */
function before(spec: GameSpec, q: Quest): Quest[] {
  const byId = new Map(spec.quests.map((x) => [x.id, x]));
  const out = new Map<string, Quest>();
  const todo = (q.mission?.requires ?? []).filter((r) => r.kind === "quest").map((r) => r.ref);
  while (todo.length) {
    const id = todo.pop()!;
    const r = byId.get(id);
    if (!r || out.has(id)) continue;
    out.set(id, r);
    todo.push(...(r.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref));
  }
  return [...out.values()];
}

function settleStartMount(spec: GameSpec, fix: Fix): void {
  const v = spec.open?.startVehicle;
  if (!v) return;
  const steedOf = new Map((spec.creatures ?? []).filter((c) => c.kind === "steed" && c.vehicle).map((c) => [c.id, c.vehicle!]));
  const giver = spec.quests.find((q) => (q.mission?.kind === "story" || q.mission?.kind === "finale")
    && (gives(q).includes(v) || q.stages.some((st) => st.objective.type === "tame" && steedOf.get(st.objective.ref) === v)));
  if (!giver) return;
  const needs = before(spec, giver).find((q) => q.stages.some((st) => VEHICLE_OBJECTIVES.has(st.objective.type)));
  if (needs) return;
  spec.open!.startVehicle = "";
  fix(`open: the player started with ${v}, which mission ${giver.id} gives; the start vehicle is removed`);
}
