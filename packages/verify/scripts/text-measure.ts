import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { TICK_HZ, parseSpec, textTells, wordCount, type GameSpec, type SimEvent, type SimState, type TextDensity } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Director } from "../../runtime/src/ui/director";
import { goalText, introLines } from "../../runtime/src/ui/objectives";
import { runStatic } from "../src/static";
import { playFromStart } from "../src/dynamic/from-start";

export interface Shown {
  slot: string;
  text: string;
}

export interface Measure {
  game: string;
  density: TextDensity;
  seconds: number;
  titleWords: number;
  wordsRead: number;
  dialogueWords: number;
  hudWords: number;
  messages: number;
  perMinute: number;
  byKind: Record<string, number>;
  wordsPerMessage: number;
  maxAtOnce: number;
  meanAtOnce: number;
  repeats: number;
  alreadyShown: number;
  tells: number;
  offered: number;
  dropped: Record<string, number>;
  log: string[];
}

const MESSAGE_SLOTS = new Set(["card", "toast", "hint", "bark", "lesson", "call", "event"]);
const STOP = new Set(["the", "and", "then", "with", "from", "into", "for", "you", "your", "that", "this", "all"]);
const words = (t: string) => new Set(t.toLowerCase().replace(/\{[a-z_]+\}/g, " ").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 2 && !STOP.has(w)));

function restates(line: string, against: string[]): boolean {
  const a = words(line);
  if (a.size < 2) return false;
  return against.some((b) => {
    const bw = words(b);
    if (bw.size < 2) return false;
    let shared = 0;
    for (const w of a) if (bw.has(w)) shared++;
    return shared >= 0.7 * Math.min(a.size, bw.size);
  });
}

export function visible(spec: GameSpec, state: SimState, d: Director): Shown[] {
  const out: Shown[] = [];
  const add = (slot: string, text: string | undefined | null) => {
    const t = (text ?? "").trim();
    if (t) out.push({ slot, text: t });
  };
  if (state.mode === "dialogue" && state.dialogue) {
    add("dialogue", state.dialogue.text);
    for (const c of state.dialogue.choices ?? []) add("choice", typeof c === "string" ? c : (c as { text: string }).text);
    return out;
  }
  if (state.mode === "dead") {
    add("death", [state.deathTitle, state.deathText].filter(Boolean).join(" "));
    return out;
  }
  if (state.mode !== "playing") return out;
  const s = d.screen(state);
  const tracker = (t: NonNullable<typeof s.tracker>, slot: string) => {
    add(`${slot}.title`, t.title);
    add(`${slot}.line`, t.line);
    add(`${slot}.next`, t.next);
    add(`${slot}.why`, t.why);
    add(`${slot}.how`, t.how);
    add(`${slot}.then`, t.then);
  };
  if (s.tracker) tracker(s.tracker, "tracker");
  s.side.forEach((t, i) => tracker(t, `side${i}`));
  const q = s.tracker ? state.quests.find((x) => x.id === s.tracker!.quest) : undefined;
  for (const f of s.tracker?.fails ?? []) add("tracker.fail", f);
  if (s.card) {
    if (s.card.kind === "briefing") {
      add("card", `Your goal. ${goalText(spec)}`);
      add("card.first", state.guide?.instruction);
    } else add("card", [s.card.sub, s.card.title, s.card.body].filter(Boolean).join(". "));
  }
  for (const t of s.toasts) add("toast", [t.sub, t.title].filter(Boolean).join(": "));
  if (s.hint) add("hint", s.hint.title);
  if (s.bark) add("bark", s.bark.title);
  if (s.lesson) add("lesson", s.lesson.text);
  const o = state.open;
  if (o) {
    add("call", o.call ? `${o.call.name}: ${o.call.text}` : "");
    add("event", s.event ?? "");
    const noMission = !q;
    const jobs = o.markers?.some((m) => m.icon === "story" || m.icon === "finale" || m.icon === "side" || m.icon === "activity");
    if (noMission && jobs && (s.density === "full" || s.pulse)) add("tip", "Coloured markers on the map are jobs. To see them all, open the map.");
  }
  return out;
}

export function measure(spec: GameSpec, o: { seed?: number; seconds?: number; density?: TextDensity; human?: boolean } = {}): Measure {
  const cap = o.seconds ?? 300;
  const game = runStatic(spec, {}).spec;
  let ms = 0;
  const d = new Director({ spec: game, now: () => ms, ...(o.density ? { density: o.density } : {}) });
  const names = [
    ...game.npcs.map((n) => n.name), ...game.items.map((i) => i.name), ...game.regions.map((r) => r.name), ...game.enemies.map((e) => e.name),
    ...game.bosses.map((b) => b.name), ...game.quests.map((q) => q.title), ...game.regions.flatMap((r) => r.landmarks.map((l) => l.name)),
  ];
  const m: Measure = {
    game: game.meta.title, density: d.density, seconds: 0, titleWords: 0, wordsRead: 0, dialogueWords: 0, hudWords: 0, messages: 0, perMinute: 0,
    byKind: {}, wordsPerMessage: 0, maxAtOnce: 0, meanAtOnce: 0, repeats: 0, alreadyShown: 0, tells: 0, offered: 0, dropped: {}, log: [],
  };
  const title = [game.meta.title, game.meta.tagline, goalText(game), ...introLines(game, d.policy.introLines)];
  m.titleWords = title.reduce((n, t) => n + wordCount(t), 0);
  m.log.push(`[title] ${title.join(" | ")}`);
  let hudBefore = new Set<string>();
  let otherBefore = new Set<string>();
  const everShown = new Set<string>();
  let samples = 0;
  let sumAtOnce = 0;
  let messageWords = 0;
  let first = true;
  const every = Math.round(TICK_HZ / 10);
  const onTick = (state: SimState, events: SimEvent[]) => {
    ms = (state.tick / TICK_HZ) * 1000;
    if (first) {
      first = false;
      d.notices.observe({ mode: "intro", open: state.open });
    }
    d.step(state, events, ms);
    d.notices.tick();
    if (state.tick % every !== 0 && !events.length) return;
    const now = visible(game, state, d);
    const hud = state.mode === "playing";
    const before = hud ? hudBefore : otherBefore;
    const keys = new Set(now.map((x) => `${x.slot}|${x.text}`));
    const at = `${String(Math.floor(state.tick / TICK_HZ / 60)).padStart(2, "0")}:${String(Math.floor(state.tick / TICK_HZ) % 60).padStart(2, "0")}`;
    const trackerLines = now.filter((x) => x.slot.startsWith("tracker")).map((x) => x.text);
    for (const x of now) {
      const key = `${x.slot}|${x.text}`;
      if (before.has(key)) continue;
      const w = wordCount(x.text.replace(/\{[a-z_]+\}/g, "key"));
      m.wordsRead += w;
      if (x.slot === "dialogue" || x.slot === "choice") m.dialogueWords += w;
      else m.hudWords += w;
      m.log.push(`[${at}] ${x.slot}: ${x.text}`);
      const kind = x.slot.split(".")[0]!;
      if (!MESSAGE_SLOTS.has(kind) || x.slot.includes(".")) continue;
      m.messages++;
      messageWords += w;
      m.byKind[kind] = (m.byKind[kind] ?? 0) + 1;
      if (everShown.has(`${kind}|${x.text}`)) m.repeats++;
      everShown.add(`${kind}|${x.text}`);
      if (restates(x.text, [...trackerLines, goalText(game)]) || textTells(x.text, names).some((h) => h.tell === "screen" && !/\{[a-z_]+\}/.test(x.text))) m.alreadyShown++;
      m.tells += textTells(x.text, names).filter((h) => h.tell !== "screen").length;
    }
    if (hud) hudBefore = keys;
    else otherBefore = keys;
    if (hud) otherBefore = new Set();
    if (hud && state.tick % every === 0) {
      samples++;
      sumAtOnce += now.length;
      m.maxAtOnce = Math.max(m.maxAtOnce, now.length);
    }
  };
  const run = playFromStart(spec, { seconds: cap, ...(o.seed !== undefined ? { seed: o.seed } : {}), ...(o.human ? { human: true } : {}) }, onTick);
  const endTick = run.ticks;
  m.seconds = Math.round(Math.min(cap, endTick / TICK_HZ));
  const minutes = Math.max(1 / 60, m.seconds / 60);
  m.perMinute = Math.round((m.messages / minutes) * 10) / 10;
  m.wordsPerMessage = m.messages ? Math.round((messageWords / m.messages) * 10) / 10 : 0;
  m.meanAtOnce = samples ? Math.round((sumAtOnce / samples) * 10) / 10 : 0;
  m.offered = d.stats.offered;
  m.dropped = d.stats.dropped;
  return m;
}

function load(which: string): GameSpec {
  if (FIXTURES[which]) return FIXTURES[which]!;
  const j = JSON.parse(readFileSync(which, "utf8")) as { spec?: unknown; bundle?: { spec?: unknown } };
  return parseSpec(j.spec ?? j.bundle?.spec ?? j);
}

function main(): void {
  const args = process.argv.slice(2);
  const opt = (name: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const games = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1]!.startsWith("--") && !["--human"].includes(args[i - 1]!)));
  if (!games.length) throw new Error("usage: text-measure.ts <fixture|bundle.json>... [--density full,lean,bare|own] [--seconds 300] [--seed N] [--human] [--out DIR]");
  const densities = (opt("density") ?? "full,lean,bare").split(",") as (TextDensity | "own")[];
  const out = opt("out");
  if (out) mkdirSync(out, { recursive: true });
  const rows: Measure[] = [];
  for (const g of games) {
    const spec = load(g);
    for (const density of densities) {
      const r = measure(spec, { ...(density === "own" ? {} : { density }), seconds: Number(opt("seconds") ?? 300), human: args.includes("--human"), ...(opt("seed") ? { seed: Number(opt("seed")) } : {}) });
      rows.push(r);
      const name = path.basename(g).replace(/\.json$/, "");
      if (out) writeFileSync(path.join(out, `${name}.${density}.txt`), `${r.log.join("\n")}\n`);
      const { log: _log, ...numbers } = r;
      if (out) writeFileSync(path.join(out, `${name}.${density}.json`), `${JSON.stringify(numbers, null, 2)}\n`);
    }
  }
  const pad = (v: string | number, n: number) => String(v).padEnd(n);
  console.log(`${pad("game", 24)}${pad("density", 8)}${pad("sec", 5)}${pad("words", 7)}${pad("hud", 6)}${pad("talk", 6)}${pad("msgs", 6)}${pad("/min", 6)}${pad("w/msg", 7)}${pad("max", 5)}${pad("mean", 6)}${pad("repeat", 8)}${pad("shown", 7)}${pad("tells", 6)}kinds`);
  for (const r of rows) {
    console.log(`${pad(r.game.slice(0, 22), 24)}${pad(r.density, 8)}${pad(r.seconds, 5)}${pad(r.wordsRead + r.titleWords, 7)}${pad(r.hudWords, 6)}${pad(r.dialogueWords, 6)}${pad(r.messages, 6)}${pad(r.perMinute, 6)}${pad(r.wordsPerMessage, 7)}${pad(r.maxAtOnce, 5)}${pad(r.meanAtOnce, 6)}${pad(r.repeats, 8)}${pad(r.alreadyShown, 7)}${pad(r.tells, 6)}${Object.entries(r.byKind).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  }
}

if (process.argv[1] && process.argv[1].endsWith("text-measure.ts")) main();
