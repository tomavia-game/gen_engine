/**
 * The figures the method page states, computed from the loaded index and run files so they cannot go
 * stale. Pure: the caller passes the index, a way to read a run and the gold set's agreement file;
 * nothing here touches the disk. Every field is optional where the data may lack it, and the text in
 * `method-text.ts` leaves a sentence out rather than print a number it does not have.
 */
import type { EvalIndex, EvalRun, IndexEntry, MetricDef, SuiteInfo } from "@gen/evals/record";
import { latestRuns, rankOn, unrankedRuns } from "./rank";
import { commonItemLabels } from "./suite";

/** `packages/evals/src/suites/match/gold/agreement.json`: how far the two labellers of the gold set agree. */
export interface Agreement {
  first: string;
  second: string;
  overall: { slots: number; overlap: number; kappa: number };
}

export interface RankGroup {
  rank: number;
  labels: string[];
}

export interface EditFacts {
  label: string;
  /** Edits the limb hint flagged, and edits in the run. */
  flagged: number;
  edits: number;
  /** `edit.usable` from the index when the run reports it: the share and the count behind it. */
  usable?: { mean: number; n: number };
  /** The "hurt" edits of the inkpot: how many, the judges' faithfulness range, how many passed the measured checks. */
  jarHurt?: { n: number; faithMin: number; faithMax: number; passed: number };
}

export interface GameFacts {
  label: string;
  shipped: number;
  of: number;
  /** Per view prompt ("side", "top"): shipped and run. */
  byItem: Record<string, { ok: number; of: number }>;
  /** Failed results, and how many of them the run file marks as caused by the engine (flag `cause: "engine"`). */
  failed: number;
  engineCaused: number;
}

export interface MethodFacts {
  /** Newest date among the latest runs, "14 December 2026". */
  date?: string;
  /** Models and line-ups with at least one run. */
  subjects: number;
  /** Subjects with at least one ranked latest run, by kind, as labels. */
  ranked: { image: string[]; text: string[]; lineup: string[] };
  /** Subjects with runs but no ranked number anywhere. */
  neverRanked: string[];
  image?: { sheets: number; edits: number; editModels: string[] };
  /** Earlier, unranked runs of the whole-games suite. */
  earlierGames?: { runs: number; games: number; openWorlds: number; lineups: string[] };
  games: GameFacts[];
  /** Labels of the games every compared line-up shipped: the items the shipped-only games columns are ranked on. */
  commonGames: string[];
  /** Judged readability of the drawing suite, as the board ranks it. */
  vectorBoard: RankGroup[];
  /** Ranked text models whose drawings were not all valid. */
  vectorNotAllValid: string[];
  /** Fewest sheets any ranked image model passed the library's checks on, of how many. */
  imageChecks?: { passed: number; of: number };
  styleFirst: string[];
  speed?: { fast: string; slow: string; ratio: number; fastUsd?: number; slowUsd?: number };
  edits: EditFacts[];
  /** True when the suite has a size check on edits (a metric `edit.…size…`). */
  editSizeCheck: boolean;
  picking?: { models: number; lo: number; hi: number; baseline?: number; allTie: boolean; metricLabel: string };
  agreement?: { overlap: number; kappa: number; slots: number; labellers: string };
}

const LONG_DATE = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const isEdit = (item: string) => item.startsWith("edit-");

/** The board's order as groups of tied labels: [[A, B, C], [D], [E, F, G]]. */
export function rankGroups(entries: IndexEntry[], metric: MetricDef): RankGroup[] {
  const out: RankGroup[] = [];
  for (const r of rankOn(entries, metric).ranked) {
    const g = out.find((x) => x.rank === r.rank) ?? (out.push({ rank: r.rank, labels: [] }), out[out.length - 1]!);
    g.labels.push(r.entry.subject.label);
  }
  return out;
}

const metricOf = (suite: SuiteInfo | undefined, pick: (m: MetricDef) => boolean) => suite?.metrics.find(pick);

export function methodFacts(index: EvalIndex, loadRun: (e: IndexEntry) => EvalRun, agreement?: Agreement): MethodFacts {
  const suite = (id: string) => index.suites.find((s) => s.id === id);
  const latest = latestRuns(index);
  const dates = latest.map((r) => r.date).sort();

  // Ranked: a latest run ranked on at least one ranked metric of its suite.
  const rankedIds = new Set<string>();
  for (const s of index.suites) {
    const off = new Set(unrankedRuns(index, s).map((u) => u.entry.id));
    for (const e of latestRuns(index, s.id)) if (!off.has(e.id) && s.metrics.some((m) => m.better !== "none" && e.summary[m.id])) rankedIds.add(e.id);
  }
  const rankedEntries = latest.filter((e) => rankedIds.has(e.id));
  const labelsOf = (kind: string) => [...new Set(rankedEntries.filter((e) => e.subject.kind === kind).map((e) => e.subject.label))];
  const rankedSubjects = new Set(rankedEntries.map((e) => e.subject.id));
  const neverRanked = [...new Map(index.runs.filter((r) => !rankedSubjects.has(r.subject.id)).map((r) => [r.subject.id, r.subject.label])).values()];

  // Image suite: sheets and edits, checks, style, speed, the edits.
  const img = suite("image-gen");
  const imgRanked = rankedEntries.filter((e) => e.suite === "image-gen");
  const imgRuns = imgRanked.map((e) => ({ e, run: loadRun(e) }));
  const image = img ? { sheets: img.items.filter((i) => !isEdit(i.id)).length, edits: img.items.filter((i) => isEdit(i.id)).length, editModels: imgRuns.filter((x) => x.run.items.some((i) => isEdit(i.item))).map((x) => x.e.subject.label) } : undefined;
  // The sheets' validity column: "Passes library checks".
  const checksId = metricOf(img, (m) => m.category === "validity" && m.scope !== "edits" && !m.id.startsWith("edit."))?.id ?? "checksPassed";
  let imageChecks: MethodFacts["imageChecks"];
  for (const { run } of imgRuns) {
    const sheets = run.items.filter((i) => !isEdit(i.item));
    if (!sheets.length) continue;
    const passed = sheets.filter((i) => i.metrics[checksId] === 1).length;
    if (!imageChecks || passed / sheets.length < imageChecks.passed / imageChecks.of) imageChecks = { passed, of: sheets.length };
  }
  const imgLatest = latestRuns(index, "image-gen");
  const style = metricOf(img, (m) => m.id === "judged.style") ?? metricOf(img, (m) => m.category === "judged");
  const styleFirst = style ? (rankGroups(imgLatest, style)[0]?.labels ?? []) : [];
  const speedMetric = metricOf(img, (m) => m.category === "speed_generation");
  const costMetric = metricOf(img, (m) => m.category === "cost");
  let speed: MethodFacts["speed"];
  if (speedMetric && styleFirst.length === 1) {
    const ranked = rankOn(imgLatest, speedMetric).ranked;
    const fast = ranked[0];
    const slow = ranked.find((r) => r.entry.subject.label === styleFirst[0]);
    if (fast && slow && fast !== slow && fast.stat.mean > 0) {
      speed = {
        fast: fast.entry.subject.label,
        slow: slow.entry.subject.label,
        ratio: slow.stat.mean / fast.stat.mean,
        ...(costMetric && fast.entry.summary[costMetric.id] ? { fastUsd: fast.entry.summary[costMetric.id]!.mean } : {}),
        ...(costMetric && slow.entry.summary[costMetric.id] ? { slowUsd: slow.entry.summary[costMetric.id]!.mean } : {}),
      };
    }
  }
  const edits: EditFacts[] = [];
  for (const { e, run } of imgRuns) {
    const its = run.items.filter((i) => isEdit(i.item));
    if (!its.length) continue;
    const jar = its.filter((i) => i.item === "edit-jar-hurt");
    const faith = jar.map((i) => i.judged?.faithfulness?.mean).filter((v): v is number => typeof v === "number");
    const usable = e.summary["edit.usable"];
    edits.push({
      label: e.subject.label,
      flagged: its.filter((i) => i.flags?.limbSuspect !== undefined).length,
      edits: its.length,
      ...(usable ? { usable: { mean: usable.mean, n: usable.n } } : {}),
      ...(jar.length && faith.length ? { jarHurt: { n: jar.length, faithMin: Math.min(...faith), faithMax: Math.max(...faith), passed: jar.filter((i) => i.metrics.checksPassed === 1 || i.metrics.editsPassed === 1).length } } : {}),
    });
  }
  const editSizeCheck = !!img?.metrics.some((m) => /^edit\..*size/i.test(m.id));

  // Drawing suite: the judged readability board, and who did not always draw valid SVG.
  const vec = suite("vector");
  const vecLatest = latestRuns(index, "vector");
  const readability = metricOf(vec, (m) => m.id === "judged.readability");
  const vectorBoard = readability ? rankGroups(vecLatest, readability) : [];
  const validity = metricOf(vec, (m) => m.category === "validity");
  const vectorNotAllValid = validity ? rankedEntries.filter((e) => e.suite === "vector" && e.summary[validity.id] && e.summary[validity.id]!.mean < 1).map((e) => e.subject.label) : [];

  // Picking suite: agreement with the labels both labellers accept.
  const match = suite("match");
  const both = metricOf(match, (m) => m.id === "goldAgreementBoth");
  let picking: MethodFacts["picking"];
  if (both) {
    const ranked = rankOn(latestRuns(index, "match"), both).ranked;
    if (ranked.length) {
      const means = ranked.map((r) => r.stat.mean);
      const base = ranked.map((r) => r.entry.summary.baselineAgreement?.mean).find((v) => v !== undefined);
      picking = { models: ranked.length, lo: Math.min(...means), hi: Math.max(...means), ...(base !== undefined ? { baseline: base } : {}), allTie: ranked.every((r) => r.rank === 1), metricLabel: both.label };
    }
  }
  let agreementFacts: MethodFacts["agreement"];
  if (agreement) {
    const subjects = index.runs.map((r) => r.subject);
    const name = (who: string) => {
      const ref = who.split(",")[0]!.trim();
      const model = ref.includes(":") ? ref.split(":")[1]! : ref;
      const hit = subjects.find((s) => s.models.model === model);
      return hit ? hit.label : ref === "agent" ? "an agent" : model;
    };
    agreementFacts = { overlap: agreement.overall.overlap, kappa: agreement.overall.kappa, slots: agreement.overall.slots, labellers: `${name(agreement.first)} and ${name(agreement.second)}` };
  }

  // Whole games: the ranked line-ups, and the earlier single runs.
  const games: GameFacts[] = [];
  for (const e of rankedEntries.filter((x) => x.suite === "games")) {
    const run = loadRun(e);
    const byItem: GameFacts["byItem"] = {};
    for (const i of run.items) {
      const b = (byItem[i.item] ??= { ok: 0, of: 0 });
      b.of++;
      if (i.ok) b.ok++;
    }
    const st = e.summary.shipped;
    const failedItems = run.items.filter((i) => !i.ok);
    games.push({ failed: failedItems.length, engineCaused: failedItems.filter((i) => i.flags?.cause === "engine").length, label: e.subject.label, shipped: st ? Math.round(st.mean * st.n) : run.items.filter((i) => i.ok).length, of: st ? st.n : run.items.length, byItem });
  }
  const gamesSuite = suite("games");
  const openIds = new Set(gamesSuite?.items.filter((i) => /^open world/i.test(i.label)).map((i) => i.id) ?? []);
  const earlier = index.runs.filter((r) => r.suite === "games" && !rankedIds.has(r.id) && !r.latest);
  const earlierItems = earlier.flatMap((r) => loadRun(r).items);
  const latestGames = latestRuns(index, "games");
  const commonGames = gamesSuite ? commonItemLabels(latestGames, (e) => loadRun(e).items, gamesSuite.items) : [];
  const earlierGames = earlier.length ? { runs: earlier.length, games: earlierItems.length, openWorlds: earlierItems.filter((i) => openIds.has(i.item)).length, lineups: [...new Set(earlier.map((r) => r.subject.label))] } : undefined;

  return {
    ...(dates.length ? { date: LONG_DATE(dates[dates.length - 1]!) } : {}),
    subjects: new Set(index.runs.map((r) => r.subject.id)).size,
    ranked: { image: labelsOf("image"), text: labelsOf("text"), lineup: labelsOf("lineup") },
    neverRanked,
    ...(image ? { image } : {}),
    ...(earlierGames ? { earlierGames } : {}),
    games,
    commonGames,
    vectorBoard,
    vectorNotAllValid,
    ...(imageChecks ? { imageChecks } : {}),
    styleFirst,
    ...(speed ? { speed } : {}),
    edits,
    editSizeCheck,
    ...(picking ? { picking } : {}),
    ...(agreementFacts ? { agreement: agreementFacts } : {}),
  };
}
