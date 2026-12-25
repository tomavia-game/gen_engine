import type { Cond, GameSpec, Shape } from "@gen/spec";
import type { Fix } from "./types";

export function keepIdeaRefs(spec: GameSpec, fix: Fix = () => {}): string[] {
  const said: string[] = [];
  const say = (m: string) => (said.push(m), fix(m));
  const has = (xs: readonly { id: string }[], id: string) => xs.some((x) => x.id === id);
  const region = (id: string) => has(spec.regions, id);
  const s = spec.signature;
  if (s) {
    const kept = s.twists.filter((t) => region(t.region));
    if (kept.length !== s.twists.length) (say("signature: a twist lost its place"), (s.twists = kept));
    if (s.second && !region(s.second.region)) {
      delete s.second;
      say("signature: the second power lost its place");
    }
    if (s.finale === "duel" && !spec.bosses.length) (say("signature: the duel lost its opponent; the finale became mastery"), (s.finale = "mastery"));
  }
  if (spec.scars) {
    const kept = spec.scars.filter((x) => region(x.region));
    if (kept.length !== spec.scars.length) say("lasting changes: one lost its place");
    if (kept.length) spec.scars = kept;
    else delete spec.scars;
    dropScarActions(spec);
  }
  for (const n of spec.npcs) {
    if (!n.memory) continue;
    n.memory.tells = n.memory.tells.filter((id) => has(spec.npcs, id));
    if (n.memory.gift && !has(spec.items, n.memory.gift)) n.memory.gift = "";
  }
  const shape = spec.shape;
  if (shape && shape.kind !== "journey") {
    const kept = keepShape(shape, spec);
    if (!kept) say(`shape: the ${shape.kind} lost a place or a person it needs; the game is a journey`);
    spec.shape = kept ?? { kind: "journey" };
  }
  if (spec.endings) {
    const kept = spec.endings.filter((e, i, all) => i === all.length - 1 || e.if.every((c) => decides(c, spec)));
    if (kept.length !== spec.endings.length) say("endings: one lost what decides it");
    if (kept.length >= 2) spec.endings = kept;
    else delete spec.endings;
  }
  return said;
}

function decides(c: Cond, spec: GameSpec): boolean {
  if (c.test === "scarred") return !!spec.scars?.some((s) => s.id === c.ref);
  if (c.test === "regard") return !!spec.npcs.find((n) => n.id === c.ref)?.memory;
  if (c.test === "tally") {
    if (c.ref === "powers") return !!spec.signature;
    if (c.ref === "clues" || c.ref === "right") return spec.shape?.kind === "case";
    if (c.ref === "built") return spec.shape?.kind === "hold";
    if (c.ref === "saved" || c.ref === "lost") return spec.shape?.kind === "clock";
    if (c.ref === "alarms") return spec.shape?.kind === "heist";
  }
  return true;
}

function dropScarActions(spec: GameSpec): void {
  const ok = (a: { do: string; ref: string }) => a.do !== "scar" || !!spec.scars?.some((s) => s.id === a.ref);
  for (const r of spec.rules) r.do = r.do.filter(ok);
  spec.rules = spec.rules.filter((r) => r.do.length);
  for (const q of spec.quests) {
    q.rewards = q.rewards.filter(ok);
    for (const s of q.stages) s.then = s.then.filter(ok);
  }
}

function keepShape(shape: Exclude<Shape, { kind: "journey" }>, spec: GameSpec): Shape | null {
  const region = (id: string) => spec.regions.some((r) => r.id === id);
  const npc = (id: string) => spec.npcs.some((n) => n.id === id);
  const item = (id: string) => spec.items.some((n) => n.id === id);
  const spot = (id: string) => spec.regions.some((r) => r.landmarks.some((l) => l.id === id)) || spec.objects.some((o) => o.id === id);
  if (shape.kind === "heist") {
    if (!region(shape.place) || !region(shape.out) || !item(shape.target)) return null;
    const intel = shape.intel.filter((x) => region(x.region)).map((x) => ({ ...x, at: spot(x.at) ? x.at : "", from: npc(x.from) ? x.from : "" }));
    const approaches = shape.approaches.map((a) => ({ ...a, item: item(a.item) ? a.item : "", via: spot(a.via) || region(a.via) ? a.via : "" }));
    return { ...shape, intel, approaches };
  }
  if (shape.kind === "case") {
    const suspects = shape.suspects.filter(npc);
    const clues = shape.clues.filter((c) => region(c.region) && (c.from === "person" ? npc(c.ref) : c.from === "place" ? spot(c.ref) : spot(c.ref) || item(c.ref)));
    const live = clues.map((c) => ({ ...c, after: clues.some((x) => x.id === c.after) ? c.after : "", points: suspects.includes(c.points) ? c.points : "", clears: c.clears.filter((x) => suspects.includes(x)) }));
    const against = live.filter((c) => c.points === shape.culprit).length;
    if (suspects.length < 3 || !suspects.includes(shape.culprit) || !npc(shape.hearer) || live.length < 3 || !against) return null;
    return { ...shape, suspects, clues: live, need: Math.min(shape.need, against) };
  }
  if (shape.kind === "hold") return region(shape.region) && item(shape.material) && spot(shape.heart) ? shape : null;
  return shape;
}
