import { SHAPE_FLAG, caseOf, clockOf, heistOf, holdOf, type CaseShape, type ClockShape, type GameSpec, type HeistShape, type HoldShape } from "@gen/spec";
import { itemRegions } from "@gen/verify/shape/times";
import type { Fix, IdeaWorld } from "./types";

const TOUGH = 3;
const KINDS = 3;

export function settleShape(w: IdeaWorld, flags: ReadonlySet<string>, final: boolean, fix: Fix): void {
  const heist = heistOf(w), clock = clockOf(w), mystery = caseOf(w), hold = holdOf(w);
  if (heist) settleHeist(heist, w, final, fix);
  if (clock && final) settleClock(clock, w, flags, fix);
  if (mystery) settleCase(mystery, w, fix);
  if (hold) settleHold(hold, w, fix);
}

const beforeEnd = (r: GameSpec["regions"][number]) => {
  const at = r.beats.findIndex((b) => b.beat === "exit" || b.beat === "boss");
  return at < 0 ? r.beats.length : at;
};

const leaveIn = (r: GameSpec["regions"][number], item: string) => r.beats.splice(beforeEnd(r), 0, { beat: "treasure", ref: item });

function settleHeist(h: HeistShape, w: IdeaWorld, final: boolean, fix: Fix): void {
  const known = h.intel.filter((x) => x.region !== h.place);
  if (known.length < h.intel.length) {
    fix(`heist: ${h.intel.filter((x) => x.region === h.place).map((x) => x.id).join(", ")} could only be learned inside ${h.place}, too late to matter; left out`);
    h.intel = known;
  }
  for (const x of h.intel) {
    const o = w.objects.find((y) => y.id === x.from);
    if (!o || o.type in LOOKED_AT) continue;
    x.at = spotNear(w, o.id);
    x.from = "";
    fix(`heist: ${x.id} could not be read off ${o.id}, a ${o.type}; the player learns it at ${x.at || x.region}`);
  }
  if (h.approaches.every((a) => a.item)) {
    const free = h.approaches[h.approaches.length - 1]!;
    fix(`heist: every way in needed something; ${free.id} no longer needs ${free.item}`);
    free.item = "";
  }
  const place = w.regions.find((r) => r.id === h.place)!;
  const from = () => itemRegions(w as unknown as GameSpec, h.target);
  if (from().some((r) => r !== h.place)) {
    onlyIn(h, w);
    fix(`heist: ${h.target} could be had without going into ${h.place}; it is only there now`);
  }
  if (!from().includes(h.place)) {
    leaveIn(place, h.target);
    fix(`heist: ${h.target} was nowhere; placed in ${h.place}`);
  }
  if (!final) return;
  if (onlyOnce(place, h, w)) fix(`heist: ${h.target} lay in ${h.place} more than once; one is left`);
  for (const a of h.approaches) {
    if (!a.item || itemRegions(w as unknown as GameSpec, a.item).some((r) => r !== h.place)) continue;
    const start = w.regions.find((r) => r.id === w.start)!;
    leaveIn(start, a.item);
    fix(`heist: nothing outside ${h.place} gave ${a.item}, which ${a.id} needs; it can be found in ${start.id}`);
  }
}

function onlyIn(h: HeistShape, w: IdeaWorld): void {
  const item = h.target;
  w.player.items = w.player.items.filter((x) => x.item !== item);
  for (const r of w.regions) if (r.id !== h.place) r.beats = r.beats.filter((b) => b.ref !== item);
  for (const o of w.objects) if (o.item === item && o.region !== h.place) o.item = "";
  for (const n of w.npcs) n.shop = n.shop.filter((x) => x.item !== item);
  for (const e of w.enemies) e.drops = e.drops.filter((x) => x.item !== item);
}

function onlyOnce(place: GameSpec["regions"][number], h: HeistShape, w: IdeaWorld): boolean {
  let seen = 0;
  for (const o of w.objects) if (o.item === h.target && ++seen > 1) o.item = "";
  const beats = place.beats.length;
  place.beats = place.beats.filter((b) => b.ref !== h.target || ++seen === 1);
  return seen > 1 || place.beats.length < beats;
}

function settleClock(c: ClockShape, w: IdeaWorld, flags: ReadonlySet<string>, fix: Fix): void {
  c.keep = c.keep.filter((f) => flags.has(f));
  if (c.mode !== "loop" || c.keep.length) return;
  const saves = new Set(c.moments.map((m) => m.saved));
  const told = w.dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((x) => x.do)])).filter((a) => a.do === "set_flag" && a.ref && !saves.has(a.ref)).map((a) => a.ref);
  c.keep = [...new Set(told)].slice(0, 8);
  if (c.keep.length) return fix(`clock: the next day keeps what people told the player: ${c.keep.join(", ")}`);
  c.mode = "once";
  for (const s of w.quests.flatMap((q) => q.stages)) if (s.objective.ref === SHAPE_FLAG.clockBroken) s.objective.ref = SHAPE_FLAG.clockOver;
  fix("clock: nothing the player learns could be kept from one day to the next; there is one day");
}

const LOOKED_AT: Record<string, number> = { sign: Infinity, chest: 1, altar: 1, campfire: 1 };

function spotNear(w: IdeaWorld, object: string): string {
  const o = w.objects.find((x) => x.id === object);
  return o?.at || w.regions.find((r) => r.id === o?.region)?.landmarks[0]?.id || "";
}

function settleClues(c: CaseShape, w: IdeaWorld, fix: Fix): void {
  const taken = new Map<string, number>();
  for (const x of c.clues) {
    if (x.from !== "thing") continue;
    const type = w.objects.find((o) => o.id === x.ref)?.type ?? "";
    const n = (taken.get(x.ref) ?? 0) + 1;
    taken.set(x.ref, n);
    const spot = n > (LOOKED_AT[type] ?? 0) ? spotNear(w, x.ref) : "";
    if (!spot) continue;
    fix(`case: ${x.id} could not be read off ${x.ref}, a ${type}; the player finds it at ${spot}`);
    x.from = "place";
    x.ref = spot;
  }
}

function settleCase(c: CaseShape, w: IdeaWorld, fix: Fix): void {
  settleClues(c, w, fix);
  const on = (id: string) => c.clues.filter((x) => x.points === id).length;
  for (const x of c.clues) x.clears = x.clears.filter((id) => id !== c.culprit);
  const proof = [...c.clues].reverse().find((x) => x.points === c.culprit && x.clears.length < 3);
  for (const id of c.suspects) {
    if (id === c.culprit || !proof || proof.clears.length >= 3 || on(id) < on(c.culprit) || c.clues.some((x) => x.clears.includes(id))) continue;
    proof.clears.push(id);
    fix(`case: as much pointed at ${id} as at ${c.culprit}; ${proof.id} now clears ${id}`);
  }
}

function settleHold(h: HoldShape, w: IdeaWorld, fix: Fix): void {
  const region = w.regions.find((r) => r.id === h.region)!;
  const tough = (id: string) => (w.enemies.find((e) => e.id === id)?.toughness ?? 0) > TOUGH;
  const here = new Set(region.enemies.map((e) => e.enemy));
  const byTough = [...w.enemies].sort((a, b) => b.toughness - a.toughness);
  const add = (id: string | undefined) => {
    if (!id || here.has(id)) return;
    here.add(id);
    region.enemies.push({ enemy: id, weight: 1 });
    fix(`hold: ${id} also attacks ${h.region}`);
  };
  if (![...here].some(tough) && here.size < KINDS) add(byTough.find((e) => !here.has(e.id))?.id);
  for (const e of w.enemies) if (here.size < Math.min(KINDS, w.enemies.length)) add(e.id);
}
