import { TALLIES, shapeFlags, type GameSpec } from "@gen/spec";
import { flagUses } from "@gen/verify";
import type { Fix } from "./types";

type Act = GameSpec["rules"][number]["do"][number];

const ENDS = new Set<string>(["win", "set_ending"]);
const SHOWN_ONLY = new Set<string>(["toast", "banner", "shake", "sound", "set_lighting", "set_weather", "set_music"]);
const counted = (a: Act) => (a.do === "add_var" || a.do === "set_var") && Object.hasOwn(TALLIES, a.ref);

export function leaveEndingToEngine(spec: GameSpec, fix: Fix): void {
  const shaped = !!spec.shape && spec.shape.kind !== "journey";
  if (!shaped && (spec.endings?.length ?? 0) < 2) return;
  const picks = (a: Act) => !!spec.open && a.do === "set_ending";
  const keep = (acts: Act[]) => acts.filter((a) => (picks(a) || !ENDS.has(a.do)) && !counted(a));
  spec.rules = spec.rules.filter((r) => {
    const left = keep(r.do);
    if (left.length === r.do.length) return true;
    r.do = left;
    const ends = left.every((a) => SHOWN_ONLY.has(a.do));
    fix(`rule ${r.id}: ${ends ? "left out" : "no longer ends the game"}; the engine decides the ending from how the game was played`);
    return !ends;
  });
  for (const d of spec.dialogues) for (const n of d.nodes) {
    n.do = keep(n.do);
    for (const c of n.choices) c.do = keep(c.do);
  }
  for (const q of spec.quests) for (const s of q.stages) s.then = keep(s.then);
}

export function dropSilentRules(spec: GameSpec, fix: Fix): void {
  const set = new Set([...flagUses(spec).sets.map((s) => s.flag), ...shapeFlags(spec)]);
  const silent = new Set(spec.rules.filter((r) => r.on === "flag_set" && !!r.ref && !set.has(r.ref)).map((r) => r.id));
  if (!silent.size) return;
  spec.rules = spec.rules.filter((r) => !silent.has(r.id));
  fix(`rules ${[...silent].join(", ")}: left out, nothing in the game sets what they wait for`);
}
