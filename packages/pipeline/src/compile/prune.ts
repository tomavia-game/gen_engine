/**
 * Last line of defence in compile(): any reference that still dangles (an
 * entity was dropped after others had already resolved to it) is removed or
 * blanked, by the rule for its position, until nothing dangles.
 */
import type { GameSpec } from "@gen/spec";
import { collectRefs, refExists } from "./refs";
import { mendEmptyChests } from "./chests";
import { settleCutGuards } from "./cut-guards";
import { keepFinaleGate } from "./finale";
import { settleFacts } from "./facts";
import { settleReadings } from "./reading";

type Any = Record<string, unknown> & unknown[];

function get(root: unknown, tokens: (string | number)[]): unknown {
  let cur = root as Any;
  for (const t of tokens) cur = (cur as unknown as Record<string | number, Any>)?.[t] as Any;
  return cur;
}

function tokens(path: string): (string | number)[] {
  return path.split(/\.|\[|\]/).filter(Boolean).map((t) => (/^\d+$/.test(t) ? Number(t) : t));
}

/** Remove element `idx` from the array at `arrTokens`. */
function removeAt(spec: unknown, arrTokens: (string | number)[], idx: number) {
  const a = get(spec, arrTokens);
  if (Array.isArray(a)) a.splice(idx, 1);
}

function setAt(spec: unknown, t: (string | number)[], value: unknown) {
  const parent = get(spec, t.slice(0, -1)) as Record<string | number, unknown> | undefined;
  if (parent && typeof parent === "object") parent[t[t.length - 1]!] = value;
}

function deleteAt(spec: unknown, t: (string | number)[]) {
  const parent = get(spec, t.slice(0, -1)) as Record<string | number, unknown> | undefined;
  if (parent && typeof parent === "object") delete parent[t[t.length - 1]!];
}

export function pruneDangling(spec: GameSpec, log: (m: string) => void): void {
  settleFacts(spec, log);
  settleReadings(spec, log);
  // A chest whose item was cut holds nothing: refill or remove it, then prune what named it (#98 review).
  for (let round = 0; round < 3; round++) {
    pruneOnce(spec, log);
    if (!mendEmptyChests(spec, log)) break;
  }
  keepFinaleGate(spec, log);
}

function pruneOnce(spec: GameSpec, log: (m: string) => void): void {
  for (let iter = 0; iter < 8; iter++) {
    settleCutGuards(spec, log);
    const bad = collectRefs(spec).filter((u) => !refExists(spec, u.table, u.ref));
    if (!bad.length) break;
    // Deepest and highest-index paths first, so earlier removals do not shift later paths.
    bad.sort((a, b) => b.path.localeCompare(a.path, undefined, { numeric: true }));
    for (const u of bad) {
      const p = u.path;
      const t = tokens(p);
      let m: RegExpMatchArray | null;
      if ((m = p.match(/^(.*\.(?:do|then|rewards|begin))\[(\d+)\]\.(?:ref|at)$/))) {
        if (p.endsWith(".at")) setAt(spec, t, "");
        else removeAt(spec, tokens(m[1]!), Number(m[2]));
      } else if ((m = p.match(/^(.*\.(?:fail|requires|rep|ranks|inputs))\[(\d+)\]\.(?:ref|faction|enemy|item)$/)) || (m = p.match(/^(.*\.(?:members|vehicles|turf|rivals|regions))\[(\d+)\]$/))) {
        // Open-world lists: a stage's fail conditions, a mission's requirements and reputation, law ranks, recipe inputs, id lists.
        removeAt(spec, tokens(m[1]!), Number(m[2]));
      } else if ((m = p.match(/^recipes\[(\d+)\]\.item$/))) {
        removeAt(spec, ["recipes"], Number(m[1]));
      } else if ((m = p.match(/^rules\[(\d+)\]\.ref$/))) {
        removeAt(spec, ["rules"], Number(m[1]));
      } else if ((m = p.match(/^quests\[(\d+)\]\.stages\[(\d+)\]\.objective\.(?:ref|to)$/))) {
        removeAt(spec, ["quests", Number(m[1]), "stages"], Number(m[2]));
      } else if ((m = p.match(/^regions\[(\d+)\]\.beats\[(\d+)\]\.ref$/))) {
        const beat = spec.regions[Number(m[1])]!.beats[Number(m[2])]!;
        if (beat.beat === "npc" || beat.beat === "landmark") removeAt(spec, ["regions", Number(m[1]), "beats"], Number(m[2]));
        else beat.ref = "";
      } else if ((m = p.match(/^(regions\[\d+\]\.(?:enemies|connections))\[(\d+)\]\.(?:enemy|to)$/)) || (m = p.match(/^(.*\.(?:shop|drops|items))\[(\d+)\]\.item$/)) || (m = p.match(/^(player\.abilities|progression\.draft)\[(\d+)\]$/))) {
        removeAt(spec, tokens(m[1]!), Number(m[2]));
      } else if ((m = p.match(/^(.*\.attacks)\[(\d+)\]\.minion$/))) {
        const atk = get(spec, tokens(m[1]!)) as unknown[];
        if (atk.length > 1) removeAt(spec, tokens(m[1]!), Number(m[2]));
        else setAt(spec, t, "");
      } else if (/\.gate\.ref$/.test(p)) {
        deleteAt(spec, t.slice(0, -1));
      } else if ((m = p.match(/^objects\[(\d+)\]\.text$/))) {
        removeAt(spec, ["objects"], Number(m[1]));
      } else if (/^(npcs|objects)\[\d+\]\.region$/.test(p) || p === "start") {
        setAt(spec, t, spec.regions[0]!.id);
      } else if ((m = p.match(/^items\[(\d+)\]\.ref$/))) {
        const it = spec.items[Number(m[1])]!;
        // Ammo without its weapon loads every weapon that uses it; other kinds lose their meaning.
        if (it.kind !== "ammo") it.kind = "collectible";
        it.ref = "";
      } else if (p === "win.ref") {
        spec.win = { ...spec.win, kind: "survive", ref: "", n: 300 };
      } else {
        // Optional single references: npc.dialogue, npc.at, enemy.minion, enemy.behavior, quest.next, region.boss, player weapons, currency.
        setAt(spec, t, "");
      }
      log(`removed dangling ${u.table} reference "${u.ref}" at ${p}`);
    }
    // Containers emptied by removals.
    spec.rules = spec.rules.filter((r) => r.do.length > 0);
    spec.quests = spec.quests.filter((q) => q.stages.length > 0);
    if (spec.recipes) spec.recipes = spec.recipes.filter((r) => r.inputs.length > 0);
    for (const r of spec.regions) if (r.boss && !r.beats.some((b) => b.beat === "boss")) r.boss = "";
  }
}

/**
 * An `activate` stage pointed at a pylon. A written pylon is a thing to defend: the player cannot hit it, and
 * only a boss's own shield pylons break, so "light the four braziers" written with pylons could never be done
 * (a stored game: the stage softlocked once the finale had to be finished to win; before, the boss's death won
 * the game first). The object becomes a torch, which a press lights and which sets the object's flag. A pylon
 * some stage defends stays a pylon.
 */
export function lightPylons(s: Pick<GameSpec, "quests" | "objects">, fix: (m: string) => void): void {
  const defended = new Set(s.quests.flatMap((q) => q.stages.filter((st) => st.objective.type === "defend").map((st) => st.objective.ref)));
  const names = (ref: string, id: string) => id === ref || id.startsWith(`${ref}_`);
  for (const q of s.quests) for (const st of q.stages) {
    if (st.objective.type !== "activate") continue;
    for (const o of s.objects) {
      if (o.type !== "pylon" || !names(st.objective.ref, o.id) || [...defended].some((d) => names(d, o.id))) continue;
      o.type = "torch";
      // A torch with no flag starts lit and can never be used (sim objects: `lit = !flag`): it gets one, so it
      // starts unlit, a press lights it and the use counts (code review 5, e6).
      if (!o.flag) o.flag = `${o.id}_lit`;
      fix(`object ${o.id}: quest ${q.id} asks to use it, and a pylon cannot be used; it is a torch now`);
    }
  }
}
