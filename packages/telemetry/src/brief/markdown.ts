import type { BriefFinding, BriefIndex, BriefPlace, GameBrief } from "@gen/spec";
import { UNKNOWN, plural } from "./text";
import { BRIEF } from "./thresholds";

const SKILL = "How to go from this brief to a proved fix: `skills/play-data/SKILL.md`.";
const KIND_WORDS: Record<GameBrief["kind"], string> = { side: "side view", top: "top view", open_city: "open world, city", open_survival: "open world, survival" };
const CAUSE_WORDS: Record<BriefFinding["cause"]["where"], string> = { content: "this game's content (or the generator or pipeline that made it)", engine: "the engine", unclear: "unclear from the numbers" };
const cleanSite = (site: string | undefined) => (site && /^https?:\/\/[A-Za-z0-9.:[\]-]+$/.test(site.replace(/\/+$/, "")) ? site.replace(/\/+$/, "") : "");

function restsOn(b: GameBrief): string {
  if (b.sessions === 0 && b.automated > 0) {
    return `**Automated play only.** No person has played this version yet: everything here comes from ${plural(b.automated, "session")} of scripted play, so nothing is marked serious. ${b.wins} won.`;
  }
  const people = b.people > 0 ? ` from ${plural(b.people, "address-day")}; an address on a day stands in for a person` : "; how many people that is is not known";
  return `Rests on ${plural(b.sessions, "session")}${people}. ${b.wins} won.${b.automated ? ` ${plural(b.automated, "session")} of scripted play ${b.automated === 1 ? "is" : "are"} left out.` : ""}`;
}

function whereLines(p: BriefPlace): string[] {
  const out: string[] = [];
  if (p.quest !== undefined) out.push(`Quest \`${p.quest}\`, stage ${p.stage}${p.objective ? `, objective \`${p.objective}\`` : ""}${p.title ? `: '${p.title}'` : ""}${p.specPath ? ` (\`spec.${p.specPath}\`)` : ""}`);
  if (p.area !== undefined) out.push(`Area \`${p.area}\`${p.x !== undefined ? `, tile ${p.x},${p.y}` : ""}${p.region ? `, region \`${p.region}\`` : ""}`);
  else if (p.region) out.push(`Region \`${p.region}\``);
  if (p.guide) out.push(`The guide pointed at tile ${p.guide.x},${p.guide.y}${p.guide.area ? ` in \`${p.guide.area}\`` : ""}`);
  if (p.subject) out.push(`About \`${p.subject}\`${p.subjectPath ? ` (\`spec.${p.subjectPath}\`)` : ""}`);
  return out;
}

const bullets = (items: readonly string[]) => items.map((x) => `- ${x}`).join("\n");

function traceLine(b: GameBrief, f: BriefFinding): string {
  const shown = f.sessions.slice(0, 12);
  return `**Traces** (in \`telemetry/traces/${b.game}.json\`): ${shown.map((s) => `\`${s}\``).join(", ")}${f.sessions.length > shown.length ? ` and ${f.sessions.length - shown.length} more` : ""}`;
}

function findingSection(b: GameBrief, f: BriefFinding, n: number): string {
  const where = whereLines(f.place);
  return [
    `## ${n}. ${f.title}`,
    `${f.serious ? "**Serious.** " : ""}Finding \`${f.id}\`.`,
    `**Evidence**\n\n${bullets(f.evidence)}`,
    ...(where.length ? [`**Where**\n\n${bullets(where)}`] : []),
    `**Likely cause: ${CAUSE_WORDS[f.cause.where]}**\n\n${bullets(f.cause.why)}`,
    `**Read**\n\n${bullets(f.read)}`,
    f.repro.length ? `**Reproduce** (from the repository root)\n\n\`\`\`bash\n${f.repro.join("\n")}\n\`\`\`` : "**Reproduce**\n\nNo command: this needs a browser or a person, on the play page.",
    `**A fix must prove**\n\n${bullets(f.prove)}`,
    ...(f.sessions.length ? [traceLine(b, f)] : []),
  ].join("\n\n");
}

export function briefMarkdown(brief: GameBrief, opts: { site?: string } = {}): string {
  const site = cleanSite(opts.site);
  const page = brief.game === UNKNOWN ? "" : site ? `${site}/g/${brief.game}` : `\`/g/${brief.game}\` on the site`;
  const serious = brief.findings.filter((f) => f.serious).length;
  const head = [
    `# Play data: ${brief.title} (${brief.game})`,
    restsOn(brief),
    bullets([
      `Game \`${brief.game}\`, version ${brief.version}, ${KIND_WORDS[brief.kind]}`,
      ...(page ? [`Play page: ${page}`] : []),
      `Data of ${brief.generatedAt}`,
      `${plural(brief.findings.length, "finding")}, ${serious} serious, worst first`,
    ]),
    "Stages and spec paths count from 0. Tiles are `x,y` in the area's grid. A play is one browser session. The reproduce commands find the published game by its id; add `--bundle <bundle.json>`, `--data <local data folder>` or `--base <site>` to name another source.",
  ].join("\n\n");
  const tail = [
    ...(brief.quality.length ? [`## About the data\n\n${bullets(brief.quality)}`] : []),
    SKILL,
  ].join("\n\n");
  const parts: string[] = [];
  const room = BRIEF.maxChars - head.length - tail.length - 200;
  let used = 0;
  for (const f of brief.findings.slice(0, BRIEF.maxFindings)) {
    const text = findingSection(brief, f, parts.length + 1);
    if (used + text.length + 2 > room) break;
    used += text.length + 2;
    parts.push(text);
  }
  const more = brief.findings.length - parts.length;
  if (more > 0) parts.push(`${plural(more, "further finding")} ${more === 1 ? "is" : "are"} left out here; \`telemetry/briefs/${brief.game}.json\` holds them all.`);
  if (!brief.findings.length) parts.push("Nothing in these plays crossed a threshold.");
  return `${[head, ...parts, tail].join("\n\n")}\n`;
}

export function briefIndexMarkdown(index: BriefIndex): string {
  const rows = index.games.slice(0, BRIEF.maxIndexGames).map((g) =>
    `| [${g.title}](briefs/${g.game}.md) \`${g.game}\` | ${g.sessions} | ${g.serious} | ${g.findings} | ${g.worst ? `${g.worst.title} (\`${g.worst.id}\`)` : ""} |`);
  const across = index.across.map((a) => [
    `### \`${a.kind}\` on \`${a.subject}\`: ${a.hurt} of ${a.of} sessions in ${a.games.length} games`,
    a.note,
    `Games: ${a.games.map((g) => `[\`${g}\`](briefs/${g}.md)`).join(", ")}`,
    `Read:\n\n${bullets(a.read)}`,
  ].join("\n\n"));
  return `${[
    "# What play data says is wrong, across games",
    index.generatedAt ? `Data of ${index.generatedAt}. Written by the telemetry export; do not edit.` : "No play data yet. Written by the telemetry export; do not edit.",
    ...(across.length ? ["## Seen in more than one game: the engine first", ...across] : []),
    "## Games, worst first",
    rows.length ? ["| Game | Sessions | Serious | Findings | Worst |", "|---|---|---|---|---|", ...rows].join("\n") : "No game has a finding.",
    ...(index.games.length > rows.length ? [`${index.games.length - rows.length} more games are in \`briefs/index.json\`.`] : []),
    SKILL,
  ].join("\n\n")}\n`;
}
