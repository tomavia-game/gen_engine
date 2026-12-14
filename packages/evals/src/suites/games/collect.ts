/**
 * One whole game's record turned into the suite's numbers. Pure: everything comes from the record
 * (what the pipeline reported) and from `Measured` (engine code run again on it, no models).
 * The `about` sentence of each metric in metrics.ts says what is counted; the code here is the definition.
 */
import { SLOW_OPEN_CHANGE } from "@gen/pipeline/stages/pace-plan";
import type { ItemOutcome } from "../../suite";
import type { Measured } from "./measure";
import type { GameRaw, RawCall, RawLadder } from "./raw";

/** The verify path in plain names (the site shows these). */
export type PathName = "first time" | "code repairs" | "model repair" | "simplified" | "spine" | "sure path" | "static only" | "failed";

/**
 * Maps the ladder's `path` (stages/repair.ts: first, code, model, simplified, last_resort, unplayed,
 * failed) and its steps to plain names. Regional "last_resort" is the spine step ("spine") or the
 * single-region sure path ("single"); an open world that reached the sure-path rung ("sure") is
 * reported as "sure path" even though the pipeline calls it "simplified".
 */
export function pathName(raw: Pick<GameRaw, "ok" | "repair">): PathName {
  const L = raw.repair?.ladder;
  if (!raw.ok || !L) return "failed";
  switch (L.path) {
    case "first": return "first time";
    case "code": return "code repairs";
    case "model": return "model repair";
    case "simplified": return L.steps.includes("sure") ? "sure path" : "simplified";
    case "last_resort": return L.steps.includes("single") ? "sure path" : "spine";
    case "unplayed": return "static only";
    default: return "failed";
  }
}

/** Blocking errors the ladder's first full run listed (it lists at most three: "first: 14.2s, playtests ..., fail: a | b | c"). */
export function firstRunErrors(L: RawLadder | undefined): string[] {
  const line = L?.runs.find((r) => r.startsWith("first:"));
  const at = line?.indexOf(", fail: ") ?? -1;
  if (!line || at < 0) return [];
  return line.slice(at + 8).split(" | ").map((x) => /^([a-z_]+(?:\.[a-z_]+)+)/.exec(x.trim())?.[1]).filter((x): x is string => !!x);
}

/** A cut or change line with its ids and numbers taken out, so the same kind of cut tallies together. */
export function cutKind(line: string): string {
  return line
    .replace(/"[^"]*"/g, "<name>")
    .replace(/\b[a-z0-9]+(?:_[a-z0-9]+)+\b/g, "<id>")
    .replace(/\b\d+(?:\.\d+)?\b/g, "N")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

const DEGRADED: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^(\w+) stage failed; code defaults used/, (m) => m[1]!],
  [/^open-world settings failed/, () => "open settings"],
  [/^open-world (\w+) part failed/, (m) => `open ${m[1]}`],
  [/^missions by act all failed/, () => "missions by act"],
  [/^missions of act (\d+) failed/, (m) => `missions of act ${m[1]}`],
  [/^story bible failed/, () => "story bible"],
  [/^brief extras failed/, () => "brief extras"],
  [/^skeleton (\w+) part failed/, (m) => `skeleton ${m[1]}`],
  [/^(brief|skeleton): written by the fallback model/, (m) => `${m[1]} by fallback model`],
  [/^asset matching model failed/, () => "asset matching"],
  [/^asset matching used offline search only/, () => "asset matching (behind schedule)"],
  [/^title card generation failed/, () => "title card"],
];

/** Pipeline stages that fell back to code defaults or a weaker path, by the notes the pipeline writes when they do. */
export function degradedStages(notes: string[]): string[] {
  const out: string[] = [];
  for (const n of notes) for (const [re, name] of DEGRADED) {
    const m = re.exec(n);
    if (m) {
      out.push(name(m));
      break;
    }
  }
  return out;
}

const SLIP_NOTE = /reply did not match the "[^"]+" schema|strict schema "[^"]+" rejected by .* at every level/;
const SLIP_CALL = /json|schema|parse|unexpected token|unterminated/i;
const TRUNCATED = /max_tokens|max_output_tokens|length|incomplete/;

/** Schema slips, corrective retries and failed calls, from the meter's calls and notes. */
export function callStats(calls: RawCall[], notes: string[]) {
  const failed = calls.filter((c) => !c.ok);
  const slips = notes.filter((n) => SLIP_NOTE.test(n)).length + failed.filter((c) => SLIP_CALL.test(c.note ?? "")).length;
  // A retry: the router asked again after a reply that did not match ("asked again"), or a failed call was followed by another call with the same label.
  const askedAgain = notes.filter((n) => /asked again/.test(n)).length;
  const reran = calls.filter((c, i) => !c.ok && calls.slice(i + 1).some((d) => d.label === c.label)).length;
  return {
    calls: calls.length,
    failedCalls: failed.length,
    schemaSlips: slips,
    retries: askedAgain + reran,
    truncatedCalls: calls.filter((c) => TRUNCATED.test(c.stop ?? "")).length,
    tokensOut: calls.reduce((s, c) => s + c.tokensOut, 0),
  };
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const tally = (xs: string[]) => {
  const t: Record<string, number> = {};
  for (const x of xs) t[x] = (t[x] ?? 0) + 1;
  return t;
};

/**
 * The parts of the "visual complexity" score, and the score: distinct art assets the bundle uses
 * (alternates included) + distinct decor slots in the built world + entity kinds (enemy, NPC and boss
 * types plus distinct object types) + decor per 1000 tiles, rounded. A plain sum of counts, each of
 * which grows when a game shows more different things; read the parts for the reasons.
 */
export function complexity(parts: { distinctAssets: number; distinctDecorSlots: number; entityKinds: number; decorPer1000Tiles: number }): number {
  return parts.distinctAssets + parts.distinctDecorSlots + parts.entityKinds + Math.round(parts.decorPer1000Tiles);
}

/**
 * World slots (ground and scenery) whose art came from similar games. The reuse note has no count for them, only
 * its line ("Used the same ground and scenery art for 56 parts of the world.", reference/reuse.ts), so it is read from there.
 */
export function reusedWorld(lines: string[]): number {
  for (const l of lines) {
    const m = /for (\d+) parts? of the world/.exec(l);
    if (m) return Number(m[1]);
  }
  return 0;
}

/** The note the pipeline writes when a slow text model's open world was made regional (run.ts); its creator line is SLOW_OPEN_CHANGE. */
const SLOW_OPEN_NOTE = /^open world \(\w*\) requested but the text model ran at /;

/**
 * The lines the build told the creator it changed (output.changes). Records that keep them (`raw.changes`)
 * are read as they are. Older records and smoke results kept only the notes, from which the list is exact:
 * output.changes is the slow-model line decided before the build (if any) followed by the repair's lines,
 * and the repair writes each of those as one note "changed: <line>" (stages/repair.ts, finishResult).
 */
export function changesOf(raw: Pick<GameRaw, "changes" | "notes">): string[] {
  if (raw.changes) return raw.changes;
  const notes = raw.notes ?? [];
  const upFront = notes.some((n) => SLOW_OPEN_NOTE.test(n)) ? [SLOW_OPEN_CHANGE] : [];
  return [...upFront, ...notes.filter((n) => n.startsWith("changed: ")).map((n) => n.slice("changed: ".length))];
}

export function collect(raw: GameRaw, m: Measured): ItemOutcome {
  const path = pathName(raw);
  const L = raw.repair?.ladder ?? raw.failure?.ladder;
  const notes = raw.notes ?? [];
  const metrics: Record<string, number> = {};
  const flags: Record<string, string> = { path };
  const tallies: Record<string, Record<string, number>> = {};

  // Validity, cost, time. Written on failures too, so the category means count every game.
  metrics.shipped = raw.ok ? 1 : 0;
  metrics.gameUsd = raw.usd;
  metrics.gameSeconds = raw.seconds;
  if (raw.pipelineSeconds !== undefined) metrics.pipelineSeconds = raw.pipelineSeconds;
  metrics.passedFirstTime = path === "first time" ? 1 : 0;

  // How verification went.
  if (L) {
    metrics.fullRuns = L.fullRuns;
    metrics.ladderSteps = L.steps.length;
  }
  if (raw.repair) {
    metrics.repairRounds = raw.repair.rounds;
    metrics.compileRepairs = raw.repair.compileRepairs.length;
  }

  // Bugs before repair: the game as written checked statically, plus what the first playtest run listed.
  const firstRun = firstRunErrors(L);
  if (m.before) {
    metrics.errorsBefore = m.before.errors + firstRun.length;
    metrics.warnsBefore = m.before.warns;
    flags.beforeBasis = m.before.basis;
  }
  if (L) metrics.firstRunErrors = firstRun.length;
  if (raw.ok && raw.issues) {
    metrics.errorsShipped = raw.issues.filter((i) => i.severity === "error" && !i.fixed).length;
    metrics.warnsShipped = raw.issues.filter((i) => i.severity === "warn" && !i.fixed).length;
  } else if (raw.ok && raw.verify) {
    metrics.errorsShipped = raw.verify.errors.length;
    metrics.warnsShipped = raw.verify.warns.filter((w) => !/\(fixed\)/.test(w)).length;
  }
  // A failed game ships nothing, so it has no issues left in what ships: the number stays unset
  // rather than 0 (which would make a line-up that fails look bug-free); "shipped" carries the failure.
  if (metrics.errorsShipped !== undefined) metrics.issuesShipped = metrics.errorsShipped + (metrics.warnsShipped ?? 0);
  // Issue codes: each issue of the static check of the game as written, then once each for a code the playtest
  // runs (or the failed ladder's last report) found that the static check did not.
  const codes = [...(m.before?.codes ?? [])];
  const later = [...firstRun, ...(L?.codes ?? []), ...(raw.failure?.issues ?? []).map((i) => i.split(" ")[0]!).filter((c) => /^[a-z_]+\./.test(c))];
  for (const c of new Set(later)) if (!codes.includes(c)) codes.push(c);
  if (codes.length) tallies.issues = tally(codes);

  // What the ladder cut, and what static degradation removed before it.
  const cut = [...(L?.cut ?? []), ...(raw.repair?.degraded ?? [])];
  metrics.cuts = cut.length;
  metrics.staticRemovals = raw.repair?.degraded.length ?? 0;
  if (cut.length) tallies.cuts = tally(cut.map(cutKind));
  // What the creator is told changed. A failed game ships nothing and tells nothing: unset, not 0 ("shipped" carries the failure).
  if (raw.ok) metrics.changesTold = changesOf(raw).length;
  const regionsAuthored = L?.authoredRegions || m.authored?.regions;
  if (regionsAuthored) metrics.regionsAuthored = regionsAuthored;
  if (raw.ok && raw.spec) {
    metrics.regionsKept = raw.spec.regions.length;
    if (regionsAuthored) metrics.regionsKeptShare = r3(Math.min(1, raw.spec.regions.length / regionsAuthored));
    if (raw.spec.open) {
      metrics.storyMissionsKept = raw.spec.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").length;
      if (m.authored) metrics.storyMissionsAuthored = m.authored.storyMissions;
    }
  }

  // Text.
  if (raw.text) {
    metrics.textIssuesBefore = raw.text.issuesBefore?.length ?? 0;
    metrics.textIssuesAfter = raw.text.issuesAfter?.length ?? 0;
    const c = raw.text.comprehension ?? [];
    if (c.length) metrics.comprehensionPassed = r3(c.filter((x) => x.pass).length / c.length);
  }

  // Model calls.
  const cs = callStats(raw.calls, raw.meterNotes);
  Object.assign(metrics, cs);

  // Stages that fell back.
  const degraded = degradedStages(notes);
  metrics.degradedStages = degraded.length;
  if (degraded.length) tallies.degraded = tally(degraded);

  // Art and the built world: only for a game that shipped.
  if (raw.ok && raw.spec) {
    // A smoke result keeps only slot counts; the suite's own records keep the bundle's slots.
    const slots = raw.bundleSlots;
    if (slots) {
      metrics.slotsResolved = Object.keys(slots).length;
      metrics.slotsGenerated = Object.values(slots).filter((s) => s.url).length;
      if (m.slotsNeeded) metrics.slotsMissing = m.slotsNeeded.filter((k) => !slots[k]).length;
      const assets = new Set<string>();
      for (const s of Object.values(slots)) for (const id of [s.asset, ...(s.alts ?? [])]) if (id) assets.add(id);
      metrics.distinctAssets = assets.size;
    } else if (raw.slots) {
      metrics.slotsResolved = raw.slots.resolved;
      metrics.slotsGenerated = raw.slots.generated;
    }
    const s = raw.spec;
    metrics.entityKinds = s.enemies.length + s.npcs.length + s.bosses.length + new Set(s.objects.map((o) => o.type)).size;
    if (m.world) {
      metrics.decorCount = m.world.decor;
      metrics.distinctDecorSlots = m.world.decorSlots;
      metrics.decorPer1000Tiles = m.world.tiles ? r3((m.world.decor * 1000) / m.world.tiles) : 0;
      // The score needs every part: a record without the bundle's slots (a smoke result) has none.
      if (metrics.distinctAssets !== undefined) {
        metrics.worldComplexity = complexity({ distinctAssets: metrics.distinctAssets, distinctDecorSlots: metrics.distinctDecorSlots, entityKinds: metrics.entityKinds, decorPer1000Tiles: metrics.decorPer1000Tiles });
      }
    }
    const cl = raw.verify?.checklist ?? [];
    if (cl.length) metrics.checklistPassed = r3(cl.filter((c) => c.pass).length / cl.length);
    flags.view = s.meta.view;
    if (s.open) flags.family = s.open.family;
  }
  if (typeof raw.axes?.genre === "string") flags.genre = raw.axes.genre;

  // References: what the run was given and what the pipeline says it reused (refs.ts, output.reuse).
  if (raw.references) {
    flags.references = raw.references.mode;
    metrics.refsLibrary = raw.references.library;
    metrics.referencesOffered = raw.references.offered;
    // A failed game returns no reuse note: it reports nothing here rather than a 0 that would read as "reused nothing".
    const r = raw.references.reuse;
    if (raw.ok) {
      metrics.reuseGames = r?.games ?? 0;
      metrics.reusedArt = r?.art ?? 0;
      metrics.reusedWorldArt = reusedWorld(r?.lines ?? []);
      metrics.reusedSprites = r?.sprites ?? 0;
      metrics.setupsOffered = r?.combinations ?? 0;
    }
  }
  if (raw.human) {
    metrics.humanOk = raw.human.verdict === "ok" ? 1 : 0;
    flags.humanVerdict = raw.human.verdict;
  }

  const changes = notes.filter((n) => /^(changed|simplified to make it playable|changed to make every mission playable): /.test(n));
  const head = raw.ok && raw.spec
    ? `${raw.spec.meta.title} (${raw.spec.meta.view}${raw.spec.open ? `, open ${raw.spec.open.family}` : ""}): ${raw.spec.regions.length}/${regionsAuthored ?? raw.spec.regions.length} regions, ${raw.spec.quests.length} quests, ${raw.spec.enemies.length} enemies, ${raw.spec.npcs.length} people, path ${path}`
    : `failed: ${raw.error ?? "unknown"}`;
  const excerpt = [head, ...changes.slice(0, 3).map((c) => c.slice(0, 200))].join("\n");

  return {
    ok: raw.ok,
    seconds: raw.seconds,
    usd: raw.usd,
    metrics,
    flags,
    ...(Object.keys(tallies).length ? { tallies } : {}),
    excerpt,
    ...(raw.ok ? {} : { error: raw.error ?? "failed" }),
  };
}
