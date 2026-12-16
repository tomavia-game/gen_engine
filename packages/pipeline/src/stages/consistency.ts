/**
 * The consistency pass (docs/FLESHOUT.md, Q2): K1's open-world consistency helpers from
 * `@gen/verify` (`consistencyFindings`, `fixFor`, `applyFix`) run in the pipeline.
 *
 * - `open.drop_tool`, `open.count_unmet` and `open.choice_unset` are fixed in code, before
 *   any model repair: a block gives a material instead of a tool (a material of its own when
 *   recipes used the tool as an ingredient: `splitToolMaterial`), a count asks for what the
 *   world holds, a choice is set by the talking character's first dialogue choice (or the
 *   stage becomes a talk). A stage that has the player hand money to a person, in a mission
 *   that gave none first, becomes a talk with that person (`moneyHandOvers`). A stage that asks to
 *   use one single-use object several times becomes one stage for each of its twins (`activateTwins`).
 * - a mission stage whose target is not a person but whose text names a companion or a giver
 *   gets its text rebuilt from the objective (`strangerInStage`), also in code.
 * - the tool tiers come in story order: a story mission that skips a tier to make a tool a later
 *   one makes too makes the tier it skipped (`walkToolTiers`); a story mission asking the player
 *   to make a one-off tool an earlier one already had them make loses that stage
 *   (`dropRepeatedCrafts`); either way the description stops asking for what the stages do not
 *   make. Also in code.
 * - `open.dialogue_promise` (a giver's line promising a step, place or item none of their
 *   missions has; the open-world ladder leaves these behind when it cuts or simplifies a
 *   mission) goes to the text repair with the line and the reason. The helper's own rewrite
 *   (the line without the sentences carrying the promise) is the fallback when the model
 *   does not fix it, or when there is no time to ask.
 *
 * Where it runs: the text pass adds the promises to its rewrite call (text/pass.ts); the
 * static phase of `verifyAndRepair` applies `consistencyFix` (code fixes plus the fallback
 * rewrite) and re-applies it after every rebuild; the open-world ladder's clean step applies
 * the code fixes; and after the ladder `settleConsistency` runs everything once more on the
 * game that ships, keeping a code fix only when static verification finds nothing new.
 */
import { inPlace, placeInSentence, plural, splitSentences, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { activateTwins, applyFix, consistencyFindings, findRacesNotRaced, fixFor, saysRace as findRaceIn, itemsNamed, moneyHandOvers, repeatedCrafts, splitToolMaterial, storyOrder, type ConsistencyFinding } from "@gen/verify";
import type { Fix } from "./fixes";
import { blocking } from "./fixes";
import { applyTextFixes } from "../text/keys";
import { stepPhrase } from "../text/templates";
import { questSummary } from "../text/final";
import { clip } from "../util/text";
import { stageRemoved } from "../compile/open/stagedrop";
import { settleToolTiers } from "../compile/open/rungs";

/** Codes fixed in code, without a model. */
export const CODE_FIXED: ReadonlySet<ConsistencyFinding["code"]> = new Set(["open.drop_tool", "open.count_unmet", "open.choice_unset"]);

type Promise_ = Extract<ConsistencyFinding, { code: "open.dialogue_promise" }>;

/** The dialogue promises of a spec (open worlds only; empty otherwise). */
export function promiseFindings(spec: GameSpec): Promise_[] {
  return consistencyFindings(spec).filter((f): f is Promise_ => f.code === "open.dialogue_promise");
}

/**
 * Applies `pick`ed findings' fixes one at a time, finding again after each (a removed drop
 * shifts the indices of the rest). A fix that changes nothing, or that is proposed again
 * after it was applied, is not tried twice, so the loop always ends.
 */
function fixAll(spec: GameSpec, pick: (f: ConsistencyFinding) => boolean): { spec: GameSpec; changes: string[] } {
  let s = spec;
  const changes: string[] = [];
  const tried = new Set<string>();
  for (let round = 0; round < 64; round++) {
    const f = consistencyFindings(s).find((x) => pick(x) && !tried.has(keyOf(s, x)));
    if (!f) break;
    tried.add(keyOf(s, f));
    const fix = fixFor(s, f);
    const next = applyFix(s, fix);
    if (JSON.stringify(next) === JSON.stringify(s)) continue;
    s = next;
    changes.push(`${f.code} at ${f.path}: ${fix.why}`);
  }
  return { spec: s, changes };
}

const keyOf = (spec: GameSpec, f: ConsistencyFinding) => `${f.code}|${f.path}|${JSON.stringify(fixFor(spec, f).value ?? null)}`;

/** The code fixes: drop_tool, count_unmet, choice_unset, and stage text that names the wrong person. */
export function codeConsistency(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open) return { spec, changes: [] };
  // First the tool that stands in for a raw material (a rock "dropping" the Stone Pick recipes are made of):
  // it gets a material of its own, or the drop fix below would hand those recipes some other ingredient.
  const m = splitToolMaterial(spec);
  // A hand-over of money the mission never gave becomes a talk, before the stage text is checked against it.
  const h = moneyHandOvers(m.spec);
  // "Light the 4 torches" written as one torch used four times: one stage for each of the four.
  const t = activateTwins(h.spec);
  const a = fixAll(t.spec, (f) => CODE_FIXED.has(f.code));
  const rw = raceWords(a.spec);
  const b0 = strangerInStage(rw.spec);
  const b = { spec: b0.spec, changes: [...rw.changes, ...b0.changes] };
  // The tool ladder walked in order: a story mission that skips a tier to ask for a tool a later one asks for too
  // makes the tier it skipped (the Wooden Pick, then the Stone Pick), and a tool asked twice is dropped the second time.
  const w = walkToolTiers(b.spec);
  const r = dropRepeatedCrafts(w.spec);
  // Every tool tier is a step: a tool made without what the tier below mines is mended (issue #196), once the
  // drops are materials again (splitToolMaterial and the drop fix above), so the rung's material is the real one.
  const k = toolTiers(r.spec);
  return { spec: k.spec, changes: [...m.changes, ...h.changes, ...t.changes, ...a.changes, ...b.changes, ...w.changes, ...r.changes, ...k.changes] };
}

/** open.tool_tier_skipped (issue #196): `settleToolTiers` (compile/open/rungs.ts) on a copy; the same spec when nothing changes. */
export function toolTiers(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open || !spec.blocks?.length) return { spec, changes: [] };
  const s: GameSpec = structuredClone(spec);
  const changes: string[] = [];
  settleToolTiers(s, (m) => changes.push(m));
  return changes.length ? { spec: s, changes } : { spec, changes };
}

/** Words for making a thing: a sentence with one of them and a tool's name asks the player to make that tool. */
const MAKING = /\b(?:craft|crafts|crafting|make|makes|making|forge|forges|forging|carve|carves|build|builds|smelt|smelts|whittle|whittles)\b/i;

/**
 * A mission description that asks the player to make one of `items` (which its stages no longer
 * do) loses those sentences, and a summary of its final stages leads what is left. A sentence
 * that names the item without asking to make it ("the Stone Pick breaks the seal") stays.
 * Null when nothing changes.
 */
export function descWithoutMaking(spec: GameSpec, q: GameSpec["quests"][number], items: ReadonlySet<string>): string | null {
  const sentences = splitSentences(q.desc);
  const kept = sentences.filter((x) => !(MAKING.test(x) && itemsNamed(spec, x, new Set(spec.items.map((i) => i.kind))).some((it) => items.has(it.id))));
  if (kept.length === sentences.length) return null;
  const rest = kept.join(" ").trim();
  const lead = questSummary(spec, q, Math.max(60, 200 - rest.length - 1));
  return clip(rest ? `${lead} ${rest}` : lead, 200);
}

/**
 * The tool ladder walked in story order (survival-loop: three tool tiers that are also keys,
 * asked for one at a time). A story mission's craft stage that asks for a tool of a higher
 * tier than the next one up from what the story has given so far, when a later story mission
 * asks for that same tool, makes the tier it skipped: the earlier mission keeps the lower tier
 * and the later one the higher. This is the Fogbound Isle case (issue #25): "craft a Wooden
 * Pick" with a last stage making the Stone Pick, and the Stone Pick asked again three missions
 * on. The skipped tier must be a tool of that kind with a recipe that no story mission asks
 * for yet. The stage line is rebuilt from the objective, and a description that asked to make
 * the higher tier loses that sentence. A mission that makes two tiers of one kind (the Wooden
 * Pick, then the Stone Pick) leaves the second to the later story mission that asks for it
 * again: one tier per story mission, so the next tool waits for the next mission.
 */
export function walkToolTiers(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const tools = spec.items.filter((i) => i.kind === "tool");
  if (!tools.length) return { spec, changes: [] };
  const toolOf = (id: string) => tools.find((t) => t.id === id);
  const tierOf = (id: string) => Math.max(1, toolOf(id)?.n || 1);
  const order = storyOrder(spec);
  // Where each tool is asked for: story positions of the craft stages that make it.
  const asked = new Map<string, number[]>();
  order.forEach((qi, pos) => {
    for (const st of spec.quests[qi]!.stages) if (st.objective.type === "craft" && toolOf(st.objective.ref)) asked.set(st.objective.ref, [...(asked.get(st.objective.ref) ?? []), pos]);
  });
  const crafted = (id: string) => (spec.recipes ?? []).some((r) => r.item === id);
  let out: GameSpec | undefined;
  const changes: string[] = [];
  const have = new Map<string, number>();
  const got = (id: string) => {
    const t = toolOf(id);
    if (t) have.set(t.ref, Math.max(have.get(t.ref) ?? 0, tierOf(id)));
  };
  for (const it of spec.player.items) got(it.item);
  order.forEach((qi, pos) => {
    const q = (out ?? spec).quests[qi]!;
    const retargeted = new Set<string>();
    // Tool kinds this mission already made a tier of, and stages to drop (a second tier of one kind).
    const madeHere = new Set<string>();
    const drop: number[] = [];
    q.stages.forEach((st, si) => {
      const o = st.objective;
      const t = o.type === "craft" ? toolOf(o.ref) : undefined;
      if (t) {
        const h = have.get(t.ref) ?? 0;
        const n = tierOf(t.id);
        const later = (asked.get(t.id) ?? []).some((p) => p > pos);
        // One tier per story mission: a second tier of a kind a later mission asks for again is left to it.
        if (madeHere.has(t.ref) && later && n > h && q.stages.length - drop.length > 1 && !(st.begin ?? []).some((a) => a.do !== "call")) {
          drop.push(si);
          asked.set(t.id, (asked.get(t.id) ?? []).filter((p) => p !== pos));
          retargeted.add(t.id);
          changes.push(`quests[${qi}].stages[${si}]: making the ${t.name} left to the later story mission that asks for it: one tool tier per mission`);
          return;
        }
        madeHere.add(t.ref);
        const lower = n > h + 1 && later
          ? tools.filter((x) => x.ref === t.ref && tierOf(x.id) > h && tierOf(x.id) < n && crafted(x.id) && !asked.has(x.id)).sort((x, y) => tierOf(x.id) - tierOf(y.id))[0]
          : undefined;
        if (lower) {
          out ??= structuredClone(spec);
          const os = out.quests[qi]!.stages[si]!;
          os.objective = { ...os.objective, ref: lower.id, n: 1 };
          os.text = clip(stepPhrase(out, os.objective), 80);
          asked.set(lower.id, [pos]);
          asked.set(t.id, (asked.get(t.id) ?? []).filter((p) => p !== pos));
          retargeted.add(t.id);
          changes.push(`quests[${qi}].stages[${si}]: makes the ${lower.name} (tier ${tierOf(lower.id)}) instead of the ${t.name}, which a later story mission asks for: the tool tiers come in order`);
          got(lower.id);
        } else got(t.id);
      }
      for (const a of [...(st.begin ?? []), ...st.then]) if (a.do === "give_item") got(a.ref);
    });
    for (const a of q.rewards) if (a.do === "give_item") got(a.ref);
    if (drop.length) {
      out ??= structuredClone(spec);
      const oq = out.quests[qi]!;
      for (const si of [...drop].reverse()) {
        const st = oq.stages[si]!;
        const to = oq.stages[si === 0 ? 1 : si - 1]!;
        to.then = [...to.then, ...st.then];
        oq.stages.splice(si, 1);
        changes.push(...stageRemoved(out.rules, oq.id, si, "before"));
      }
    }
    if (out && retargeted.size) {
      const oq = out.quests[qi]!;
      const desc = descWithoutMaking(out, oq, retargeted);
      if (desc && desc !== oq.desc) {
        changes.push(`quests[${qi}].desc: no longer asks to make ${[...retargeted].map((id) => toolOf(id)!.name).join(", ")}`);
        oq.desc = desc;
      }
    }
  });
  return { spec: out ?? spec, changes };
}

/**
 * A story mission that asks the player to make a one-off tool, weapon, armour or station an
 * earlier story mission already had them make (`repeatedCrafts`): the player keeps the first
 * one, so the stage asks for nothing new, and a tracker that says "Make the Stone Pick" twice
 * reads as a mistake. The stage is dropped when the mission has others; what it hands out when
 * done moves to the stage before it (or after it, for a first stage). A mission whose only
 * stage it is keeps it.
 */
export function dropRepeatedCrafts(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const found = repeatedCrafts(spec).filter((r) => (spec.quests[r.quest]?.stages.length ?? 0) > 1);
  if (!found.length) return { spec, changes: [] };
  const out = structuredClone(spec);
  const changes: string[] = [];
  // Highest stage first, so the indices of the rest hold; one stage per mission per pass.
  const done = new Set<number>();
  for (const r of [...found].sort((x, y) => y.quest - x.quest || y.stage - x.stage)) {
    const q = out.quests[r.quest]!;
    if (done.has(r.quest) || q.stages.length < 2) continue;
    const st = q.stages[r.stage]!;
    if ((st.begin ?? []).some((a) => a.do !== "call")) continue;
    const to = q.stages[r.stage === 0 ? 1 : r.stage - 1]!;
    to.then = [...to.then, ...st.then];
    q.stages.splice(r.stage, 1);
    changes.push(...stageRemoved(out.rules, q.id, r.stage, "before"));
    done.add(r.quest);
    changes.push(`quests[${r.quest}].stages[${r.stage}]: making ${r.item} again dropped (mission ${r.first} already had it made)`);
    // Its description must not still ask the player to make it ("craft a Furnace and the Stone Pick").
    if (!q.stages.some((x) => x.objective.type === "craft" && x.objective.ref === r.item)) {
      const desc = descWithoutMaking(out, q, new Set([r.item]));
      if (desc && desc !== q.desc) {
        changes.push(`quests[${r.quest}].desc: no longer asks to make ${out.items.find((i) => i.id === r.item)?.name ?? r.item}`);
        q.desc = desc;
      }
    }
  }
  return { spec: out, changes };
}

/**
 * The objective's line, at the place the stage itself puts its foes when it begins ("Defeat 3
 * Nightjar Shooters at Pier Four in Harbor Row", not where that kind of foe usually lives).
 */
function stageLine(spec: GameSpec, st: GameSpec["quests"][number]["stages"][number]): string {
  const o = st.objective;
  const at = o.type === "defeat" ? (st.begin ?? []).find((a) => a.do === "spawn_enemy" && a.ref === o.ref && a.at)?.at : undefined;
  const r = at ? spec.regions.find((x) => x.landmarks.some((l) => l.id === at)) : undefined;
  const lm = r?.landmarks.find((l) => l.id === at);
  const foe = spec.enemies.find((e) => e.id === o.ref)?.name;
  if (!lm || !r || !foe) return stepPhrase(spec, o);
  const n = Math.max(1, o.n || 1);
  const many = plural(foe);
  return `Defeat ${n > 1 ? `${n} ${many}` : `the ${foe}`} at ${placeInSentence(lm.name)} ${inPlace(r.name)}`;
}

/** Objectives whose target is a person (or that hand something to one): naming people is their job. */
const PERSON_OBJECTIVES = new Set(["talk", "escort", "tail", "deliver", "choice"]);

/**
 * open.race_not_raced (#248): a mission with no race stage left stops saying "race". A stage line is rebuilt
 * from its objective; the description loses the sentences that ask for a race and leads with a summary of
 * what its stages do ask.
 */
export function raceWords(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const found = findRacesNotRaced(spec);
  if (!found.length) return { spec, changes: [] };
  const out = structuredClone(spec);
  const changes: string[] = [];
  for (const f of found) {
    const qi = out.quests.findIndex((q) => q.id === f.quest);
    const q = out.quests[qi]!;
    if (f.stage >= 0) {
      const st = q.stages[f.stage]!;
      const line = clip(stageLine(out, st), 80);
      if (!line || line === st.text || findRaceIn(line)) continue;
      st.text = line;
      changes.push(`${f.path}: said to race, but the stage is a ${st.objective.type}; now "${line}"`);
    } else {
      const kept = splitSentences(q.desc).filter((x) => !findRaceIn(x));
      const rest = kept.join(" ").trim();
      const lead = questSummary(out, q, Math.max(60, 200 - rest.length - 1));
      const desc = clip(rest ? `${lead} ${rest}` : lead, 200);
      if (!desc || desc === q.desc || findRaceIn(desc)) continue;
      q.desc = desc;
      changes.push(`${f.path}: asked for a race the mission no longer has; now "${desc}"`);
    }
  }
  return changes.length ? { spec: out, changes } : { spec, changes: [] };
}

/**
 * A mission stage whose target is not a person, but whose text names a companion or a mission
 * giver ("Defeat Gus Varga" on a stage that asks for three Dock Brawlers, where Gus is the
 * player's companion): a player would look for the wrong person, or turn on a friend. The text
 * is rebuilt from the objective (the same template the text pass falls back to). Names of
 * places, items, enemies, bosses, vehicles and objects are taken out of the text first, so
 * "Drive to Rook's Garage" does not count as naming Rook.
 */
export function strangerInStage(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const watched = new Set<string>([...(spec.open?.life?.companions ?? []).map((c) => c.npc), ...spec.quests.map((q) => q.mission?.giver ?? "").filter(Boolean)]);
  const people = spec.npcs.filter((n) => watched.has(n.id) && n.name.trim().length > 1);
  if (!people.length) return { spec, changes: [] };
  const things = [
    ...spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]),
    ...spec.items.map((i) => i.name), ...spec.enemies.map((e) => e.name), ...spec.bosses.map((b) => b.name),
    ...(spec.vehicles ?? []).map((v) => v.name), ...spec.objects.map((o) => o.name),
  ].filter((x) => x && x.trim().length > 1).sort((x, y) => y.length - x.length);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const strip = (text: string) => things.reduce((t, name) => t.replace(new RegExp(`\\b${esc(name)}(?:'s)?\\b`, "gi"), " "), text);
  let out: GameSpec | undefined;
  const changes: string[] = [];
  spec.quests.forEach((q, qi) => {
    if (!q.mission) return;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (PERSON_OBJECTIVES.has(o.type) || !st.text) return;
      const bare = strip(st.text);
      const who = people.find((n) => n.id !== o.ref && n.id !== o.to && new RegExp(`\\b${esc(n.name)}\\b`, "i").test(bare));
      if (!who) return;
      const line = clip(stageLine(spec, st), 80);
      if (!line || line === st.text) return;
      out ??= structuredClone(spec);
      out.quests[qi]!.stages[si]!.text = line;
      changes.push(`quests[${qi}].stages[${si}].text: named ${who.name}, who is not what the ${o.type} stage asks for; now "${line}"`);
    });
  });
  return { spec: out ?? spec, changes };
}

/** The fallback for dialogue promises: each line loses the sentences that carry a promise (the helper's rewrite). */
export function promiseFallback(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open) return { spec, changes: [] };
  return fixAll(spec, (f) => f.code === "open.dialogue_promise");
}

/** Code fixes and the promise fallback, as a static-phase fix the repair stage re-applies after every rebuild. */
export const consistencyFix: Fix = {
  name: "consistency",
  apply(spec) {
    const a = codeConsistency(spec);
    const b = promiseFallback(a.spec);
    return { spec: b.spec, changes: [...a.changes, ...b.changes] };
  },
};

/** A line the text repair should rewrite, and why. */
export interface PromiseLine {
  path: string;
  text: string;
  problem: string;
}

/**
 * The text repair's view of the promises: one entry per line, with the reason in words a
 * writer can act on (what the line promises, what the giver's missions really ask).
 */
export function promiseLines(spec: GameSpec): PromiseLine[] {
  const byPath = new Map<string, PromiseLine>();
  for (const f of promiseFindings(spec)) {
    const npc = spec.npcs.find((n) => n.id === f.npc)?.name ?? f.npc;
    const what = f.kind === "step" ? `a "${f.word}" step` : f.kind === "place" ? `a trip to ${f.word}` : `the item ${f.word}`;
    const asks = f.quests.map((id) => spec.quests.find((q) => q.id === id)).filter((q): q is GameSpec["quests"][number] => !!q)
      .map((q) => `"${q.title}": ${q.stages.map((s) => s.text).join("; ")}`).join(" | ");
    const problem = `${npc} promises ${what}, but none of their missions has it, so the player would look for something that never comes. Their missions ask only: ${asks || "nothing"}. Rewrite the line so it asks only for what these missions do, in ${npc}'s voice.`;
    const cur = byPath.get(f.path);
    if (cur) cur.problem = `${cur.problem} Also: ${problem}`;
    else byPath.set(f.path, { path: f.path, text: f.text, problem });
  }
  return [...byPath.values()];
}

/** Marks report issues of the given codes as fixed (the pass changed the spec they were about). */
export function markFixed(report: VerifyReport, codes: ReadonlySet<string>): void {
  for (const i of report.issues) if (codes.has(i.code) && !i.fixed) i.fixed = true;
}

/** Blocking codes a spec has now that it did not have before (by code and path): what a late fix broke. */
export function newBlocking(before: VerifyReport, after: VerifyReport): Issue[] {
  const had = new Set(blocking(before).map((i) => `${i.code}|${i.path}`));
  return blocking(after).filter((i) => !i.code.startsWith("playtest.") && !had.has(`${i.code}|${i.path}`));
}

export interface SettleDeps {
  /** Static verification of a changed spec (the repair stage's `verifyStatic`). */
  verifyStatic(spec: GameSpec): Promise<{ spec: GameSpec; report: VerifyReport }>;
  /** The text repair call: rewrites keyed by stable key (text/pass.ts `textRepair`); absent or failing means the fallback. */
  rewrite?(spec: GameSpec, lines: PromiseLine[]): Promise<Record<string, string>>;
  /** Whether there is time for the rewrite call. */
  canRewrite?(): boolean;
  log?(line: string): void;
}

/**
 * The pass on the game that ships, after the open-world ladder. Code fixes are kept only when
 * static verification of the result finds no blocking error the played game did not have
 * (the ladder proved that game; a late fix must not break it). Dialogue promises go to the
 * text repair when there is time, and whatever is left gets the helper's rewrite. Only
 * dialogue text changes on that path, so the playtests still stand.
 */
export async function settleConsistency(v: { spec: GameSpec; report: VerifyReport }, deps: SettleDeps): Promise<{ spec: GameSpec; report: VerifyReport; changes: string[] }> {
  if (!v.spec.open) return { ...v, changes: [] };
  let spec = v.spec;
  const report: VerifyReport = { ...v.report, issues: v.report.issues.map((i) => ({ ...i })) };
  const changes: string[] = [];
  const code = codeConsistency(spec);
  if (code.changes.length) {
    const st = await deps.verifyStatic(code.spec);
    const broke = newBlocking(v.report, st.report);
    if (!broke.length) {
      spec = st.spec;
      changes.push(...code.changes);
      const still = new Set(st.report.issues.filter((i) => CODE_FIXED.has(i.code as ConsistencyFinding["code"])).map((i) => `${i.code}|${i.path}`));
      for (const i of report.issues) if (CODE_FIXED.has(i.code as ConsistencyFinding["code"]) && !still.has(`${i.code}|${i.path}`)) i.fixed = true;
    } else deps.log?.(`[consistency] code fixes after the ladder kept out: they would add ${broke.map((i) => i.code).join(", ")}`);
  }
  const lines = promiseLines(spec);
  if (lines.length) {
    let next = structuredClone(spec);
    if (deps.rewrite && (deps.canRewrite?.() ?? true)) {
      try {
        const fixes = await deps.rewrite(next, lines);
        const n = applyTextFixes(next, fixes);
        const left = new Set(promiseLines(next).map((l) => l.path));
        const fixedByModel = lines.filter((l) => !left.has(l.path)).length;
        if (n) changes.push(`dialogue promises: ${fixedByModel} of ${lines.length} lines rewritten by the text repair`);
      } catch (err) {
        deps.log?.(`[consistency] text repair failed: ${String((err as Error).message).slice(0, 160)}`);
        next = structuredClone(spec);
      }
    }
    const fb = promiseFallback(next);
    if (fb.changes.length) changes.push(...fb.changes.map((c) => `fallback: ${c}`));
    spec = fb.spec;
    if (!promiseFindings(spec).length) markFixed(report, new Set(["open.dialogue_promise"]));
  }
  return { spec, report, changes };
}
