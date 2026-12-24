/**
 * Locks on the regional ladder (#67). Opening a lock is a repair; leaving its key, plate or
 * bookcase behind is not: a key to nothing and a plate that opens a door that already opens by
 * hand are promises the game no longer keeps.
 *
 * - `openRegionsFix(ids)`: the narrow rung before the full `open`: only the gates into, out of
 *   and inside the regions the failure names open, and only those regions lose their key-door
 *   and puzzle beats. Locks elsewhere stay.
 * - `deadLocks(spec)`: what a removed lock leaves behind, removed with it: a key no gate, quest,
 *   rule or conversation asks for loses its chests, treasure beats, shop rows, gifts and drops
 *   and the item itself; a pressure plate whose rules only open doors that have no gate goes
 *   with those rules and with the push blocks of its region when no plate is left there. The
 *   text that names them is refreshed after the ladder (text/stale.ts `refreshText`).
 *
 * Pure spec -> spec, like the fixes in fixes.ts. Open worlds are never touched.
 */
import { parseSpec, type GameSpec } from "@gen/spec";
import { pruneDangling } from "../compile/prune";
import { isFinaleGate } from "../compile/finale";
import type { Fix } from "./fixes";
import { stageNames } from "./needed";

type Spec = GameSpec;
const clone = (s: Spec): Spec => JSON.parse(JSON.stringify(s));
const asked = (s: Spec, o: Spec["objects"][number]): boolean => s.quests.some((q) => q.stages.some((st) => stageNames(st.objective, o)));

/** The narrow `open`: gates and lock beats of the named regions only. */
export function openRegionsFix(ids: string[]): Fix {
  return {
    name: `open_here:${ids.join(",")}`,
    apply(spec) {
      if (!ids.length) return { spec, changes: [] };
      const s = clone(spec);
      const here = new Set(ids);
      let gates = 0;
      for (const r of s.regions) for (const c of r.connections) {
        if (c.gate && c.gate.kind !== "boss" && (here.has(r.id) || here.has(c.to))) (delete c.gate, gates++);
      }
      for (const o of s.objects) if (o.gate && o.gate.kind !== "boss" && here.has(o.region) && !isFinaleGate(o)) (delete o.gate, gates++);
      let beats = 0;
      for (const r of s.regions) {
        if (!here.has(r.id)) continue;
        const n = r.beats.length;
        r.beats = r.beats.filter((b) => b.beat !== "key_door" && b.beat !== "puzzle");
        if (!r.beats.length) r.beats = [{ beat: "intro", ref: "" }];
        beats += n - r.beats.length;
      }
      if (!gates && !beats) return { spec, changes: [] };
      const out = deadLocks(s, spec);
      const changes = [...(gates ? [`${gates} gates opened in ${ids.join(", ")}`] : []), ...(beats ? [`${beats} lock and puzzle beats cut in ${ids.join(", ")}`] : []), ...out.changes];
      pruneDangling(out.spec, () => {});
      return { spec: parseSpec(out.spec), changes };
    },
  };
}

/** Removes every placement and gift of an item (in place). */
function unplace(s: Spec, id: string): void {
  for (const r of s.regions) r.beats = r.beats.filter((b) => !(b.beat === "treasure" && b.ref === id));
  s.objects = s.objects.filter((o) => !(o.type === "chest" && o.item === id && !asked(s, o)));
  for (const o of s.objects) if (o.item === id) o.item = "";
  for (const n of s.npcs) n.shop = n.shop.filter((x) => x.item !== id);
  s.player.items = s.player.items.filter((x) => x.item !== id);
  for (const e of [...s.enemies, ...s.bosses]) e.drops = e.drops.filter((d) => d.item !== id);
  const gift = (a: { do: string; ref: string }) => !((a.do === "give_item" || a.do === "spawn_item") && a.ref === id);
  for (const r of s.rules) r.do = r.do.filter(gift);
  for (const q of s.quests) (q.rewards = q.rewards.filter(gift)), q.stages.forEach((st) => (st.then = st.then.filter(gift)));
  for (const d of s.dialogues) for (const n of d.nodes) (n.do = n.do.filter(gift)), n.choices.forEach((c) => (c.do = c.do.filter(gift)));
}

const QUIET = new Set(["toast", "banner", "shake", "sound", "set_music", "open"]);

/** Whether a key is used: anything but its placements names it, or a generic key-door beat (no door named) may take it. */
function keyUsed(s: Spec, id: string): boolean {
  if (s.regions.some((r) => r.beats.some((b) => b.beat === "key_door" && !b.ref))) return true;
  const t = clone(s);
  unplace(t, id);
  t.items = t.items.filter((i) => i.id !== id);
  return JSON.stringify(t).includes(`"${id}"`);
}

/**
 * What a removed lock leaves behind, removed with it (see the file comment). With `before` (the
 * spec a step started from), only what the step itself left behind: a key already unused before
 * it is not this step's doing.
 */
export function deadLocks(spec: Spec, before?: Spec): { spec: Spec; changes: string[] } {
  if (spec.open) return { spec, changes: [] };
  let s = clone(spec);
  const changes: string[] = [];
  for (const key of spec.items.filter((i) => i.kind === "key")) {
    // Anything left that names the key (a gate, a quest step, a rule or a line's condition) still uses it.
    if (keyUsed(s, key.id) || (before && !keyUsed(before, key.id))) continue;
    const t = clone(s);
    unplace(t, key.id);
    t.items = t.items.filter((i) => i.id !== key.id);
    s = t;
    changes.push(`key ${key.id}: no lock asks for it any more; removed with its chests and gifts`);
  }
  const gateless = (id: string) => s.objects.some((o) => o.id === id && !o.gate);
  for (const plate of spec.objects.filter((o) => o.type === "pressure_plate" && o.flag)) {
    // With `before`: only a plate whose door had a lock before this step (a door it opened, or a gate on its flag).
    const hadLock = (b: Spec) => b.objects.some((o) => o.gate && (o.gate.ref === plate.flag || b.rules.some((r) => r.on === "flag_set" && r.ref === plate.flag && r.do.some((x) => x.do === "open" && x.ref === o.id))))
      || b.regions.some((r) => r.connections.some((c) => c.gate?.ref === plate.flag));
    if (before && !hadLock(before)) continue;
    if (asked(s, plate)) continue;
    const rules = s.rules.filter((r) => r.on === "flag_set" && r.ref === plate.flag);
    if (!rules.every((r) => r.do.every((a) => QUIET.has(a.do) && (a.do !== "open" || gateless(a.ref))))) continue;
    const t = clone(s);
    t.objects = t.objects.filter((o) => o.id !== plate.id);
    t.rules = t.rules.filter((r) => !rules.some((x) => x.id === r.id));
    if (JSON.stringify(t).includes(`"${plate.flag}"`)) continue;
    s = t;
    changes.push(`plate ${plate.id}: the door it opened has no lock any more; removed with its rule`);
    if (!s.objects.some((o) => o.type === "pressure_plate" && o.region === plate.region)) {
      const blocks = s.objects.filter((o) => o.type === "push_block" && o.region === plate.region && !asked(s, o));
      if (blocks.length) (s.objects = s.objects.filter((o) => !blocks.includes(o)), changes.push(`${blocks.map((b) => b.id).join(", ")}: nothing to push onto any more; removed`));
    }
  }
  if (!changes.length) return { spec, changes };
  pruneDangling(s, () => {});
  return { spec: parseSpec(s), changes };
}

/**
 * Leaking key doors (stream A's clock tower, rep 3). A door the generated world lets the player get round is the
 * generator's fault, and when it is the only lock on the way, failing the whole job for it is worse than opening
 * it. The one place that decides: a door named by `inject.gate_leaks` may be opened, even when locks are core, only
 * when door checks ran on two or more world seeds and the door leaked on two or more of them and on at least two thirds of them (not strictly every one: a run that softlocks early never reaches the door). A lock the bot is merely stuck
 * at (no leak) is never opened here: the core's lock rule still refuses that.
 */
export function leakingDoorsToOpen(leaks: ReadonlyMap<string, ReadonlySet<number>>, played: ReadonlySet<number>): string[] {
  if (played.size < 2) return [];
  // "Every seed tried" as far as the report can tell: a full run whose door checks ran out of time (or never got
  // to the door) reports no leak but proves nothing, and a run says which. So: leaked on at least two seeds and on
  // at least two thirds of the seeds whose door checks ran (rep 3: three of four; the fourth softlocked early).
  return [...leaks].filter(([, seeds]) => seeds.size >= 2 && seeds.size * 3 >= played.size * 2).map(([door]) => door).sort();
}

/** The door a gate-leak issue names ("... door <id> in <area> let the player ..."), if any. */
export function leakingDoorOf(message: string): string | undefined {
  return /\bdoor (\S+) in \S+ let the player/.exec(message)?.[1];
}

/** Opens exactly these doors and the connection gates that repeat their lock on the same way; then `deadLocks`. */
export function openLeakingDoorsFix(doors: string[]): Fix {
  return {
    name: `open_leak:${doors.join(",")}`,
    apply(spec) {
      if (!doors.length || spec.open) return { spec, changes: [] };
      const s = clone(spec);
      const changes: string[] = [];
      for (const o of s.objects) {
        if (!doors.includes(o.id) || !o.gate) continue;
        const g = o.gate;
        delete o.gate;
        changes.push(`door ${o.id}: the world let the player round it on most seeds tried (at least two, and two thirds of those whose door checks ran); its ${g.kind} gate (${g.ref}) opened`);
        // The same lock on the way out of its region goes too, so no key is left for nothing.
        for (const c of s.regions.find((r) => r.id === o.region)?.connections ?? []) {
          if (c.gate && c.gate.ref === g.ref && ["key", "items"].includes(c.gate.kind)) (delete c.gate, changes.push(`the way from ${o.region} to ${c.to}: the same ${g.ref} lock opened`));
        }
      }
      if (!changes.length) return { spec, changes };
      const out = deadLocks(s, spec);
      pruneDangling(out.spec, () => {});
      return { spec: parseSpec(out.spec), changes: [...changes, ...out.changes] };
    },
  };
}
