/**
 * Rewriting only what a revision request touches (docs/feedback/streams/e-revise.md,
 * step 3). Each area maps to authoring sections and keys; one mid-model call per section
 * (and per skeleton part, so each schema stays small for strict decoding) receives the
 * brief, the digest, the request, the earlier requests and the current entries of those
 * keys, and returns only what it changes or adds plus a list of ids to remove. Replies
 * are merged by id, so everything a reply leaves out stays exactly as it was.
 *
 * Area to sections and keys (regional / open world):
 *
 *   text      tables: goal, tagline, synopsis, intro, items, winText, loseText
 *             narrative: dialogues (+ barks in an open world)
 *             encounters: bosses (intro, defeat and phase lines)
 *             skeleton: quests / open: missions (titles, descriptions, stage lines)
 *             with `rename`, also brief: title, and skeleton: player, weapons, enemies,
 *             bosses, npcs, items, objects, regions (their names)
 *   enemies   skeleton: enemies, bosses, regions; encounters: bosses, regions
 *             (+ sandbox: factions in a city)
 *   items     skeleton: player, weapons, npcs, items, upgrades, objects; tables: items
 *             (+ crafting: recipes, tools, materials; sandbox: guns)
 *   missions  skeleton: quests, objects, win / open: missions; narrative: dialogues
 *   places    skeleton: regions, start, objects; encounters: regions; tables: regions
 *             (+ briefOpen: districts, places)
 *   look      tables: look, regions; skeleton: player, enemies, bosses, npcs, items,
 *             objects (look tags only)
 *   balance   no call: balance.ts applies it in code.
 *
 * The fleshed-out parts of an open world (docs/FLESHOUT.md), where the game has them:
 *
 *   enemies   wild: creatures (animals and fish)
 *   items     wild: foods (cooking), crops, rod, collectible; streets: armor, collectible
 *   missions  streets: jobs (side jobs), companions; wild: companions
 *   places    streets: properties (places to buy)
 *   text      streets / wild: notes (their text only); settings: peds (passer-by lines only);
 *             with `rename`, the names of creatures, jobs and properties
 *
 * A request whose areas are only text, balance and look never comes here: direct.ts edits the
 * spec itself. Here text rides along with a structural area.
 *
 * A request whose only areas are text (and balance) is text-only: its replies may change
 * names and player-facing wording, nothing else (TEXT_FIELDS, applied in code whatever
 * the model returns), and cannot add or remove entries. The `look` keys of the skeleton
 * are guarded the same way to look tags. A renamed thing is renamed everywhere its old
 * name appears in the game's text (`propagateRenames`), whichever part wrote it.
 */
import type { GameSpec, RevisionArea } from "@gen/spec";
import { OPEN_SKELETON_PARTS, SKELETON_PARTS, briefSchema, encountersSchema, narrativeSchema, skeletonSchema, tablesSchema } from "../authoring/schemas";
import { briefOpenSchema, craftingSchema, missionsSchema, sandboxSchema, type OpenSections } from "../authoring/open";
import { fullStreetsSchema, fullWildSchema } from "../authoring/flesh";
import { S } from "../schema/builder";
import { slug } from "../util/text";
import { pick, type JsonSchema } from "../schema/builder";
import { reviseSystem, reviseUser } from "../prompts/revise";
import { digest, timed, type Run, type Sections } from "../stages/context";
import { RefusalError } from "../util/retry";
import { budgetOf } from "../util/budget";

export type SectionId = "brief" | "skeleton" | "narrative" | "encounters" | "tables" | "briefOpen" | "sandbox" | "crafting" | "missions" | "streets" | "wild" | "settings";
const OPEN_IDS = new Set<SectionId>(["briefOpen", "sandbox", "crafting", "missions", "streets", "wild", "settings"]);

type Guard = "text" | "look";
export interface EditTarget {
  section: SectionId;
  keys: string[];
  /** Only these fields may change (TEXT_FIELDS, LOOK_FIELDS) and nothing is added or removed; unset: anything may change. */
  allow?: string[];
}

/** Fields a text-only edit may change. */
export const TEXT_FIELDS: readonly string[] = [
  "name", "title", "desc", "text", "intro", "defeat", "bark", "personality", "voice", "wants", "role",
  "goal", "tagline", "synopsis", "winText", "loseText", "titleCard", "fantasy", "purpose", "concept",
];
/** Fields a look edit of the skeleton may change. */
export const LOOK_FIELDS: readonly string[] = ["lookTags", "palette"];
const ALLOWED: Record<Guard, readonly string[]> = { text: TEXT_FIELDS, look: LOOK_FIELDS };

const TABLE_TEXT = ["goal", "tagline", "synopsis", "intro", "items", "winText", "loseText"];

/** The sections and keys a set of areas touches, merged; a text-only request guards its targets to text fields. */
export function targetsFor(areas: readonly RevisionArea[], o: { open: OpenSections | undefined; rename: boolean }): EditTarget[] {
  const open = !!o.open;
  const city = !!o.open?.sandbox;
  const crafts = !!o.open?.crafting;
  const textOnly = areas.every((a) => a === "text" || a === "balance");
  const out: EditTarget[] = [];
  const add = (section: SectionId, keys: string[], guard?: Guard) => out.push({ section, keys, ...(guard ? { allow: [...ALLOWED[guard]] } : {}) });
  const only = (section: SectionId, keys: string[], fields: string[]) => out.push({ section, keys, allow: fields });
  const st = o.open?.streets ?? null;
  const wd = o.open?.wild ?? null;
  /** The fleshed-out keys this game has (a list with entries, or a single value). */
  const has = (sec: Record<string, unknown> | null, k: string) => !!sec && sec[k] !== undefined && sec[k] !== null && !(Array.isArray(sec[k]) && !(sec[k] as unknown[]).length);
  const flesh = (section: "streets" | "wild", keys: string[], guard?: string[]) => {
    const sec = (section === "streets" ? st : wd) as Record<string, unknown> | null;
    const ks = keys.filter((k) => has(sec, k));
    if (!ks.length) return;
    if (guard) only(section, ks, guard);
    else add(section, ks);
  };
  for (const a of areas) {
    const tg: Guard | undefined = textOnly ? "text" : undefined;
    if (a === "text") {
      add("tables", TABLE_TEXT, tg);
      add("narrative", open ? ["dialogues", "barks"] : ["dialogues"], tg);
      add("encounters", ["bosses"], tg);
      if (open) add("missions", ["missions"], tg);
      else add("skeleton", ["quests"], tg);
      if (o.rename) {
        add("brief", ["title"], tg);
        add("skeleton", ["player", "weapons", "enemies", "bosses", "npcs", "items", "objects", "regions"], "text");
        flesh("wild", ["creatures"], ["name"]);
        flesh("streets", ["jobs", "properties"], ["name"]);
      }
      flesh("streets", ["notes"], ["text"]);
      flesh("wild", ["notes"], ["text"]);
      if ((o.open?.settings?.peds ?? []).length) only("settings", ["peds"], ["lines"]);
    } else if (a === "enemies") {
      add("skeleton", ["enemies", "bosses", "regions"]);
      add("encounters", ["bosses", "regions"]);
      if (city) add("sandbox", ["factions"]);
      flesh("wild", ["creatures"]);
    } else if (a === "items") {
      add("skeleton", ["player", "weapons", "npcs", "items", "upgrades", "objects"]);
      add("tables", ["items"]);
      if (crafts) add("crafting", ["recipes", "tools", "materials"]);
      if (city) add("sandbox", ["guns"]);
      flesh("wild", ["foods", "crops", "rod", "collectible"]);
      flesh("streets", ["armor", "collectible"]);
    } else if (a === "missions") {
      if (open) add("missions", ["missions"]);
      else add("skeleton", ["quests", "objects", "win"]);
      add("narrative", ["dialogues"]);
      flesh("streets", ["jobs", "companions"]);
      flesh("wild", ["companions"]);
    } else if (a === "places") {
      add("skeleton", ["regions", "start", "objects"]);
      add("encounters", ["regions"]);
      add("tables", ["regions"]);
      if (open) add("briefOpen", ["districts", "places"]);
      flesh("streets", ["properties"]);
    } else if (a === "look") {
      add("tables", ["look", "regions"]);
      add("skeleton", ["player", "enemies", "bosses", "npcs", "items", "objects"], "look");
    }
  }
  return mergeTargets(out);
}

/**
 * One target per section and set of allowed fields. Per key, an unguarded target wins
 * over a guarded one; guards of the same key are joined (a text and a look edit of the
 * same entries may change both kinds of fields).
 */
export function mergeTargets(ts: EditTarget[]): EditTarget[] {
  const free = new Map<SectionId, Set<string>>();
  for (const t of ts) if (!t.allow) t.keys.forEach((k) => (free.get(t.section) ?? free.set(t.section, new Set()).get(t.section)!).add(k));
  const guarded = new Map<SectionId, Map<string, Set<string>>>();
  for (const t of ts) {
    if (!t.allow) continue;
    const m = guarded.get(t.section) ?? guarded.set(t.section, new Map()).get(t.section)!;
    for (const k of t.keys) {
      if (free.get(t.section)?.has(k)) continue;
      const a = m.get(k) ?? m.set(k, new Set()).get(k)!;
      t.allow.forEach((f) => a.add(f));
    }
  }
  const out: EditTarget[] = [...free].map(([section, keys]) => ({ section, keys: [...keys] }));
  for (const [section, m] of guarded) {
    const byAllow = new Map<string, string[]>();
    for (const [k, a] of m) {
      const sig = [...a].sort().join(",");
      byAllow.set(sig, [...(byAllow.get(sig) ?? []), k]);
    }
    for (const [sig, keys] of byAllow) out.push({ section, keys, allow: sig.split(",") });
  }
  return out.filter((t) => t.keys.length);
}

/** The schema of a section for this game. */
function sectionSchema(run: Run, section: SectionId): JsonSchema {
  const open = !!run.open;
  switch (section) {
    case "brief": return briefSchema(run.axes.view, open).json;
    case "skeleton": return skeletonSchema(run.axes.view, open).json;
    case "narrative": return narrativeSchema(open).json;
    case "encounters": return encountersSchema(open).json;
    case "tables": return tablesSchema().json;
    case "briefOpen": return briefOpenSchema().json;
    case "sandbox": return sandboxSchema().json;
    case "crafting": return craftingSchema().json;
    case "missions": return missionsSchema().json;
    case "streets": return withIds(fullStreetsSchema().json);
    case "wild": return withIds(fullWildSchema().json);
    case "settings": return settingsSchema().json;
  }
}

/** The passer-by lines a compiled open world carries in its settings (compile/open/flesh/decompile.ts). */
const settingsSchema = () => S.obj({ peds: S.arr(S.obj({ id: S.str("passer-by id, exactly as given"), lines: S.arr(S.str("Small talk, under 90 chars, never an instruction.")), nerve: S.str() })) });

/**
 * A fleshed-out section's schema with an `id` on every entry, so a reply merges by id: some lists
 * have one from decompile (creatures, jobs, properties), the others get one for the edit (edit ids,
 * stripped again after the merge).
 */
function withIds(schema: JsonSchema): JsonSchema {
  const props: Record<string, JsonSchema> = {};
  for (const [k, v] of Object.entries(schema.properties ?? {})) {
    const item = v.type === "array" ? v.items : undefined;
    props[k] = item?.type === "object" && !item.properties?.id
      ? { ...v, items: { ...item, properties: { id: { type: "string", description: "The entry's id, exactly as given; a new lower_snake_case id for a new entry." }, ...item.properties }, required: ["id", ...(item.required ?? [])] } }
      : v;
  }
  return { ...schema, properties: props };
}

/** Fleshed-out lists whose entries have no id of their own: their edit id, from what names them. */
const EDIT_ID: Record<string, (x: Record<string, unknown>) => string> = {
  companions: (x) => String(x.npc ?? ""), foods: (x) => slug(x.name, "food"), crops: (x) => slug(x.block ?? x.name, "crop"),
  notes: (x) => slug(x.name, "note"), armor: (x) => slug(x.name, "armor"),
};

/** A fleshed-out section with an edit id on every entry that has none (undone by stripEditIds). */
function addEditIds(sec: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...sec };
  for (const [k, f] of Object.entries(EDIT_ID)) {
    const v = sec[k];
    if (Array.isArray(v)) out[k] = v.map((x) => (isObj(x) && !x.id ? { id: f(x), ...x } : x));
  }
  return out;
}

/** Remove the edit ids again from lists whose entries had none in `before`. */
function stripEditIds(sec: Record<string, unknown>, before: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...sec };
  for (const k of Object.keys(EDIT_ID)) {
    const was = before[k];
    if (!Array.isArray(out[k]) || (Array.isArray(was) && was.some((x) => isObj(x) && x.id))) continue;
    out[k] = (out[k] as unknown[]).map((x) => {
      if (!isObj(x)) return x;
      const { id: _id, ...rest } = x;
      return rest;
    });
  }
  return out;
}

/** The current value of a section. */
function sectionOf(s: Sections, id: SectionId): Record<string, unknown> | null {
  if (id === "settings") return (s.open?.settings ?? null) as Record<string, unknown> | null;
  if (OPEN_IDS.has(id)) return (s.open?.[id as "briefOpen"] ?? null) as Record<string, unknown> | null;
  return (s[id as "brief"] ?? null) as Record<string, unknown> | null;
}

function setSection(s: Sections, id: SectionId, v: Record<string, unknown>): void {
  if (OPEN_IDS.has(id)) (s.open as unknown as Record<string, unknown>)[id] = v;
  else (s as unknown as Record<string, unknown>)[id] = v;
}

/** One request per section, and per skeleton part. */
interface EditJob {
  section: SectionId;
  keys: string[];
  allow?: string[];
  label: string;
}

/** What an edit may change, for its prompt: anything, words and names, or look tags. */
const modeOf = (allow?: string[]): "free" | "text" | "look" => (!allow ? "free" : allow.includes("name") ? "text" : "look");

function jobsFor(run: Run, targets: EditTarget[]): EditJob[] {
  const parts = run.open ? OPEN_SKELETON_PARTS : SKELETON_PARTS;
  const jobs: EditJob[] = [];
  for (const t of targets) {
    if (t.section !== "skeleton") {
      jobs.push({ section: t.section, keys: t.keys, ...(t.allow ? { allow: t.allow } : {}), label: `revise_${t.section}${t.allow ? `_${modeOf(t.allow)}` : ""}` });
      continue;
    }
    for (const [name, keys] of Object.entries(parts)) {
      const mine = t.keys.filter((k) => (keys as readonly string[]).includes(k));
      if (mine.length) jobs.push({ section: "skeleton", keys: mine, ...(t.allow ? { allow: t.allow } : {}), label: `revise_skeleton_${name}${t.allow ? `_${modeOf(t.allow)}` : ""}` });
    }
  }
  return jobs;
}

export interface EditInput {
  request: string;
  earlier: string[];
  areas: RevisionArea[];
  rename: boolean;
  /** The game the sections were decompiled from (its digest goes to every call; removals look names up in it). */
  spec: GameSpec;
  /**
   * Ids of the things the request is about (triage). When set, each call gets those entries in full
   * and only an id and name listing of the rest, and a call with nothing concerned is skipped unless
   * the request adds something. Empty: every call gets its whole part, as before.
   */
  concerns?: string[];
  /** The request adds something new: a call that may add entries is made even with nothing concerned. */
  adds?: boolean;
  /**
   * The second attempt only (run.ts, again.ts): what the playtest found in the first rewrite, appended to the user
   * prompt of every call. Unset: the prompts are exactly those of a first attempt.
   */
  feedback?: string;
}

export interface EditResult {
  sections: Sections;
  /** Model calls made (and how many failed). */
  calls: number;
  failed: number;
  /** Labels of the calls that failed (after their retry). */
  failedLabels: string[];
  /** A provider refused a call: nothing is changed. */
  refused: boolean;
  removed: string[];
  /** Ids a reply asked to remove that its part does not hold (outside the request's areas): ignored. */
  ignored: string[];
  renamed: [string, string][];
  /** Labels of the calls, for logs and tests. */
  labels: string[];
  /** Characters of each call's user message, by label (prompt sizes). */
  sizes: Record<string, number>;
}

const EDIT_MS = 90_000;

/** Every id-like string an entry holds (its own id and what it refers to). */
function refsOf(x: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof x === "string") out.add(x);
  else if (Array.isArray(x)) x.forEach((y) => refsOf(y, out));
  else if (isObj(x)) Object.values(x).forEach((y) => refsOf(y, out));
  return out;
}

/** The id of a section entry (its merge key without the field name). */
const idOf = (x: unknown) => {
  const k = keyOf(x);
  return k ? k.slice(k.indexOf(":") + 1) : undefined;
};

/** A compact listing of the entries a call is not given: "id (name)". */
const listing = (xs: unknown[]) => xs.map((x) => {
  const id = idOf(x);
  const name = isObj(x) ? (x.name ?? x.title) : undefined;
  return id ? (typeof name === "string" && name ? `${id} (${name})` : id) : "";
}).filter(Boolean).join(", ");

/** Run the edit calls and merge their replies into a copy of the sections. */
export async function editSections(run: Run, current: Sections, input: EditInput): Promise<EditResult> {
  const targets = targetsFor(input.areas, { open: current.open, rename: input.rename });
  const jobs = jobsFor(run, targets).filter((j) => sectionOf(current, j.section));
  const next: Sections = structuredClone(current);
  const briefJson = JSON.stringify(current.brief);
  const dg = digest(input.spec);
  const timeout = run.deadline.callTimeout(Math.max(EDIT_MS, budgetOf(run).repairMs));
  // What the request concerns, with a character's conversation (its own id) along.
  const concerned = new Set(input.concerns ?? []);
  for (const n of input.spec.npcs) if (concerned.has(n.id) && n.dialogue) concerned.add(n.dialogue);
  const focus = concerned.size > 0;
  const removals = new Set<string>();
  const ignored: string[] = [];
  const failedLabels: string[] = [];
  const sizes: Record<string, number> = {};
  let refused = false;
  const replies: { job: EditJob; out: Record<string, unknown> }[] = [];
  const sent: EditJob[] = [];
  await Promise.all(jobs.map(async (job) => {
    const full = sectionSchema(run, job.section);
    const picked = pick(full, job.keys);
    if (!Object.keys(picked.properties ?? {}).length) return;
    const schema: JsonSchema = { ...picked, properties: { ...picked.properties, remove: { type: "array", items: { type: "string" }, description: job.allow ? "Always []." : "Ids of entries to delete; [] for none." } }, required: [...(picked.required ?? []), "remove"] };
    const raw = sectionOf(current, job.section)!;
    const cur = job.section === "streets" || job.section === "wild" ? addEditIds(raw) : raw;
    const keys = Object.keys(picked.properties!);
    const shown: Record<string, unknown> = {};
    const others: string[] = [];
    let any = false;
    for (const k of keys) {
      const v = cur[k] ?? (picked.properties![k]!.type === "array" ? [] : "");
      if (focus && Array.isArray(v) && v.length && v.every((x) => keyOf(x))) {
        const mine = v.filter((x) => [...refsOf(x)].some((r) => concerned.has(r)));
        const rest = v.filter((x) => !mine.includes(x));
        if (mine.length) any = true;
        shown[k] = mine;
        if (rest.length) others.push(`${k}: ${listing(rest)}`);
      } else shown[k] = v;
    }
    // Nothing this call holds is concerned: it is not made, unless it may add what the request adds.
    if (focus && !any && (job.allow || !input.adds)) return;
    sent.push(job);
    const user = reviseUser({ briefJson, digest: dg, request: input.request, earlier: input.earlier, part: `${job.section}: ${keys.join(", ")}`, currentJson: JSON.stringify(shown), ...(others.length ? { others: others.join("\n") } : {}), ...(input.feedback ? { feedback: input.feedback } : {}) });
    sizes[job.label] = user.length;
    try {
      const out = await timed(run, job.label, () =>
        run.models.json<Record<string, unknown>>({
          role: "mid", label: job.label, system: reviseSystem(run.axes.view, !!run.open, job.section, modeOf(job.allow)),
          user, schema, schemaName: job.label, effort: "low", maxTokens: 24000, timeoutMs: timeout,
        }),
      );
      replies.push({ job, out });
    } catch (err) {
      if (err instanceof RefusalError) refused = true;
      failedLabels.push(job.label);
      run.log(`[${job.label}] failed: ${String((err as Error).message).slice(0, 200)}`);
    }
  }));
  // Merge in a fixed order (the jobs' order), whatever order the replies arrived in.
  replies.sort((a, b) => jobs.indexOf(a.job) - jobs.indexOf(b.job));
  for (const { job, out } of replies) {
    const { remove, ...rest } = out as { remove?: unknown };
    const keys = job.keys.filter((k) => k in rest);
    const raw = sectionOf(next, job.section)!;
    const fleshy = job.section === "streets" || job.section === "wild";
    const sec = fleshy ? addEditIds(raw) : raw;
    const allowed = job.allow ? new Set(job.allow) : undefined;
    const merged = mergeReply(sec, Object.fromEntries(keys.map((k) => [k, (rest as Record<string, unknown>)[k]])), allowed);
    setSection(next, job.section, fleshy ? stripEditIds(merged, raw) : merged);
    if (job.allow || !Array.isArray(remove)) continue;
    // A removal is honoured only for an entry of this call's own part: a reply cannot remove a kind of thing
    // the request's areas do not cover (a missions edit dropping a region).
    // Entries this part owns by their own id: a boss's or region's row elsewhere (keyed `boss:`, `region:`) only refers to it.
    const own = new Set(job.keys.flatMap((k) => (Array.isArray(sec[k]) ? (sec[k] as unknown[]).filter((x) => keyOf(x)?.startsWith("id:")).map(idOf).filter((x): x is string => !!x) : [])));
    for (const id of remove) {
      if (typeof id !== "string" || !id.trim()) continue;
      if (own.has(id.trim())) removals.add(id.trim());
      else ignored.push(id.trim());
    }
  }
  if (ignored.length) run.log(`[revise] removals outside the request's areas ignored: ${ignored.join(", ")}`);
  const removed = applyRemovals(next, [...removals], input.spec);
  const renamed = propagateRenames(current, next);
  return { sections: next, calls: sent.length, failed: failedLabels.length, failedLabels, refused, removed, ignored, renamed, labels: sent.map((j) => j.label), sizes };
}

/* ------------------------------------------------------------------ merge */

const KEYS = ["id", "boss", "region", "landmark"] as const;

/** The merge key of a section entry: its id (or boss, region, landmark). */
export function keyOf(x: unknown): string | undefined {
  if (!x || typeof x !== "object" || Array.isArray(x)) return undefined;
  const r = x as Record<string, unknown>;
  for (const k of KEYS) if (typeof r[k] === "string" && r[k]) return `${k}:${r[k]}`;
  return undefined;
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/**
 * Merge a reply into a section. Lists of entries with ids are merged by id: a returned
 * entry replaces its original field by field (fields outside the reply's schema, such as
 * a mission's act, are kept), a new one is appended, and entries the reply leaves out are
 * kept. A keyless list (intro lines) is replaced when the reply has lines and kept when
 * it is empty. Single values are replaced. With `allowed`, only those fields change and
 * nothing is added (guardMerge).
 */
export function mergeReply(current: Record<string, unknown>, reply: Record<string, unknown>, allowed?: Set<string>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...current };
  for (const [k, v] of Object.entries(reply)) {
    const cur = current[k];
    if (allowed) {
      merged[k] = guardMerge(cur, v, allowed, k);
      continue;
    }
    if (Array.isArray(v) || Array.isArray(cur)) {
      const arr = Array.isArray(v) ? v : [];
      const old = Array.isArray(cur) ? cur : [];
      if (arr.length && arr.every((x) => keyOf(x)) && old.every((x) => keyOf(x))) {
        const byKey = new Map(arr.map((x) => [keyOf(x)!, x as Record<string, unknown>]));
        const out = old.map((x) => {
          const n = byKey.get(keyOf(x)!);
          return n ? { ...(x as Record<string, unknown>), ...n } : x;
        });
        for (const x of arr) if (!old.some((c) => keyOf(c) === keyOf(x))) out.push(x);
        merged[k] = out;
      } else merged[k] = arr.length ? arr : old;
    } else if (isObj(v) && isObj(cur)) merged[k] = { ...cur, ...v };
    else if (v !== undefined) merged[k] = v;
  }
  return merged;
}

/**
 * The old value with only `allowed` fields taken from the new one, recursively: entries
 * are matched by id (or by position when both lists are the same length and keyless);
 * nothing is added or removed, and an empty string never replaces text.
 */
export function guardMerge(old: unknown, next: unknown, allowed: Set<string>, key = ""): unknown {
  if (typeof old === "string") return allowed.has(key) && typeof next === "string" && next.trim() ? next : old;
  if (Array.isArray(old)) {
    if (!Array.isArray(next) || !next.length) return old;
    if (old.every((x) => keyOf(x)) && next.every((x) => keyOf(x))) {
      const byKey = new Map(next.map((x) => [keyOf(x)!, x]));
      return old.map((x) => (byKey.has(keyOf(x)!) ? guardMerge(x, byKey.get(keyOf(x)!), allowed, key) : x));
    }
    if (old.length !== next.length) return old;
    return old.map((x, i) => guardMerge(x, next[i], allowed, key));
  }
  if (isObj(old)) {
    if (!isObj(next)) return old;
    const out: Record<string, unknown> = { ...old };
    for (const k of Object.keys(old)) out[k] = guardMerge(old[k], next[k], allowed, k);
    return out;
  }
  return old;
}

/* --------------------------------------------------------------- removals */

/**
 * Remove entries by id from every section (an enemy's encounter rows, a region's
 * palette, an item's description go with it) and the brief's entries of the same name.
 * References elsewhere are cleaned by compile (compile/prune.ts). The player and the
 * start cannot be removed. Returns the ids actually removed.
 */
export function applyRemovals(s: Sections, ids: string[], spec: GameSpec): string[] {
  if (!ids.length) return [];
  const drop = new Set(ids.filter((id) => id !== "player"));
  const hit = new Set<string>();
  const names = new Set<string>();
  for (const t of [spec.enemies, spec.bosses, spec.items, spec.npcs, spec.regions, spec.weapons, spec.objects] as { id: string; name?: string }[][]) {
    for (const x of t) if (drop.has(x.id) && x.name) names.add(x.name);
  }
  const filterSection = (sec: Record<string, unknown> | null | undefined) => {
    if (!sec) return;
    for (const [k, v] of Object.entries(sec)) {
      if (!Array.isArray(v)) continue;
      sec[k] = v.filter((x) => {
        const key = keyOf(x);
        const id = key?.slice(key.indexOf(":") + 1);
        if (id && drop.has(id)) return hit.add(id), false;
        return true;
      });
    }
  };
  for (const id of ["skeleton", "narrative", "encounters", "tables"] as const) filterSection(s[id] as unknown as Record<string, unknown>);
  if (s.open) for (const id of ["briefOpen", "sandbox", "crafting", "missions"] as const) filterSection(s.open[id] as unknown as Record<string, unknown>);
  // The brief lists things by name.
  const b = s.brief as unknown as Record<string, unknown>;
  for (const k of ["enemies", "bosses", "items", "cast", "regions", "weapons"]) {
    const v = b[k];
    if (Array.isArray(v)) b[k] = v.filter((x) => !(isObj(x) && typeof x.name === "string" && names.has(x.name)));
  }
  // A region's boss slot and the player's start kit name ids directly.
  for (const r of s.skeleton.regions ?? []) if (r.boss && drop.has(r.boss)) r.boss = "";
  const p = s.skeleton.player as unknown as Record<string, unknown>;
  for (const k of ["startItems", "abilities"]) if (Array.isArray(p[k])) p[k] = (p[k] as unknown[]).filter((x) => !(typeof x === "string" && drop.has(x)));
  for (const k of ["primary", "secondary", "special"]) if (typeof p[k] === "string" && drop.has(p[k] as string)) p[k] = "";
  return [...hit];
}

/* ---------------------------------------------------------------- renames */

/** Keys whose strings are ids or vocabulary, never text. */
const ID_KEYS = new Set(["id", "ref", "to", "npc", "boss", "region", "enemy", "item", "giver", "at", "flag", "node", "next", "who", "minion", "faction", "quest", "behavior", "dialogue", "kind", "archetype", "layout", "biome", "type", "on", "do", "test", "op", "when", "station", "primary", "secondary", "special", "landmark"]);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Names changed between two versions of the sections: [old, new]. */
export function renamesOf(before: Sections, after: Sections): [string, string][] {
  const out = new Map<string, string>();
  const pair = (a: unknown, b: unknown) => {
    if (!isObj(a) || !isObj(b)) return;
    const o = a.name, n = b.name;
    if (typeof o === "string" && typeof n === "string" && o.trim().length >= 3 && n.trim() && o !== n) out.set(o, n);
  };
  pair(before.skeleton.player, after.skeleton.player);
  for (const k of ["weapons", "enemies", "bosses", "npcs", "items", "objects", "regions"] as const) {
    const old = (before.skeleton[k] ?? []) as unknown[];
    const now = (after.skeleton[k] ?? []) as unknown[];
    for (const x of old) pair(x, now.find((y) => keyOf(y) && keyOf(y) === keyOf(x)));
  }
  // Quest and mission titles are names too: the story settings of an open world and dialogue quote them.
  const titled = (s: Sections) => [...(s.skeleton.quests ?? []), ...(s.open?.missions?.missions ?? [])] as unknown as { id: string; title: string }[];
  for (const q of titled(before)) {
    const n = titled(after).find((x) => x.id === q.id);
    if (n && q.title.trim().length >= 3 && n.title.trim() && n.title !== q.title) out.set(q.title, n.title);
  }
  if (before.brief.title !== after.brief.title && before.brief.title.trim().length >= 3 && after.brief.title.trim()) out.set(before.brief.title, after.brief.title);
  return [...out];
}

/** Rename everywhere: every text string of every section that names an old name gets the new one. */
export function propagateRenames(before: Sections, after: Sections): [string, string][] {
  const pairs = renamesOf(before, after);
  if (!pairs.length) return pairs;
  const res = pairs.map(([o, n]) => [new RegExp(`(?<![\\w'])${escape(o)}(?![\\w'])`, "g"), n] as const);
  const walk = (x: unknown, key: string): unknown => {
    if (typeof x === "string") return ID_KEYS.has(key) ? x : res.reduce((s, [re, n]) => s.replace(re, n), x);
    if (Array.isArray(x)) return x.map((y) => walk(y, key));
    if (isObj(x)) {
      for (const k of Object.keys(x)) x[k] = walk(x[k], k);
      return x;
    }
    return x;
  };
  for (const k of ["brief", "skeleton", "narrative", "encounters", "tables"] as const) walk(after[k], "");
  // Every open-world part, the settings a compiled game carries (story acts and endings, notes) included.
  if (after.open) walk(after.open, "");
  if (after.textFixes) walk(after.textFixes, "");
  return pairs;
}
