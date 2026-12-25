import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseSpec, splitSentences, wordCount, type GameSpec } from "@gen/spec";
import { textKinds } from "@gen/verify";

const files = (p: string): string[] => (statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => (f === "node_modules" ? [] : files(path.join(p, f)))) : p.endsWith(".json") ? [p] : []);

function specOf(file: string): GameSpec | null {
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as { spec?: unknown; bundle?: { spec?: unknown }; meta?: unknown };
    return parseSpec(raw.bundle?.spec ?? raw.spec ?? raw);
  } catch {
    return null;
  }
}

const LITTLE = new Set(["the", "a", "an", "of", "and", "to", "in", "on", "at", "for", "with", "from", "your", "no", "out"]);

function titleShape(title: string): string {
  return title.split(/\s+/).map((w) => {
    const low = w.toLowerCase().replace(/[^a-z0-9']/g, "");
    if (LITTLE.has(low)) return low;
    if (/'s$/.test(low)) return "X's";
    if (/^\d+$/.test(low)) return "N";
    return "X";
  }).join(" ").replace(/X X( X)+/g, "X X+");
}

const first = (text: string, n: number) => text.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean).slice(0, n).join(" ");
const sentenceShape = (text: string) => splitSentences(text).map((s) => { const n = wordCount(s); return n <= 4 ? "tiny" : n <= 8 ? "short" : n <= 14 ? "mid" : "long"; }).join("+");

class Tally {
  private readonly rows = new Map<string, Set<string>>();
  add(key: string, game: string) {
    if (!key) return;
    const at = this.rows.get(key) ?? new Set<string>();
    at.add(game);
    this.rows.set(key, at);
  }
  top(n: number, min = 2): [string, number][] {
    return [...this.rows].map(([k, g]): [string, number] => [k, g.size]).filter(([, c]) => c >= min).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
  }
  get size() { return this.rows.size; }
  get shared() { return [...this.rows.values()].filter((g) => g.size > 1).length; }
}

function main() {
  const argv = process.argv.slice(2);
  const at = argv.indexOf("--json");
  const out = at >= 0 ? argv[at + 1] : undefined;
  const inputs = argv.filter((_, i) => at < 0 || (i !== at && i !== at + 1));
  if (!inputs.length) {
    console.error("usage: text-habits.ts <bundle or folder>... [--json FILE]");
    process.exit(2);
  }
  const games = new Map<string, GameSpec>();
  for (const f of inputs.flatMap(files)) {
    const spec = specOf(f);
    if (spec) games.set(`${spec.meta.title} (${spec.player.name})`, spec);
  }
  const given = new Tally(), family = new Tally(), places = new Tally(), titleWords = new Tally(), titles = new Tally(), shapes = new Tally(), openers = new Tally(), phrases = new Tally(), gameWords = new Tally();
  const sentences = new Map<string, number>();
  let spoken = 0, stings = 0, bothShort = 0, words = 0;
  for (const [game, spec] of games) {
    for (const w of spec.meta.title.split(/\s+/)) if (!LITTLE.has(w.toLowerCase())) gameWords.add(w.toLowerCase(), game);
    for (const p of [spec.player.name, ...spec.npcs.map((n) => n.name)]) {
      const parts = p.replace(/^(?:the|old|captain|sheriff|dr\.?|doctor|mr\.?|mrs\.?|ma|pa|uncle|auntie|aunt|grandma|granny|professor|sister|brother|father|mother|lady|lord|baron|sir|madame) /i, "").split(/\s+/);
      given.add(parts[0]!, game);
      if (parts.length > 1) family.add(parts[parts.length - 1]!, game);
    }
    for (const r of spec.regions) for (const n of [r.name, ...r.landmarks.map((l) => l.name)]) for (const w of n.split(/\s+/)) if (!LITTLE.has(w.toLowerCase())) places.add(w.toLowerCase().replace(/'s$/, ""), game);
    for (const q of spec.quests) {
      titles.add(titleShape(q.title), game);
      for (const w of q.title.split(/\s+/)) if (!LITTLE.has(w.toLowerCase())) titleWords.add(w.toLowerCase(), game);
    }
    for (const l of textKinds(spec)) {
      words += wordCount(l.text);
      if (!l.spoken || l.kind === "choice") continue;
      spoken++;
      openers.add(first(l.text, 3), game);
      const shape = sentenceShape(l.text);
      sentences.set(shape, (sentences.get(shape) ?? 0) + 1);
      shapes.add(shape, game);
      const parts = splitSentences(l.text).map(wordCount);
      if (parts.length > 1 && parts[parts.length - 1]! <= 4) stings++;
      if (parts.length > 1 && parts.every((n) => n <= 7)) bothShort++;
      const w = l.text.toLowerCase().replace(/[^a-z' ]+/g, " | ").split(/\s+/).filter(Boolean);
      for (let i = 0; i + 4 <= w.length; i++) {
        const four = w.slice(i, i + 4);
        if (!four.includes("|")) phrases.add(four.join(" "), game);
      }
    }
  }
  const pct = (n: number) => `${Math.round((100 * n) / Math.max(1, spoken))}%`;
  const report = {
    games: games.size, words, spoken,
    endsOnFourWordsOrFewer: pct(stings), allSentencesSevenWordsOrFewer: pct(bothShort),
    sentenceShapes: [...sentences].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => [k, pct(n)]),
    givenNames: { different: given.size, usedInSeveralGames: given.shared, top: given.top(40) },
    familyNames: { different: family.size, usedInSeveralGames: family.shared, top: family.top(30) },
    placeWords: places.top(40, 4), gameTitleWords: gameWords.top(20), questTitleShapes: titles.top(16), questTitleWords: titleWords.top(30, 4),
    lineOpeners: openers.top(40, 3), phrases: phrases.top(40, 3),
  };
  for (const [k, v] of Object.entries(report)) {
    if (Array.isArray(v)) console.log(`${k}: ${v.map(([a, n]) => `${a} ${n}`).join(" · ")}`);
    else if (typeof v === "object") console.log(`${k}: ${v.different} different, ${v.usedInSeveralGames} in more than one game: ${v.top.map(([a, n]) => `${a} ${n}`).join(" · ")}`);
    else console.log(`${k}: ${v}`);
  }
  if (out) writeFileSync(out, `${JSON.stringify(report, null, 1)}\n`);
}

main();
