/**
 * Structural validation of gameplay elements: everything that can be decided
 * without running the sim. The sim proof (`proveBehavior` in @gen/verify) runs
 * after this and decides the rest (it runs, it changes state, the player sees
 * it, it is fair and a bot can kill it).
 *
 * Pure and deterministic; returns readable problems, empty when the element is sound.
 */
import { Behavior, ENEMY_ARCHETYPES, VIEWS, available } from "@gen/spec";
import { findProtectedNames } from "../names";
import { ATTACK_STEPS, BANNED_STEPS, BANNED_WHENS, ELEMENT_LIMITS as L, ELEMENT_NEEDS, MINION_REF, type BehaviorElement } from "./element";

type State = Behavior["states"][number];
type Step = State["enter"][number];

const ID = /^[a-z][a-z0-9_]{2,47}$/;
const TAG = /^[a-z][a-z0-9_]{1,31}$/;
const ARCHETYPES = new Set<string>(available(ENEMY_ARCHETYPES));
/** Conditions that fire on their own, so a state that hides or shields itself can always be left. */
const SELF_EXITS = new Set(["timer", "player_near", "player_far", "always", "minions_dead"]);

const within = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;

/** Plain-text problems of one line a player or designer reads. */
export function elementTextIssues(text: string, max: number): string[] {
  const out: string[] = [];
  if (!text.trim()) out.push("is empty");
  if (text.length > max) out.push(`is longer than ${max} characters`);
  if (/[\n\r\t]/.test(text)) out.push("has a line break");
  if (/[_{}<>$#*`|\\]/.test(text)) out.push("has an id, placeholder or markup character");
  if (/\b(tier|state|transition|archetype|behaviou?r|telegraph|n=|ref)\b/i.test(text) && max <= L.sayChars) out.push("uses engine words");
  const names = findProtectedNames(text);
  if (names.length) out.push(`names ${names.join(", ")}`);
  return out;
}

/** The step bounds for its `n`, or null when `n` must be 0. */
function stepRange(s: Step): readonly [number, number] | null {
  switch (s.do) {
    case "move_toward_player":
    case "move_away_from_player":
    case "move_home":
      return L.moveSpeed;
    case "shoot_at_player":
      return L.shotCount;
    case "shoot_ring":
      return L.ringCount;
    case "explode":
      return L.explodeRadius;
    case "spawn_minion":
      return L.spawnCount;
    case "heal_self":
      return L.healPct;
    case "light_on":
      return L.lightRadius;
    case "play_tell":
      return L.tellSeconds;
    default:
      return null;
  }
}

function whenRange(when: string): readonly [number, number] | null {
  switch (when) {
    case "player_near":
      return L.nearTiles;
    case "player_far":
      return L.farTiles;
    case "timer":
      return L.timerSeconds;
    case "hp_below":
      return L.hpBelowPct;
    default:
      return null;
  }
}

/** Every problem with one element. */
export function validateBehaviorElement(el: BehaviorElement): string[] {
  const out: string[] = [];
  const p = (msg: string) => out.push(`${el.id || "?"}: ${msg}`);

  if (!ID.test(el.id)) p("id must be snake_case, 3 to 48 characters");
  if (el.kind !== "behavior") p(`kind must be "behavior"`);
  if (!within(el.title.length, L.titleChars)) p(`title must be ${L.titleChars[0]} to ${L.titleChars[1]} characters`);
  for (const i of elementTextIssues(el.title, L.titleChars[1])) p(`title ${i}`);
  if (!within(el.summary.length, L.summaryChars)) p(`summary must be ${L.summaryChars[0]} to ${L.summaryChars[1]} characters`);
  for (const i of elementTextIssues(el.summary, L.summaryChars[1])) if (i !== "uses engine words") p(`summary ${i}`);
  if (!el.archetypes.length) p("names no archetype");
  for (const a of el.archetypes) if (!ARCHETYPES.has(a)) p(`unknown archetype "${a}"`);
  if (new Set(el.archetypes).size !== el.archetypes.length) p("repeats an archetype");
  if (!el.views.length) p("names no view");
  for (const v of el.views) if (!VIEWS.includes(v)) p(`unknown view "${v}"`);
  if (!within(el.tags.length, L.tags)) p(`needs ${L.tags[0]} to ${L.tags[1]} tags`);
  for (const t of el.tags) if (!TAG.test(t)) p(`tag "${t}" must be a lowercase word`);
  for (const n of el.needs) if (!ELEMENT_NEEDS.includes(n)) p(`unknown need "${n}"`);

  const parsed = Behavior.safeParse(el.behavior);
  if (!parsed.success) {
    p(`behaviour does not parse: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    return out;
  }
  const b = parsed.data;
  if (b.id !== el.id) p(`behaviour id "${b.id}" must equal the element id`);
  out.push(...behaviorIssues(b, el).map((m) => `${el.id}: ${m}`));
  return out;
}

/** Problems with the state machine itself (also used by the generator before an element exists). */
export function behaviorIssues(b: Behavior, el: Pick<BehaviorElement, "needs" | "tags">): string[] {
  const out: string[] = [];
  const states = b.states;
  if (!within(states.length, L.states)) out.push(`needs ${L.states[0]} to ${L.states[1]} states`);
  const ids = states.map((s) => s.id);
  if (new Set(ids).size !== ids.length) out.push("repeats a state id");
  for (const id of ids) if (!ID.test(id)) out.push(`state id "${id}" must be snake_case`);
  const byId = new Map(states.map((s) => [s.id, s]));

  let says = 0;
  let spawns = 0;
  let usesLight = false;
  let shields = 0;
  let unshields = 0;
  let hides = 0;
  let shows = 0;
  for (const s of states) {
    const where = `state "${s.id}"`;
    if (s.enter.length > L.stepsPerList || s.tick.length > L.stepsPerList) out.push(`${where} has more than ${L.stepsPerList} steps in a list`);
    if (s.transitions.length > L.transitionsPerState) out.push(`${where} has more than ${L.transitionsPerState} transitions`);
    if (!within(s.every, L.every)) out.push(`${where}: every must be ${L.every[0]} to ${L.every[1]} seconds`);
    if (s.tick.some((x) => ATTACK_STEPS.has(x.do)) && s.every < L.attackEvery) out.push(`${where} attacks on a tick faster than every ${L.attackEvery} seconds`);
    for (const [list, steps] of [["enter", s.enter], ["tick", s.tick]] as const) {
      for (const st of steps) {
        const at = `${where} ${list} ${st.do}`;
        if (BANNED_STEPS.has(st.do)) out.push(`${at}: elements may not use ${st.do}`);
        const r = stepRange(st);
        if (r ? !within(st.n, r) : st.n !== 0) out.push(r ? `${at}: n must be ${r[0]} to ${r[1]}` : `${at}: n must be 0`);
        if (st.do === "spawn_minion") {
          spawns++;
          if (st.ref !== MINION_REF) out.push(`${at}: ref must be "${MINION_REF}"`);
        } else if (st.ref) out.push(`${at}: ref must be empty`);
        if (st.do === "say") {
          says++;
          if (list === "tick") out.push(`${at}: say only on enter, or the message repeats`);
          for (const i of elementTextIssues(st.text, L.sayChars)) out.push(`${at}: text ${i}`);
        } else if (st.text) out.push(`${at}: text must be empty`);
        if (st.do === "become_invulnerable") shields++;
        if (st.do === "become_vulnerable") unshields++;
        if (st.do === "hide") hides++;
        if (st.do === "show") shows++;
      }
    }
    for (const t of s.transitions) {
      const at = `${where} -> ${t.to} on ${t.when}`;
      if (!byId.has(t.to)) out.push(`${at}: no state "${t.to}"`);
      if (BANNED_WHENS.has(t.when)) out.push(`${at}: elements may not use ${t.when}`);
      if (t.when === "in_light" || t.when === "in_dark") usesLight = true;
      const r = whenRange(t.when);
      if (r ? !within(t.n, r) : t.n !== 0) out.push(r ? `${at}: n must be ${r[0]} to ${r[1]}` : `${at}: n must be 0`);
      if (t.ref) out.push(`${at}: ref must be empty`);
    }
  }
  if (says > L.says) out.push(`says more than ${L.says} lines`);
  if (spawns && !el.needs.includes("minion")) out.push(`spawns a minion but does not declare the need`);
  if (!spawns && el.needs.includes("minion")) out.push("declares a minion but never spawns one");
  if (usesLight && !el.tags.includes("dark")) out.push(`reads light and dark, so it must be tagged "dark"`);
  if (shields && !unshields) out.push("becomes invulnerable but never vulnerable again");
  if (hides && !shows) out.push("hides but never shows itself again");
  if (!states.some((s) => s.transitions.length)) out.push("has no transitions");
  if (out.some((m) => m.includes(": no state "))) return out;

  // Every state reachable from the first.
  const seen = new Set<string>([states[0]!.id]);
  const queue = [states[0]!.id];
  while (queue.length) {
    for (const t of byId.get(queue.shift()!)!.transitions) if (!seen.has(t.to)) (seen.add(t.to), queue.push(t.to));
  }
  for (const id of ids) if (!seen.has(id)) out.push(`state "${id}" can never be reached`);

  // A line said in a state the enemy comes back to would pop up again on every round.
  const reach = (from: string): Set<string> => {
    const r = new Set<string>();
    const q = byId.get(from)!.transitions.map((t) => t.to);
    while (q.length) {
      const x = q.shift()!;
      if (r.has(x)) continue;
      r.add(x);
      q.push(...byId.get(x)!.transitions.map((t) => t.to));
    }
    return r;
  };
  for (const s of states) {
    if (s.enter.some((x) => x.do === "say") && reach(s.id).has(s.id)) out.push(`state "${s.id}" says a line but is on a loop, so the line repeats; say only in a state entered once`);
  }

  // "always" edges: no cycles and no chain longer than the interpreter's hop budget allows.
  const chain = (id: string, path: string[]): number => {
    if (path.includes(id)) return Infinity;
    const next = byId.get(id)!.transitions.filter((t) => t.when === "always").map((t) => t.to);
    return next.length ? 1 + Math.max(...next.map((n) => chain(n, [...path, id]))) : 0;
  };
  for (const id of ids) {
    const n = chain(id, []);
    if (n === Infinity) {
      out.push(`"always" transitions loop through state "${id}"`);
      break;
    }
    if (n > 3) out.push(`"always" transitions chain more than 3 states from "${id}"`);
  }

  // A state in which the enemy may be shielded or hidden must be leavable on its own:
  // hits do not land then, so "hit" and "hp_below" would never fire.
  const prot = protectedStates(b);
  for (const s of states) {
    if (!prot.has(s.id)) continue;
    if (!s.transitions.length) out.push(`state "${s.id}" leaves the enemy shielded or hidden for good`);
    else if (!s.transitions.some((t) => SELF_EXITS.has(t.when))) out.push(`state "${s.id}" may be shielded or hidden and is left only by hits`);
  }
  return out;
}

/**
 * States the enemy may be in while shielded or hidden (a forward pass over the
 * graph: a state's enter decides, otherwise it inherits from whoever enters it).
 */
function protectedStates(b: Behavior): Set<string> {
  const decide = (steps: readonly Step[]): boolean | null => {
    let v: boolean | null = null;
    for (const s of steps) {
      if (s.do === "become_invulnerable" || s.do === "hide") v = true;
      else if (s.do === "become_vulnerable" || s.do === "show") v = false;
    }
    return v;
  };
  const after = new Map<string, Set<boolean>>();
  const byId = new Map(b.states.map((s) => [s.id, s]));
  const enter = (id: string, incoming: boolean) => {
    const s = byId.get(id);
    if (!s) return false;
    const d = decide(s.enter);
    const v = d ?? incoming;
    const set = after.get(id) ?? new Set<boolean>();
    if (set.has(v)) return false;
    set.add(v);
    after.set(id, set);
    return true;
  };
  enter(b.states[0]!.id, false);
  for (let changed = true, guard = 0; changed && guard < 64; guard++) {
    changed = false;
    for (const [id, vals] of [...after]) {
      const s = byId.get(id)!;
      const t = decide(s.tick);
      for (const v of vals) {
        // A tick that changes the status takes effect while still in the state.
        const leaving = new Set([v, ...(t === null ? [] : [t])]);
        for (const tr of s.transitions) for (const lv of leaving) if (enter(tr.to, lv)) changed = true;
      }
    }
  }
  return new Set([...after].filter(([id, vals]) => vals.has(true) && decide(byId.get(id)!.tick) !== false).map(([id]) => id));
}

/** Problems across a whole library: each element's, plus duplicate ids. */
export function validateLibrary(els: readonly BehaviorElement[]): string[] {
  const out = els.flatMap(validateBehaviorElement);
  const ids = els.map((e) => e.id);
  for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) out.push(`${id}: duplicate id`);
  return out;
}
