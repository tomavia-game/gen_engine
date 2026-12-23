import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { TEXT_DENSITIES, TEXT_LIMITS, TEXT_VOICES, parseSpec, wordCount, type GameSpec, type TextStyle } from "@gen/spec";
import { voiceBlock } from "@gen/design";
import { plainTextIssues, textKinds, type KindedText } from "@gen/verify";
import { S, type Infer } from "../src/schema/builder";
import { stageSkills } from "../src/prompts/skills";
import { withContentPolicy } from "../src/prompts/mature";
import { CostMeter } from "../src/providers/cost";
import { createModels } from "../src/providers/router";
import { characterBriefing } from "../src/text/briefing";
import { enforcePlainText } from "../src/text/templates";
import { getText, keyForPath, pathForKey, setText } from "../src/text/keys";
import { realClock } from "../src/util/clock";
import { dumpText } from "./text-dump";

const SYSTEM = `You are the game's writer. The game is finished and plays well. Its words are being rewritten in one voice, and nothing else changes. You receive the game's names, what the screen already shows for each character's step, and every line with its key, its kind, its ceiling in words and who says it.
- Return every line you are given with its key exactly as given. An intro line, a quest description, an item line or an act's intro may be returned as "" when the screen already says everything it said. Every other line needs words.
- Never change what the game does: who gives which mission, what a step asks, what an item does, what a choice sets. Two choices in one conversation stay different enough to tell apart.
- A stage line is a verb and its target's exact name. A title is a name of a few words.
- A spoken line keeps one thing the old line held that the screen cannot show (the reason, the price, the stake, what the speaker thinks of the player) and drops the rest. When the old line held none, write one from the game's own facts or return "".
- Lines differ in shape. No speaker opens two lines with the same two words, and no opening is used three times in the game. A line that starts "I can", "I will" or "I am still waiting" is a line nobody says: start from the thing (the horse, the rent, the bridge).
- A boss's phase line gives away the attack in a few words, as a threat ("Cane's coming round."), never as a description of what the boss can do.
- An item line says what it does in play in a few words ("Heals.", "Opens the bridge gate."). Return "" when the name already says it.
- A quest description is the reason or the pay, never the steps. Descriptions do not share one pattern.
- Use only names from the list, spelled exactly. Never names of existing games, characters or franchises.

${stageSkills("text_repair")}`;

const FIX_SYSTEM = `You are the game's writer, on a second pass. Some lines of the game still break the voice. Each is listed with what is wrong. Write each one again so the problem is gone, inside its ceiling in words, in the voice given. An intro line, a quest description or an item line may also become "". Change nothing else about the game. Use only the game's own names, spelled exactly.`;

const schema = () => S.obj({ rewrites: S.arr(S.obj({ key: S.str("The line's key, exactly as given."), text: S.str("The whole new line, or \"\".") })) });
type Out = Infer<ReturnType<typeof schema>>;

function names(spec: GameSpec): string {
  const rows: string[] = [`player: ${spec.player.name}`];
  const groups: [string, { id: string; name: string }[]][] = [
    ["person", spec.npcs], ["boss", spec.bosses], ["enemy", spec.enemies], ["item", spec.items], ["weapon", spec.weapons], ["place", spec.regions],
    ["vehicle", spec.vehicles ?? []], ["faction", spec.factions ?? []],
  ];
  for (const [k, list] of groups) for (const x of list) rows.push(`${k}: ${x.name}`);
  for (const q of spec.quests) rows.push(`${q.mission ? "mission" : "quest"}: ${q.title}`);
  return rows.join("\n");
}

const MAY_BE_EMPTY: ReadonlySet<string> = new Set(["intro", "questDesc", "item", "actIntro"]);

const GROUPS: [string, (l: KindedText) => boolean][] = [
  ["talk", (l) => /^(dialogues|npcs|peds|bosses|behaviors)\b/.test(l.path)],
  ["missions", (l) => /^quests\b/.test(l.path)],
  ["rest", () => true],
];

function limitOf(style: TextStyle, l: KindedText): number {
  return style.density === "full" ? 99 : TEXT_LIMITS[style.density].byKind[l.kind].words;
}

async function rewrite(base: GameSpec, style: TextStyle, env: Record<string, string | undefined>, meter: CostMeter, log: (s: string) => void): Promise<GameSpec> {
  const spec = structuredClone(base);
  spec.meta.text = style;
  const themes = spec.meta.themes ?? [];
  const models = withContentPolicy(createModels({ env, meter, clock: realClock, log }), { themes, mature: !!spec.meta.mature && themes.length > 0 });
  const lines = textKinds(spec).filter((l) => l.path !== "meta.title");
  const kindOf = new Map(lines.map((l) => [l.path, l.kind as string]));
  const taken = new Set<string>();
  const briefing = characterBriefing(spec);
  for (const [group, mine] of GROUPS) {
    const chunk = lines.filter((l) => !taken.has(l.path) && mine(l));
    chunk.forEach((l) => taken.add(l.path));
    if (!chunk.length) continue;
    const listed = chunk.map((l) => `${keyForPath(spec, l.path)} | ${l.kind} | ${limitOf(style, l)} | ${l.speaker ?? (l.spoken ? "someone" : "the game")} | ${l.text.replace(/\s+/g, " ")}`).join("\n");
    const user = [
      `Names:\n${names(spec)}`,
      briefing ? `What the screen shows for each character (never repeat it, never contradict it):\n${briefing}` : "",
      `Lines, each as key | kind | most words | who says it | current text:\n${listed}`,
      voiceBlock(style),
    ].filter(Boolean).join("\n\n");
    const out = await models.json<Out>({ role: "mid", label: `variant_${group}`, system: SYSTEM, user, schema: schema().json, schemaName: "variant_text", effort: "low", maxTokens: 24000, timeoutMs: 240_000 });
    let applied = 0;
    for (const r of out.rewrites ?? []) {
      const p = pathForKey(spec, r.key);
      if (!p || getText(spec, p) === undefined || typeof r.text !== "string") continue;
      if (!r.text.trim() && !MAY_BE_EMPTY.has(kindOf.get(p) ?? "")) continue;
      if (setText(spec, p, r.text.trim())) applied++;
    }
    log(`${style.voice}/${style.density} ${group}: ${chunk.length} lines offered, ${applied} rewritten`);
  }
  spec.text.intro = spec.text.intro.filter((l) => l.trim());
  enforcePlainText(spec);
  const kinds = new Map(textKinds(spec).map((l) => [l.path, l]));
  const wrong = new Map<string, string[]>();
  for (const i of plainTextIssues(spec)) {
    if (!kinds.has(i.path)) continue;
    wrong.set(i.path, [...(wrong.get(i.path) ?? []), i.message]);
  }
  if (wrong.size) {
    const listed = [...wrong].map(([p, why]) => {
      const l = kinds.get(p)!;
      return `${keyForPath(spec, p)} | ${l.kind} | ${limitOf(style, l)} | ${l.speaker ?? (l.spoken ? "someone" : "the game")} | ${l.text.replace(/\s+/g, " ")}\n  wrong: ${why.join(" ")}`;
    }).join("\n");
    const user = [`Names:\n${names(spec)}`, `Lines to write again, each as key | kind | most words | who says it | current text:\n${listed}`, voiceBlock(style)].filter(Boolean).join("\n\n");
    const out = await models.json<Out>({ role: "mid", label: "variant_fix", system: FIX_SYSTEM, user, schema: schema().json, schemaName: "variant_text", effort: "low", maxTokens: 12000, timeoutMs: 240_000 });
    let fixed = 0;
    for (const r of out.rewrites ?? []) {
      const p = pathForKey(spec, r.key);
      if (!p || !wrong.has(p) || typeof r.text !== "string") continue;
      if (!r.text.trim() && !MAY_BE_EMPTY.has(kinds.get(p)!.kind)) continue;
      if (setText(spec, p, r.text.trim())) fixed++;
    }
    log(`${style.voice}/${style.density} fix: ${wrong.size} lines flagged, ${fixed} written again`);
    spec.text.intro = spec.text.intro.filter((l) => l.trim());
    enforcePlainText(spec);
  }
  return parseSpec(spec);
}

function words(spec: GameSpec): number {
  return textKinds(spec).reduce((n, l) => n + wordCount(l.text), 0);
}

async function main() {
  const argv = process.argv.slice(2);
  const file = argv.find((a) => !a.startsWith("--"));
  const opt = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1]! : d; };
  if (!file) {
    console.error("usage: text-variants.ts <bundle.json> --out DIR [--styles plain/lean,plain/bare,gruff/lean,dry/lean] [--cap USD] [--set variants/<set> --keys c,d,e,f]");
    process.exit(2);
  }
  const outDir = path.resolve(opt("out", "out/text-variants"));
  const cap = Number(opt("cap", "15"));
  const styles = opt("styles", "plain/lean,plain/bare,gruff/lean,dry/lean").split(",").map((s) => {
    const [voice, density] = s.split("/");
    if (!(TEXT_VOICES as readonly string[]).includes(voice!) || !(TEXT_DENSITIES as readonly string[]).includes(density!)) throw new Error(`unknown style ${s}`);
    return { voice, density } as TextStyle;
  });
  const setDir = argv.includes("--set") ? path.resolve(opt("set", "")) : "";
  const keys = opt("keys", "c,d,e,f").split(",");
  mkdirSync(outDir, { recursive: true });
  const raw = JSON.parse(readFileSync(file, "utf8")) as { spec?: unknown; bundle?: { spec: unknown } };
  const base = parseSpec(raw.bundle?.spec ?? raw.spec ?? raw);
  const meter = new CostMeter();
  const log = (s: string) => console.log(s);
  writeFileSync(path.join(outDir, "control.txt"), dumpText(base));
  const report: Record<string, unknown>[] = [{ style: "control", words: words(base) }];
  for (const style of styles) {
    if (meter.usd >= cap) {
      log(`spending cap reached at $${meter.usd.toFixed(2)}; ${style.voice}/${style.density} not written`);
      break;
    }
    const name = `${style.voice}-${style.density}`;
    const spec = await rewrite(base, style, process.env, meter, log);
    const issues = plainTextIssues(spec);
    writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ ...raw, spec }));
    writeFileSync(path.join(outDir, `${name}.txt`), dumpText(spec));
    const key = keys[styles.indexOf(style)];
    if (setDir && key) writeFileSync(path.join(setDir, `${key}.json`), `${JSON.stringify(spec, null, 1)}\n`);
    report.push({ style: name, words: words(spec), issues: issues.map((i) => `${i.code} ${i.path}`), usd: Number(meter.usd.toFixed(3)) });
    log(`${name}: ${words(spec)} words, ${issues.length} text issues, $${meter.usd.toFixed(2)} so far`);
  }
  writeFileSync(path.join(outDir, "report.json"), JSON.stringify({ models: [...new Set(meter.calls.map((c) => c.model))], usd: Number(meter.usd.toFixed(3)), variants: report }, null, 2));
  log(`done: $${meter.usd.toFixed(2)} with ${[...new Set(meter.calls.map((c) => c.model))].join(", ")}`);
}

if (process.argv[1]?.endsWith("text-variants.ts")) void main();
