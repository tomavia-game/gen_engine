import type { GameBrief, GameSummary, GameTraces, SessionTrace } from "@gen/spec";
import type { BriefCatalog } from "./catalog";
import { IdWall } from "./clean";
import { sessionFacts, type SessionFacts } from "./facts";
import { FindingBuilder } from "./findings";
import { plain, plural, safeId, safeTime } from "./text";

export interface BriefInput {
  traces: GameTraces;
  summary: GameSummary | null;
  catalog: BriefCatalog | null;
}

export interface ChosenPlays {
  people: SessionTrace[];
  automated: SessionTrace[];
}

export function choosePlays(traces: GameTraces): ChosenPlays {
  const current = traces.sessions.filter((s) => s.gv >= traces.epoch && !s.probe);
  return { people: current.filter((s) => !s.auto), automated: current.filter((s) => s.auto) };
}

function qualityNotes(input: BriefInput, used: readonly SessionFacts[]): string[] {
  const { traces, summary, catalog } = input;
  const out: string[] = [];
  const older = traces.sessions.filter((s) => s.gv < traces.epoch && !s.probe).length;
  const probes = traces.sessions.filter((s) => s.probe).length;
  const gaps = used.filter((s) => s.missing > 0 || s.lost > 0).length;
  const cut = used.reduce((n, s) => n + s.cut, 0);
  const unended = used.filter((s) => s.end === "open").length;
  const unmeasured = used.filter((s) => !s.measured).length;
  if (gaps) out.push(`${plural(gaps, "session")} of ${used.length} ${gaps === 1 ? "has" : "have"} gaps in the data, so more may have happened than is shown.`);
  if (cut) out.push(`${plural(cut, "event")} of long plays were cut from the traces.`);
  if (unended) out.push(`${plural(unended, "session")} stopped sending without a goodbye; when exactly the play ended is not known.`);
  if (unmeasured) out.push(`${plural(unmeasured, "session")} came from a page without the newer measures (damage by source, vehicles, weapons, loading).`);
  if (older) out.push(`${plural(older, "session")} of earlier content of this game ${older === 1 ? "is" : "are"} left out.`);
  if (probes) out.push(`${plural(probes, "probe play")} left out.`);
  if (traces.rotated) out.push(`${plural(traces.rotated, "older session")} ${traces.rotated === 1 ? "is" : "are"} no longer kept as a trace; the pooled numbers in \`telemetry/games/\` still count them.`);
  if (!catalog) out.push("The game's bundle could not be read, so ids stand in place of names and spec paths are missing.");
  else if (!catalog.bot) out.push("The bundle holds no times of the simulated player, so nothing is compared with the bot.");
  if (!summary) out.push("The pooled numbers of this game could not be read, so the number of address-days is not known.");
  return out;
}

export function buildBrief(input: BriefInput): GameBrief {
  const { traces, summary, catalog } = input;
  const wall = new IdWall(catalog);
  const plays = choosePlays(traces);
  const automatedOnly = plays.people.length === 0 && plays.automated.length > 0;
  const facts = (automatedOnly ? plays.automated : plays.people).map((t) => sessionFacts(wall.trace(t)));
  const game = safeId(traces.game);
  return {
    v: 1, game, title: catalog ? plain(catalog.title) : game, version: traces.version, kind: traces.kind, generatedAt: safeTime(traces.generatedAt),
    sessions: plays.people.length, people: summary?.fared.people ?? 0, automated: plays.automated.length,
    wins: facts.filter((s) => s.won).length,
    findings: new FindingBuilder(game, facts, catalog, automatedOnly).build(),
    quality: qualityNotes(input, facts),
  };
}
