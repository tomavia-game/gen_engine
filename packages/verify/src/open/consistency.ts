/**
 * K1 clarity: open-world consistency checks (docs/FLESHOUT.md, K1). Each looks for a place
 * where what the player is told or given disagrees with what the game can do:
 *
 * - `open.dialogue_promise`: a mission giver's dialogue names a step, place or item that none
 *   of their missions has, so the player goes looking for something that never comes.
 * - `open.drop_tool`: a natural block drops a tool or weapon, which skips the crafting ladder
 *   the missions teach (and makes the tool gates meaningless).
 * - `open.count_unmet`: a collect, deliver or gather count the world cannot supply.
 * - `open.choice_unset`: a choice objective whose flag no dialogue choice sets.
 *
 * Every check is split into a pure finder (spec in, findings out) and a pure fix helper
 * (finding in, `SpecFix` out) so the pipeline can repair without a model call:
 * `consistencyFindings(spec)` lists everything, `fixFor(spec, finding)` says what to change,
 * `applyFix(spec, fix)` returns a changed copy. `checkConsistency(ctx)` reports the findings.
 */
import { splitSentences, type Action, type GameSpec, type Objective, type Quest, type Severity } from "@gen/spec";
import type { Ctx } from "../context";
import { buildModel, type Source } from "../solver/model";
import { forEachActionList } from "../view";
import { naturalSupply } from "./supply";

/* ------------------------------------------------------------------ types */

/** One edit to the spec. `path` uses the issue path syntax (`quests[2].stages[0].objective.n`). */
export interface SpecFix {
  path: string;
  /** set: replace the value; remove: drop the array element at path; push: append value to the array at path; rewrite: replace a text. */
  op: "set" | "remove" | "push" | "rewrite";
  value?: unknown;
  /** One plain imperative sentence: what to change (also the issue's hint). */
  why: string;
}

export type ConsistencyFinding =
  | { code: "open.dialogue_promise"; path: string; npc: string; kind: "step" | "place" | "item"; word: string; quests: string[]; text: string }
  | { code: "open.drop_tool"; path: string; block: string; item: string; itemKind: string }
  | { code: "open.count_unmet"; path: string; quest: string; stage: number; item: string; need: number; have: number; estimate: boolean }
  | { code: "open.choice_unset"; path: string; quest: string; stage: number; flag: string; setBy: string[] };

/* ----------------------------------------------------------------- shared */

const lower = (s: string) => s.toLowerCase();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole-word, case-insensitive. */
const mentions = (text: string, phrase: string) => !!phrase.trim() && new RegExp(`(^|[^a-z0-9])${escapeRe(lower(phrase))}($|[^a-z0-9])`).test(lower(text));
const storyish = (q: Quest) => q.main || q.mission?.kind === "story" || q.mission?.kind === "finale";

/**
 * Everything a set of missions points at: objective refs and targets, action refs and
 * places, the mission place and its requirement gates, and one step back through what the
 * stages need (a crafted item's inputs and station, a built block's item and drops).
 */
function missionRefs(spec: GameSpec, qs: readonly Quest[]): Set<string> {
  const out = new Set<string>();
  const acts = (list: readonly Action[] | undefined) => { for (const a of list ?? []) { if (a.ref) out.add(a.ref); if (a.at) out.add(a.at); } };
  for (const q of qs) {
    if (q.mission?.at) out.add(q.mission.at);
    for (const g of q.mission?.requires ?? []) if (g.ref) out.add(g.ref);
    for (const st of q.stages) {
      const o = st.objective;
      if (o.ref) out.add(o.ref);
      if (o.to) out.add(o.to);
      if (o.type === "craft") for (const r of spec.recipes ?? []) if (r.item === o.ref) { for (const i of r.inputs) out.add(i.item); if (r.station) out.add(r.station); }
      if (o.type === "build") for (const b of spec.blocks ?? []) if (b.id === o.ref) { if (b.item) out.add(b.item); for (const d of b.drops) out.add(d.item); }
      acts(st.begin);
      acts(st.then);
    }
    acts(q.rewards);
  }
  // A block named by a step is also named by its item, and the other way round.
  for (const b of spec.blocks ?? []) {
    if (!b.item) continue;
    if (out.has(b.id)) out.add(b.item);
    else if (out.has(b.item)) out.add(b.id);
  }
  return out;
}

/* ------------------------------------------------------- dialogue promise */

/**
 * Words that promise a mission step, and the objective types that keep the promise. A verb
 * counts only as an instruction: at the start of a sentence or clause, or after "then",
 * "first" or "you" ("I forge the shield" is the giver's job, not a step for the player).
 */
const LEAD = String.raw`(?:^|[.!?:;,]\s*|\b(?:then|and|first|now|go|you|you'll|you will|you must|you need to|you have to|need you to)\s+)`;
const PROMISE_VERBS: { re: RegExp; word: string; types: Objective["type"][] }[] = [
  { v: "steal", word: "steal", types: ["steal"] as Objective["type"][] },
  { v: "chase", word: "chase", types: ["chase", "tail"] as Objective["type"][] },
  { v: "race", word: "race", types: ["race"] as Objective["type"][] },
  { v: "escort", word: "escort", types: ["escort"] as Objective["type"][] },
  { v: "(?:wreck|smash)", word: "smash", types: ["destroy", "chase"] as Objective["type"][] },
  { v: "(?:chop|mine)", word: "gather", types: ["gather"] as Objective["type"][] },
  { v: "(?:craft|forge|smelt)", word: "craft", types: ["craft"] as Objective["type"][] },
  { v: "build", word: "build", types: ["build"] as Objective["type"][] },
  { v: "tail", word: "tail", types: ["tail"] as Objective["type"][] },
].map((x) => ({ re: new RegExp(`${LEAD}${x.v}\\b`, "i"), word: x.word, types: x.types }));

/** Words that send the player somewhere: a place in the same sentence is a destination. */
const MOVE = /\b(?:go|head|meet|drive|ride|run|walk|reach|bring|take|deliver|carry|come|return|sail|fly|find|visit)\b/i;
/** Shared with the text pass so "Mr. Finch" stays one sentence. */
const sentencesOf = (text: string): string[] => splitSentences(text);

/** Items a line can promise: things the player is sent to get, not tools, goods or materials. */
const PROMISABLE_ITEMS = new Set(["quest", "key", "collectible"]);

/** A giver's dialogue nodes: the npc's own graph, lines spoken by the npc. */
function giverNodes(spec: GameSpec, npc: string): { path: string; text: string }[] {
  const n = spec.npcs.find((x) => x.id === npc);
  if (!n?.dialogue) return [];
  const di = spec.dialogues.findIndex((d) => d.id === n.dialogue);
  const d = spec.dialogues[di];
  if (!d) return [];
  const out: { path: string; text: string }[] = [];
  d.nodes.forEach((node, ni) => { if (node.who === npc) out.push({ path: `dialogues[${di}].nodes[${ni}].text`, text: node.text }); });
  return out;
}

export function findDialoguePromises(spec: GameSpec): ConsistencyFinding[] {
  const out: ConsistencyFinding[] = [];
  const givers = new Map<string, Quest[]>();
  for (const q of spec.quests) if (q.mission?.giver) givers.set(q.mission.giver, [...(givers.get(q.mission.giver) ?? []), q]);
  const homeLm = spec.open?.home ?? "";
  for (const [npc, qs] of givers) {
    const nodes = giverNodes(spec, npc);
    if (!nodes.length) continue;
    const types = new Set(qs.flatMap((q) => q.stages.map((s) => s.objective.type)));
    const refs = missionRefs(spec, qs);
    const npcDef = spec.npcs.find((x) => x.id === npc);
    const shop = new Set(npcDef?.shop.map((s) => s.item) ?? []);
    const quests = qs.map((q) => q.id);
    const seen = new Set<string>();
    const add = (f: Extract<ConsistencyFinding, { code: "open.dialogue_promise" }>) => {
      const key = `${f.path}|${f.kind}|${f.word}`;
      if (!seen.has(key)) { seen.add(key); out.push(f); }
    };
    for (const node of nodes) {
      for (const v of PROMISE_VERBS) {
        if (v.re.test(node.text) && !v.types.some((ty) => types.has(ty))) add({ code: "open.dialogue_promise", path: node.path, npc, kind: "step", word: v.word, quests, text: node.text });
      }
      const sends = sentencesOf(node.text).filter((x) => MOVE.test(x));
      for (const r of spec.regions) {
        for (const l of r.landmarks) {
          if (l.id === homeLm || l.id === npcDef?.at || refs.has(l.id)) continue;
          if (sends.some((x) => mentions(x, l.name))) add({ code: "open.dialogue_promise", path: node.path, npc, kind: "place", word: l.name, quests, text: node.text });
        }
      }
      for (const it of spec.items) {
        if (!PROMISABLE_ITEMS.has(it.kind) || refs.has(it.id) || shop.has(it.id) || it.name.length < 4) continue;
        if (mentions(node.text, it.name)) add({ code: "open.dialogue_promise", path: node.path, npc, kind: "item", word: it.name, quests, text: node.text });
      }
    }
  }
  return out;
}

/**
 * Fix: drop the sentences that carry the broken promise. When nothing is left, the giver
 * says what their first mission really asks, from its first stage line.
 */
export function fixDialoguePromise(spec: GameSpec, f: Extract<ConsistencyFinding, { code: "open.dialogue_promise" }>): SpecFix {
  const sentences = sentencesOf(f.text);
  const verb = PROMISE_VERBS.find((v) => v.word === f.word);
  const bad = (s: string) => (f.kind === "step" ? !!verb?.re.test(s.trim()) : mentions(s, f.word));
  let kept = sentences.filter((s) => !bad(s)).join(" ").trim();
  if (!kept) {
    const first = spec.quests.find((q) => q.id === f.quests[0]);
    const line = first?.stages[0]?.text ?? "";
    kept = line ? `I have work for you. ${line.replace(/[.!?]*$/, "")}.` : "I have work for you.";
  }
  const what = f.kind === "step" ? `the step "${f.word}"` : f.kind === "place" ? `the place ${f.word}` : `the item ${f.word}`;
  return { path: f.path, op: "rewrite", value: kept, why: `Drop ${what} from the line, which none of ${f.quests.join(", ")} has: "${kept}"` };
}

/* ------------------------------------------------------------- drop tool */

const TOOLISH = new Set(["tool", "weapon"]);

export function findDropTools(spec: GameSpec): ConsistencyFinding[] {
  const out: ConsistencyFinding[] = [];
  const kind = new Map(spec.items.map((i) => [i.id, i.kind] as const));
  (spec.blocks ?? []).forEach((b, bi) => b.drops.forEach((d, di) => {
    const k = kind.get(d.item);
    if (k && TOOLISH.has(k)) out.push({ code: "open.drop_tool", path: `blocks[${bi}].drops[${di}]`, block: b.id, item: d.item, itemKind: k });
  }));
  return out;
}

const words = (s: string) => new Set(lower(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2));

/**
 * Fix: the block gives what it should instead of the tool. A placeable block gives its own
 * item back; a natural block gives the tool's recipe input that matches its name (a stone
 * rock gives stone, not a stone pick), else the input the recipe needs most. When there is
 * nothing sensible to give, or the block already gives it, the drop is removed.
 */
export function fixDropTool(spec: GameSpec, f: Extract<ConsistencyFinding, { code: "open.drop_tool" }>): SpecFix {
  const b = (spec.blocks ?? []).find((x) => x.id === f.block);
  const has = (item: string) => !!b?.drops.some((d) => d.item === item);
  let give = b?.item && !has(b.item) ? b.item : "";
  if (!give && b) {
    const bw = words(`${b.id} ${b.name}`);
    const inputs = (spec.recipes ?? []).filter((r) => r.item === f.item).flatMap((r) => r.inputs).filter((i) => !has(i.item));
    const named = (id: string) => [...words(`${id} ${spec.items.find((x) => x.id === id)?.name ?? ""}`)].some((w) => bw.has(w));
    give = (inputs.find((i) => named(i.item)) ?? [...inputs].sort((a, c) => c.n - a.n)[0])?.item ?? "";
  }
  if (give) {
    return { path: f.path, op: "set", value: { item: give, n: 1 },
      why: `Make ${f.block} drop ${give} instead of the ${f.itemKind} ${f.item}; tools and weapons come from recipes, shops or mission rewards.` };
  }
  return { path: f.path, op: "remove", why: `Remove ${f.item} from the drops of ${f.block}; give tools and weapons through recipes, shops or mission rewards.` };
}

/** Block kinds found in the world (a tool they drop stands for what they are made of). */
const NATURAL = new Set(["tree", "plant", "soil", "rock", "ore", "seal"]);

/**
 * A natural block that drops a tool which recipes also take as an ingredient: the tool's id is standing in
 * for the raw material (a rock that "drops the Stone Pick", a furnace made of eight Stone Picks). Swapping
 * the drop for some other ingredient would leave those recipes asking for tools, so the block gets a
 * material of its own, named after it:
 * - every block that dropped the tool drops the material;
 * - every other recipe that took the tool as an ingredient takes the material, and so does a stage that
 *   meant it: a gather stage that asked for the tool, and a collect or deliver stage that asked for more
 *   than one of it;
 * - the tool's own recipe takes two of it as well, when a lower tool can mine the block (a stone pick is
 *   then made of stone, and the ladder climbs through it).
 * Pure; returns the same spec when nothing matches.
 */
export function splitToolMaterial(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open || !spec.blocks?.length) return { spec, changes: [] };
  const kind = new Map(spec.items.map((i) => [i.id, i.kind] as const));
  const asInput = (tool: string) => (spec.recipes ?? []).some((r) => r.item !== tool && r.inputs.some((i) => i.item === tool));
  const tools = [...new Set(spec.blocks.filter((b) => NATURAL.has(b.kind) && !b.item).flatMap((b) => b.drops.map((d) => d.item)))]
    .filter((id) => TOOLISH.has(kind.get(id) ?? "") && asInput(id));
  if (!tools.length) return { spec, changes: [] };
  const out = structuredClone(spec);
  const changes: string[] = [];
  for (const tool of tools) {
    const from = out.blocks!.filter((b) => NATURAL.has(b.kind) && !b.item && b.drops.some((d) => d.item === tool));
    // Named after the block a player mines for it: the rock before the seal made of it.
    const primary = from.find((b) => b.kind !== "seal" && b.abundance > 0) ?? from[0]!;
    let id = `${primary.id}_chunk`;
    for (let n = 2; out.items.some((i) => i.id === id); n++) id = `${primary.id}_chunk_${n}`;
    const def = out.items.find((i) => i.id === tool)!;
    out.items.push({ id, name: primary.name, kind: "material", look: structuredClone(primary.look), desc: `Mined from ${primary.name}. Recipes use it.`, ref: "", n: 0 });
    for (const b of from) {
      const d = b.drops.find((x) => x.item === tool)!;
      d.item = id;
    }
    for (const r of out.recipes ?? []) {
      if (r.item === tool) continue;
      for (const i of r.inputs) if (i.item === tool) i.item = id;
    }
    // Stages that meant the material: anything mined for, and a count no one holds of a tool (eight Stone Picks
    // "for a furnace" are the furnace's eight stones). One of the tool is the tool: "get a Stone Pick" stays.
    for (const q of out.quests) for (const st of q.stages) {
      const o = st.objective;
      if (o.ref === tool && (o.type === "gather" || ((o.type === "collect" || o.type === "deliver") && o.n > 1))) o.ref = id;
    }
    // The tool itself is made of the material when a lower tool of the block's kind can mine it.
    const lower = primary.tier === 0 || out.items.some((i) => i.kind === "tool" && i.id !== tool && i.ref === primary.tool && i.n >= primary.tier && i.n < (def.n || 1));
    const own = (out.recipes ?? []).filter((r) => r.item === tool);
    if (lower) for (const r of own) if (!r.inputs.some((i) => i.item === id) && r.inputs.length < 4) r.inputs.push({ item: id, n: 2 });
    changes.push(`${from.map((b) => b.id).join(", ")} dropped the ${def.kind} ${tool}, which recipes used as an ingredient: now ${from.length > 1 ? "they drop" : "it drops"} the material ${id} (${primary.name}), and those recipes take it`);
  }
  return { spec: out, changes };
}

/* ------------------------------------------------------- money hand-overs */

/**
 * A mission stage that has the player hand money to a person ("Bring 1 Creds to Sal"), when nothing in the
 * mission gave that money first: a first mission asks it of a player who holds none, and later the player may
 * have spent it, so the story would wait on a purse nobody promised. (Models write it when they mean a parcel
 * and have no item for one.) The stage becomes a talk with that person, which is what the hand-over was for.
 * A mission that gives the money in an earlier stage (carry the ransom) keeps its hand-over.
 * Pure; returns the same spec when nothing matches.
 */
export function moneyHandOvers(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  const cur = spec.progression.currency;
  if (!spec.open || !cur) return { spec, changes: [] };
  const gives = (acts: readonly Action[] | undefined, n: number) =>
    (acts ?? []).some((a) => a.do === "give_money" || (a.do === "give_item" && a.ref === cur && Math.max(1, a.n) >= n));
  const hits: { q: number; st: number }[] = [];
  spec.quests.forEach((q, qi) => {
    if (!q.mission) return;
    let given = false;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type === "deliver" && o.ref === cur && !given && !gives(st.begin, o.n) && spec.npcs.some((n) => n.id === o.to)) hits.push({ q: qi, st: si });
      given ||= gives(st.begin, 1) || gives(st.then, 1);
    });
  });
  if (!hits.length) return { spec, changes: [] };
  const out = structuredClone(spec);
  const changes: string[] = [];
  for (const h of hits) {
    const q = out.quests[h.q]!;
    const o = q.stages[h.st]!.objective;
    const to = o.to;
    Object.assign(o, { type: "talk", ref: to, to: "", n: 1 });
    changes.push(`mission ${q.id} stage ${h.st + 1} asked the player to hand ${cur} to ${to} and gave none first: now a talk with ${to}`);
  }
  return { spec: out, changes };
}

/* ------------------------------------------------ one object, several uses */

/** Object types whose use counts again each time (a switch thrown again, a plate stepped on again). */
const REUSABLE = new Set(["switch", "pressure_plate"]);

/**
 * A stage that asks to use one object several times ("Light the 4 Moon Torches": activate moon_torch_a, 4) when
 * that object can be used once. The sim counts uses of the named object, so the stage would stop at 1 of 4 for
 * ever. What was meant is the object and its twins (same type and name in the same region and place): the stage
 * becomes one stage per twin, as many as were asked for, exist and fit in the quest; with no twin it asks for
 * one use. The stage's begin actions, timer and fail conditions stay on the first of them, its `then` actions go
 * to the last. Pure; returns the same spec when nothing matches.
 */
export function activateTwins(spec: GameSpec): { spec: GameSpec; changes: string[] } {
  if (!spec.open) return { spec, changes: [] };
  const byId = new Map(spec.objects.map((o) => [o.id, o] as const));
  const hit = (q: Quest) => q.stages.some((st) => st.objective.type === "activate" && st.objective.n > 1 && byId.has(st.objective.ref) && !REUSABLE.has(byId.get(st.objective.ref)!.type));
  if (!spec.quests.some(hit)) return { spec, changes: [] };
  const out = structuredClone(spec);
  const changes: string[] = [];
  for (const q of out.quests) {
    if (!hit(q)) continue;
    const stages: Quest["stages"] = [];
    q.stages.forEach((st, si) => {
      const o = st.objective;
      const first = o.type === "activate" && o.n > 1 ? byId.get(o.ref) : undefined;
      if (!first || REUSABLE.has(first.type)) return void stages.push(st);
      const twins = spec.objects.filter((x) => x.id !== first.id && x.type === first.type && x.name === first.name && x.region === first.region && x.at === first.at);
      // Room in the quest: the stages before and after this one stay.
      const room = Math.max(1, 8 - (q.stages.length - 1) - (stages.length - si));
      const ids = [first.id, ...twins.map((x) => x.id)].slice(0, Math.min(o.n, room));
      ids.forEach((id, k) => {
        const part: Quest["stages"][number] = { text: st.text, objective: { ...o, ref: id, n: 1 }, then: k === ids.length - 1 ? st.then : [] };
        if (k === 0 && st.begin) part.begin = st.begin;
        if (k === 0 && st.timer !== undefined) part.timer = st.timer;
        if (k === 0 && st.fail) part.fail = st.fail;
        stages.push(part);
      });
      changes.push(ids.length > 1
        ? `mission ${q.id} stage ${si + 1} asked to use ${first.id} ${o.n} times, and it can be used once: now ${ids.length} stages, one for each of ${ids.join(", ")}`
        : `mission ${q.id} stage ${si + 1} asked to use ${first.id} ${o.n} times, and it can be used once: it asks for one use`);
    });
    q.stages = stages;
  }
  return { spec: out, changes };
}

/* ----------------------------------------------------------- count unmet */

/** Sources that can give an item again and again, so any count is reachable. */
const ENDLESS = new Set<Source["type"]>(["enemy_drop", "shop", "recipe", "block", "scatter", "behavior", "reward", "item"]);

/** Copies the world can ever hand out, or Infinity when a source repeats. */
function finiteSupply(spec: GameSpec, sources: readonly Source[]): number {
  let n = 0;
  for (const s of sources) {
    if (ENDLESS.has(s.type)) return Infinity;
    if (s.type === "start") continue; // counted by the caller from player.items
    if (s.type === "action") {
      // A rule, a dialogue or a repeatable mission can run more than once.
      if (s.home.type !== "quest") return Infinity;
      const home = s.home;
      const q = spec.quests.find((x) => x.id === home.quest);
      if (q?.mission?.repeat) return Infinity;
      n += s.n;
    } else n += 1; // treasure, object, boss drop: one each
  }
  return n;
}

export function findCountsUnmet(spec: GameSpec): ConsistencyFinding[] {
  if (!spec.open) return [];
  const out: ConsistencyFinding[] = [];
  const model = buildModel(spec);
  const natural = naturalSupply(spec);
  const start = new Map<string, number>();
  for (const x of spec.player.items) start.set(x.item, (start.get(x.item) ?? 0) + x.n);
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    if (!o.ref) return;
    const path = `quests[${qi}].stages[${si}].objective.n`;
    if (o.type === "gather") {
      const row = natural.get(o.ref);
      // No natural source at all is open.stage_invalid's report.
      if (row && row.n < o.n) out.push({ code: "open.count_unmet", path, quest: q.id, stage: si, item: o.ref, need: o.n, have: row.n, estimate: true });
      return;
    }
    if (o.type !== "collect" && o.type !== "deliver") return;
    const sources = model.itemSources.get(o.ref) ?? [];
    if (!sources.length) return; // ref.* and the solver report items with no source
    let have = finiteSupply(spec, sources);
    if (have !== Infinity) have += start.get(o.ref) ?? 0;
    if (have < o.n) out.push({ code: "open.count_unmet", path, quest: q.id, stage: si, item: o.ref, need: o.n, have, estimate: false });
  }));
  return out;
}

/** Fix: ask for what exists (at least one). Gather counts keep a third of the estimate, the margin supply_short asks for. */
export function fixCountUnmet(_spec: GameSpec, f: Extract<ConsistencyFinding, { code: "open.count_unmet" }>): SpecFix {
  const n = Math.max(1, f.estimate ? Math.floor(f.have / 3) : f.have);
  return { path: f.path, op: "set", value: n, why: `Lower the count to ${n}, or add a source of ${f.item} (${f.estimate ? "raise the abundance of the blocks that drop it" : "a shop, an enemy drop, a recipe or a give_item action"}).` };
}

/* ---------------------------------------------------------- choice unset */

export function findChoicesUnset(spec: GameSpec): ConsistencyFinding[] {
  const setters = new Map<string, string[]>();
  forEachActionList(spec, (list, path) => list.forEach((a, ai) => {
    if (a.do === "set_flag" && a.ref) setters.set(a.ref, [...(setters.get(a.ref) ?? []), `${path}[${ai}]`]);
  }));
  const out: ConsistencyFinding[] = [];
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    if (st.objective.type !== "choice" || !st.objective.ref) return;
    const by = setters.get(st.objective.ref) ?? [];
    if (by.some((p) => /\.choices\[\d+\]\.do\[/.test(p))) return;
    out.push({ code: "open.choice_unset", path: `quests[${qi}].stages[${si}].objective.ref`, quest: q.id, stage: si, flag: st.objective.ref, setBy: by });
  }));
  return out;
}

/** Who the choice is made with: the stage's own talk partner before it, else the mission giver. */
function choiceNpc(spec: GameSpec, f: Extract<ConsistencyFinding, { code: "open.choice_unset" }>): string {
  const q = spec.quests.find((x) => x.id === f.quest);
  if (!q) return "";
  for (let i = f.stage - 1; i >= 0; i--) if (q.stages[i]!.objective.type === "talk") return q.stages[i]!.objective.ref;
  return q.mission?.giver ?? "";
}

/**
 * Fix: the first choice in the talking NPC's dialogue sets the flag. When that NPC has no
 * choice to give, the stage becomes "talk to them", which the player can always do.
 */
export function fixChoiceUnset(spec: GameSpec, f: Extract<ConsistencyFinding, { code: "open.choice_unset" }>): SpecFix {
  const npc = choiceNpc(spec, f);
  const dlg = spec.npcs.find((n) => n.id === npc)?.dialogue;
  const di = spec.dialogues.findIndex((d) => d.id === dlg);
  const d = spec.dialogues[di];
  if (d) {
    for (let ni = 0; ni < d.nodes.length; ni++) {
      if (d.nodes[ni]!.choices.length) {
        return { path: `dialogues[${di}].nodes[${ni}].choices[0].do`, op: "push", value: { do: "set_flag", ref: f.flag, n: 0, at: "", text: "" },
          why: `Add { do: "set_flag", ref: "${f.flag}" } to the first choice in ${npc}'s dialogue, so answering sets it.` };
      }
    }
  }
  const path = f.path.replace(/\.ref$/, "");
  return npc
    ? { path, op: "set", value: { type: "talk", ref: npc, to: "", n: 1 }, why: `${npc} offers no choice to set ${f.flag}: make the stage a talk with ${npc}, or give their dialogue a choice that sets it.` }
    : { path, op: "set", value: { type: "talk", ref: "", to: "", n: 1 }, why: `Give a dialogue choice that sets ${f.flag}, or make the stage a talk with the NPC it is about.` };
}

/* --------------------------------------------------------------- the pass */

export function consistencyFindings(spec: GameSpec): ConsistencyFinding[] {
  if (!spec.open) return [];
  return [...findDialoguePromises(spec), ...findDropTools(spec), ...findCountsUnmet(spec), ...findChoicesUnset(spec)];
}

/** The fix for any finding. */
export function fixFor(spec: GameSpec, f: ConsistencyFinding): SpecFix {
  switch (f.code) {
    case "open.dialogue_promise": return fixDialoguePromise(spec, f);
    case "open.drop_tool": return fixDropTool(spec, f);
    case "open.count_unmet": return fixCountUnmet(spec, f);
    case "open.choice_unset": return fixChoiceUnset(spec, f);
  }
}

/** A copy of the spec with the fix applied. Paths that do not resolve leave the copy unchanged. */
export function applyFix(spec: GameSpec, fix: SpecFix): GameSpec {
  const out = structuredClone(spec);
  const keys = fix.path.match(/[^.[\]]+/g) ?? [];
  if (!keys.length) return out;
  let cur: Record<string, unknown> | unknown[] = out as unknown as Record<string, unknown>;
  for (let i = 0; i < keys.length - 1; i++) {
    const next = (cur as Record<string, unknown>)[keys[i]!];
    if (next === null || typeof next !== "object") return out;
    cur = next as Record<string, unknown>;
  }
  const last = keys[keys.length - 1]!;
  const holder = cur as Record<string, unknown>;
  if (fix.op === "remove") {
    if (Array.isArray(cur)) cur.splice(Number(last), 1);
    else delete holder[last];
  } else if (fix.op === "push") {
    const arr = holder[last];
    if (Array.isArray(arr)) arr.push(structuredClone(fix.value));
  } else holder[last] = structuredClone(fix.value);
  return out;
}

const SEVERITY: Record<ConsistencyFinding["code"], (spec: GameSpec, f: ConsistencyFinding) => Severity> = {
  "open.dialogue_promise": () => "warn",
  "open.drop_tool": () => "error",
  "open.count_unmet": (spec, f) => {
    const q = spec.quests.find((x) => x.id === (f as { quest: string }).quest);
    return (f as { estimate: boolean }).estimate || !q || !storyish(q) ? "warn" : "error";
  },
  "open.choice_unset": (spec, f) => {
    const q = spec.quests.find((x) => x.id === (f as { quest: string }).quest);
    return (f as { setBy: string[] }).setBy.length || !q || !storyish(q) ? "warn" : "error";
  },
};

function message(spec: GameSpec, f: ConsistencyFinding): string {
  switch (f.code) {
    case "open.dialogue_promise": {
      const npc = spec.npcs.find((n) => n.id === f.npc)?.name ?? f.npc;
      const what = f.kind === "step" ? `promises a "${f.word}" step` : `names ${f.kind === "place" ? "the place" : "the item"} ${f.word}`;
      return `${npc}'s dialogue ${what}, but none of their missions (${f.quests.join(", ")}) has it; the player will look for something that never comes.`;
    }
    case "open.drop_tool":
      return `Block ${f.block} drops ${f.item}, a ${f.itemKind}; mining should give materials, not finished ${f.itemKind}s, or the tool ladder and its gates are skipped.`;
    case "open.count_unmet":
      return f.estimate
        ? `Mission ${f.quest} asks to gather ${f.need} ${f.item}, but only about ${f.have} grow in the world.`
        : `Mission ${f.quest} needs ${f.need} ${f.item}, but the world only ever holds ${f.have} and nothing gives more.`;
    case "open.choice_unset":
      return f.setBy.length
        ? `Mission ${f.quest} waits for the choice ${f.flag}, which only ${f.setBy[0]} sets, not a dialogue choice; the player is never asked.`
        : `Mission ${f.quest} waits for the choice ${f.flag}, but nothing sets that flag, so the stage never finishes.`;
  }
}

/** Reports every finding with its fix as the hint. Open worlds only. */
export function checkConsistency(ctx: Ctx): void {
  const spec = ctx.spec;
  for (const f of consistencyFindings(spec)) ctx.add(f.code, f.path, message(spec, f), fixFor(spec, f).why, SEVERITY[f.code](spec, f));
}
