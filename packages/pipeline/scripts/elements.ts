/**
 * Behaviour elements: written by SubQ Savant, proven by the engine (docs/ELEMENTS.md).
 *
 *   NODE_USE_ENV_PROXY=1 scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts generate [--batches 8] [--per 4] [--run NAME] [--from THEME_INDEX]
 *     asks Savant for candidates in small batches (one theme per batch), proves each and
 *     writes packages/pipeline/out/elements/<run>.json with every candidate and its verdict.
 *
 *   scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts write --runs NAME[,NAME...]
 *     gathers the candidates that passed, removes duplicates and the ones the reviewer dropped
 *     (scripts/elements.review.json), and writes the library
 *     (packages/design/src/elements/behaviors.gen.ts) and its ledger (behaviors.ledger.json).
 *
 *   NODE_USE_ENV_PROXY=1 scripts/heavy.sh pnpm --filter @gen/pipeline exec tsx scripts/elements.ts pick --games DIR[,DIR...] [--fixtures] [--times N]
 *     replays the pipeline's own encounters request (elements on) with Savant on stored games
 *     (a `gen --out` folder: debug.json sections and intake.json axes) and on the regional
 *     fixtures' briefs, compiles the answer with the stored sections, verifies the game with
 *     playtests, and reports which elements Savant picked and whether the game verified.
 *
 * Run by hand, never in tests or at request time. The model is the author; the engine and a
 * person decide what is kept. Spending is printed per call and in total.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ENEMY_ARCHETYPES, BehaviorStep, BehaviorTransition, available } from "@gen/spec";
import { GENRES, MINION_REF, findProtectedNames, type BehaviorElement } from "@gen/design";
import { createModels } from "../src/providers/router";
import { CostMeter } from "../src/providers/cost";
import { realClock } from "../src/util/clock";
import { S, validate, type Infer } from "../src/schema/builder";
import { slug } from "../src/util/text";
import { proveElement, type ElementProof } from "../src/elements/proof";
import { REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { behaviorElementById } from "@gen/design";
import type { Axes } from "../src/authoring/axes";
import { encountersSchema, type BriefOut, type EncountersOut } from "../src/authoring/schemas";
import { compile, type Authoring } from "../src/compile/compile";
import { decompile } from "../src/compile/decompile";
import { encountersElements } from "../src/elements/prompt";
import { encountersSystem, encountersUser } from "../src/prompts/stages";
import { idPlan } from "../src/stages/design";
import { runVerify } from "../src/adapters/verify";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const OUT = path.join(repo, "packages/pipeline/out/elements");
const LIB = path.join(repo, "packages/design/src/elements/behaviors.gen.ts");
const LEDGER = path.join(repo, "packages/design/src/elements/behaviors.ledger.json");
const REVIEW = path.join(here, "elements.review.json");

/* ------------------------------------------------------------------ schema */

const BANNED_DOS = new Set(["set_flag", "clear_flag", "give_item"]);
const BANNED_WHENS = new Set(["flag_set", "flag_clear"]);
const DOS = BehaviorStep.shape.do.options.filter((d) => !BANNED_DOS.has(d));
const WHENS = BehaviorTransition.shape.when.options.filter((w) => !BANNED_WHENS.has(w));
const ARCHETYPES = available(ENEMY_ARCHETYPES);

const stepSch = S.obj({ do: S.en(DOS), n: S.num(), text: S.str("only for say, else \"\"") });
const candidateSchema = S.obj({
  elements: S.arr(S.obj({
    id: S.str("snake_case"),
    title: S.str("2-4 plain words"),
    summary: S.str("1-2 plain sentences: what it does and how the player beats it"),
    archetypes: S.arr(S.en(ARCHETYPES)),
    views: S.arr(S.en(["side", "top"])),
    tags: S.arr(S.str()),
    states: S.arr(S.obj({
      id: S.str("snake_case"),
      enter: S.arr(stepSch),
      tick: S.arr(stepSch),
      every: S.num("seconds between tick runs"),
      transitions: S.arr(S.obj({ to: S.str("state id"), when: S.en(WHENS), n: S.num() })),
    })),
  })),
});
type Candidate = Infer<typeof candidateSchema>["elements"][number];

/* ------------------------------------------------------------------ prompt */

const SYSTEM = `You design enemy behaviours for a 2D action game engine. Each behaviour is a small state machine the engine layers on top of an enemy archetype. You write new behaviours that no archetype already covers; the engine then plays each one with a bot and keeps only those that work, are fair and can be beaten.

# Archetypes (what an enemy already does without a behaviour)
${ARCHETYPES.map((a) => `- ${a}: ${ENEMY_ARCHETYPES[a]!.desc}`).join("\n")}

A behaviour must add something none of these does on its own: a change of tactics, a weak moment, a reaction, a cycle the player can learn. Do not just restate an archetype (for example "walks back and forth", "shoots after a warning", "explodes near the player").

# How a behaviour runs
- The first state is where it starts. On entering a state its "enter" steps run once. While in the state its "tick" steps run every "every" seconds (the first time right after entering).
- Every frame the current state's transitions are checked in order and the first whose condition holds moves it to that state.
- Movement: a move step sets how the enemy moves until it leaves the state. Entering a state clears it, so in a state with no move step and no stop, the archetype moves the enemy as usual. That is how a behaviour layers on an archetype.
- Attacks (shoot_at_player, shoot_ring, explode) always show a warning first and the behaviour pauses until the attack lands. You cannot make an attack without a warning. Projectile speed and damage come from the engine.

# Steps ("do" and what "n" means; n is 0 for steps not listed with a range)
- move_toward_player: chase the player; n = speed relative to its normal speed, 0.3 to 1.6 (1 is normal).
- move_away_from_player: back away; n = speed, 0.3 to 1.6.
- move_home: walk back to where it started; n = speed, 0.3 to 1.6.
- stop: stand still.
- face_player: turn to face the player.
- shoot_at_player: after a warning, fire n aimed shots in a small fan; n = 1 to 3.
- shoot_ring: after a warning ring, fire n shots in every direction; n = 4 to 12.
- explode: after a warning circle of radius n tiles, explode; the enemy dies. n = 1 to 3.
- spawn_minion: call n small helper enemies (n = 1 or 2); at most 4 of its helpers are alive at once.
- say: show "text" on screen. Only in "enter" of a state the enemy enters once (never in a state it loops back to, or the line pops up every round), at most two in a behaviour, under 80 characters, plain words that tell the player what is happening or what to do ("It raises a shield. Wait for it to drop!").
- heal_self: restore n percent of its health; n = 5 to 30.
- become_invulnerable: a visible shield; hits do nothing. become_vulnerable: the shield drops.
- hide: turns invisible, harmless and unhittable. show: visible again.
- light_on: it glows, lighting n tiles around it (1 to 6). light_off: the glow goes out.
- emit_sparks: a burst of sparks (a visual cue, no damage).
- play_tell: a warning glow for n seconds (0.4 to 1.5) with no attack: a feint, or a cue that it is about to change.

# Conditions ("when" and what "n" means; n is 0 for conditions not listed with a range)
- player_near: the player is closer than n tiles (1.5 to 10).
- player_far: the player is farther than n tiles (3 to 16).
- timer: n seconds have passed since it entered this state (0.3 to 15).
- hp_below: its health is below n percent (5 to 95).
- hit: it took damage since the last frame.
- player_attacking: the player is swinging or has just fired.
- always: at once (only to pass through a state; never two states that send each other back and forth with always).
- minions_dead: every helper it called is dead (also true if it called none).
- in_light / in_dark: whether it stands in light, in a dark level. Only for behaviours meant for dark levels; tag them "dark".

# Rules
- It must stay beatable. While shielded or hidden, hits do nothing, so "hit" and "hp_below" cannot fire: every state that shields or hides must be left by timer, player_near, player_far or minions_dead, and the shield or hiding must end (become_vulnerable, show) in a later state. Never shield or hide for good.
- A state that attacks in "tick" uses "every" of at least 1.2 seconds. "every" is 0.3 to 10.
- 2 to 5 states with short snake_case ids, each with a clear role; every state reachable from the first; at most 6 steps in a list and 4 transitions per state. A final state with no transitions is fine when it is the enemy's last stand.
- text is "" on every step except say.
- archetypes: 1 to 4 archetypes it works well on top of. views: "side" (side view with gravity, like a platformer) and/or "top" (seen from above).
- tags: 2 to 5 lowercase words: genre ids it suits (${GENRES.filter((g) => !["city_sandbox", "survival_sandbox", "open_adventure"].includes(g)).join(", ")}) and words such as ambush, ranged, shield, swarm, guard, berserk, healer, trick, rhythm, dark.
- title: 2 to 4 plain words. summary: one or two plain sentences saying what the enemy does and how the player beats it, without numbers or engine words.
- Never use the name of an existing game, character or franchise anywhere.`;

const THEMES = [
  "hiding and ambush: enemies that conceal themselves and strike from cover, then become exposed",
  "ranged pressure: enemies that change their distance to the player while they shoot",
  "shields and openings: enemies that are protected until a weak moment the player can learn",
  "summoners and protectors: enemies that call small helpers and change once the helpers are gone",
  "low health: enemies that change tactics when badly hurt (flee, rage, heal, a last stand)",
  "rhythm: enemies with a learnable cycle of moves, rests and attacks",
  "light and darkness: enemies for dark levels that act differently in light and in shadow",
  "guarding: enemies that defend their spot, chase intruders and go back home",
  "reactions: enemies that respond when the player attacks or hits them (dodge, counter, feint)",
  "luring and tricks: enemies that bait the player with feints, false retreats or sudden bursts",
];

function userPrompt(theme: string, per: number, taken: string[]): string {
  return `Theme for this batch: ${theme}.

Write ${per} different behaviours on this theme. Make each one a distinct idea a player would remember and could describe in a sentence, and make the way to beat it clear from what the player sees.${taken.length ? `\n\nAlready written (do not repeat these ideas): ${taken.join("; ")}.` : ""}`;
}

/* -------------------------------------------------------------- conversion */

function toElement(c: Candidate): BehaviorElement {
  const id = slug(c.id, "element").slice(0, 48);
  const states = (c.states ?? []).map((s) => ({
    id: slug(s.id, "state"),
    // Mechanical normalisation only (as compile does): refs are the element's placeholder or empty, text only on say.
    enter: (s.enter ?? []).map((x) => ({ do: x.do, n: Number(x.n) || 0, ref: x.do === "spawn_minion" ? MINION_REF : "", text: x.do === "say" ? String(x.text ?? "") : "" })),
    tick: (s.tick ?? []).map((x) => ({ do: x.do, n: Number(x.n) || 0, ref: x.do === "spawn_minion" ? MINION_REF : "", text: x.do === "say" ? String(x.text ?? "") : "" })),
    every: Number(s.every) || 1,
    transitions: (s.transitions ?? []).map((t) => ({ to: slug(t.to, "state"), when: t.when, n: Number(t.n) || 0, ref: "" })),
  }));
  const spawns = states.some((s) => [...s.enter, ...s.tick].some((x) => x.do === "spawn_minion"));
  return {
    id, kind: "behavior", title: String(c.title ?? "").trim(), summary: String(c.summary ?? "").trim(),
    archetypes: [...new Set(c.archetypes ?? [])] as BehaviorElement["archetypes"],
    views: [...new Set(c.views ?? [])] as BehaviorElement["views"],
    tags: [...new Set((c.tags ?? []).map((t) => slug(t, "")).filter(Boolean))],
    needs: spawns ? ["minion"] : [],
    behavior: { id, states } as BehaviorElement["behavior"],
  };
}

/** Same state machine up to state names: the signature dedupe uses. */
function signature(e: BehaviorElement): string {
  const idx = new Map(e.behavior.states.map((s, i) => [s.id, `s${i}`]));
  return JSON.stringify(e.behavior.states.map((s) => ({ ...s, id: idx.get(s.id), transitions: s.transitions.map((t) => ({ ...t, to: idx.get(t.to) ?? t.to })) })));
}

/* ------------------------------------------------------------------- types */

interface CandidateRecord {
  batch: number;
  theme: string;
  raw: unknown;
  element: BehaviorElement | null;
  shape: string[];
  proof: Omit<ElementProof, "runs"> & { runs: Record<string, { pass: boolean; reasons: string[]; states: string[]; signals: string[]; kills: number; seconds: number[]; hits: Record<string, number> }> } | null;
  verdict: "pass" | "malformed" | "structural" | "sim";
}

interface RunFile {
  run: string;
  model: string;
  at: string;
  batches: { theme: string; asked: number; returned: number; ok: boolean; note?: string; usd: number; ms: number }[];
  candidates: CandidateRecord[];
  usd: number;
}

/* ---------------------------------------------------------------- generate */

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] ?? def : def;
}

async function generate() {
  if (process.env.NODE_USE_ENV_PROXY !== "1") console.warn("NODE_USE_ENV_PROXY is not 1: requests may not reach the proxy.");
  const batches = Number(arg("batches", "8"));
  const per = Number(arg("per", "4"));
  const from = Number(arg("from", "0"));
  const run = arg("run", `run_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`);
  const env = { ...process.env, MODEL_PRESET: "savant" } as Record<string, string | undefined>;
  const meter = new CostMeter();
  const models = createModels({ env, meter, clock: realClock, log: (l) => console.log(l) });
  const model = models.routing().mid ? `${models.routing().mid.provider}:${models.routing().mid.model}` : "?";
  await mkdir(OUT, { recursive: true });
  const out: RunFile = { run, model, at: new Date().toISOString(), batches: [], candidates: [], usd: 0 };
  const taken: string[] = [];
  const file = path.join(OUT, `${run}.json`);

  for (let b = 0; b < batches; b++) {
    const theme = THEMES[(from + b) % THEMES.length]!;
    const usd0 = meter.usd;
    const t0 = Date.now();
    let raw: { elements?: unknown[] } | null = null;
    let note: string | undefined;
    try {
      raw = await models.json<{ elements?: unknown[] }>({
        role: "mid", label: "elements", system: SYSTEM, user: userPrompt(theme, per, taken), schema: candidateSchema.json,
        schemaName: "behavior_elements", effort: "low", maxTokens: 16000, timeoutMs: 300_000,
      });
    } catch (err) {
      note = String((err as Error).message).slice(0, 200);
    }
    const list = Array.isArray(raw?.elements) ? raw!.elements : [];
    out.batches.push({ theme, asked: per, returned: list.length, ok: !!raw, note, usd: meter.usd - usd0, ms: Date.now() - t0 });
    console.log(`batch ${b + 1}/${batches} [${theme.split(":")[0]}]: ${list.length} returned in ${((Date.now() - t0) / 1000).toFixed(1)}s, $${(meter.usd - usd0).toFixed(4)}${note ? ` (${note})` : ""}`);
    for (const r of list) {
      const shape = validate({ elements: [r] }, candidateSchema.json);
      let element: BehaviorElement | null = null;
      try {
        element = toElement(r as Candidate);
      } catch (err) {
        shape.push(`could not read: ${String((err as Error).message)}`);
      }
      if (!element || !element.behavior.states.length) {
        out.candidates.push({ batch: b, theme, raw: r, element, shape, proof: null, verdict: "malformed" });
        continue;
      }
      if (element.title) taken.push(element.title);
      const p = proveElement(element);
      const runs = Object.fromEntries(Object.entries(p.runs).map(([k, v]) => [k, { pass: v.pass, reasons: v.reasons, states: v.states, signals: v.signals, kills: v.kills, seconds: v.seconds, hits: v.hits }]));
      const verdict = p.structural.length ? "structural" : p.pass ? "pass" : "sim";
      out.candidates.push({ batch: b, theme, raw: r, element, shape, proof: { ...p, runs }, verdict });
      const why = verdict === "structural" ? p.structural.slice(0, 2).join(" | ") : verdict === "sim" ? [...new Set(Object.values(p.runs).flatMap((x) => x.reasons))].slice(0, 2).join(" | ") : `${p.views.join("+")} on ${p.archetypes.join(", ")}`;
      console.log(`  ${verdict.padEnd(10)} ${element.id}: ${why}`);
    }
    out.usd = meter.usd;
    await writeFile(file, JSON.stringify(out, null, 1));
  }
  console.log(`\n${ledgerLine(out.candidates, per * batches)}\nspent $${meter.usd.toFixed(4)}; wrote ${path.relative(repo, file)}`);
}

function ledgerLine(cs: CandidateRecord[], asked: number): string {
  const n = (v: CandidateRecord["verdict"][]) => cs.filter((c) => v.includes(c.verdict)).length;
  return `asked ${asked}, returned ${cs.length}, structurally valid ${n(["sim", "pass"])}, passed the sim ${n(["pass"])}`;
}

/* ------------------------------------------------------------------- write */

interface Review {
  /** Element ids the reviewer removed, with why. */
  drop: Record<string, string>;
  /** Element ids the reviewer changed by hand, with what changed (the change itself is made in the run file). */
  edited?: Record<string, string>;
}

async function write() {
  const names = arg("runs", "").split(",").filter(Boolean);
  if (!names.length) throw new Error("--runs NAME[,NAME...] is required");
  const runs: RunFile[] = await Promise.all(names.map(async (n) => JSON.parse(await readFile(path.join(OUT, `${n}.json`), "utf8")) as RunFile));
  const review: Review = existsSync(REVIEW) ? JSON.parse(await readFile(REVIEW, "utf8")) : { drop: {} };
  const all = runs.flatMap((r) => r.candidates);
  const asked = runs.reduce((s, r) => s + r.batches.reduce((x, b) => x + b.asked, 0), 0);
  const passed = all.filter((c) => c.verdict === "pass" && c.element && c.proof);
  const kept: BehaviorElement[] = [];
  const seenIds = new Set<string>();
  const seenSig = new Set<string>();
  let dupes = 0;
  for (const c of passed) {
    // The proof's views and archetypes are what the element is offered for.
    const e: BehaviorElement = { ...c.element!, views: c.proof!.views, archetypes: c.proof!.archetypes };
    const sig = signature(e);
    if (seenIds.has(e.id) || seenSig.has(sig)) {
      dupes++;
      continue;
    }
    seenIds.add(e.id);
    seenSig.add(sig);
    kept.push(e);
  }
  const reviewed = kept.filter((e) => !(e.id in review.drop)).map((e) => (review.edited?.[e.id] ? { ...e, edited: true } : e));
  for (const e of reviewed) if (findProtectedNames(JSON.stringify(e)).length) throw new Error(`${e.id} names an existing game`);
  const reasons = (v: CandidateRecord["verdict"]) => {
    const counts: Record<string, number> = {};
    for (const c of all.filter((x) => x.verdict === v)) {
      const rs = v === "structural" ? c.proof!.structural.map((s) => s.replace(/^[^:]+: /, "").replace(/state "[^"]+"/g, "a state").replace(/"[^"]*"/g, "…").replace(/-> \S+/g, "->").split(":")[0]!) : [...new Set(Object.values(c.proof!.runs).flatMap((r) => r.reasons.map((x) => x.replace(/"[^"]*"/g, "…").replace(/\d+ of \d+/, "too few").replace(/^\d+ hit/, "hits"))))];
      for (const r of new Set(rs)) counts[r] = (counts[r] ?? 0) + 1;
    }
    return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8));
  };
  const ledger = {
    command: "pnpm --filter @gen/pipeline exec tsx scripts/elements.ts write --runs " + names.join(","),
    model: runs[0]!.model,
    runs: runs.map((r) => ({ run: r.run, at: r.at, batches: r.batches.length, usd: Math.round(r.usd * 10000) / 10000 })),
    asked,
    returned: all.length,
    malformed: all.filter((c) => c.verdict === "malformed").length,
    structurallyValid: all.filter((c) => c.verdict === "sim" || c.verdict === "pass").length,
    passedSim: passed.length,
    keptAfterDedupe: kept.length,
    duplicates: dupes,
    keptAfterReview: reviewed.length,
    handEdited: reviewed.filter((e) => e.edited).length,
    usd: Math.round(runs.reduce((s, r) => s + r.usd, 0) * 10000) / 10000,
    structuralReasons: reasons("structural"),
    simReasons: reasons("sim"),
    dropped: review.drop,
    edited: review.edited ?? {},
  };
  const body = `/**
 * GENERATED by \`pnpm --filter @gen/pipeline exec tsx scripts/elements.ts write --runs ${names.join(",")}\` (docs/ELEMENTS.md).
 * Behaviour elements written by SubQ Savant (${ledger.model}), proven by the engine and reviewed by hand.
 * Data only. Regenerate rather than edit; an element changed by hand carries \`edited: true\`.
 * The ledger of this library is behaviors.ledger.json.
 */
import type { BehaviorElement } from "./element";

export const BEHAVIOR_ELEMENTS: readonly BehaviorElement[] = ${JSON.stringify(reviewed, null, 2)};
`;
  await writeFile(LIB, body);
  await writeFile(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
  console.log(JSON.stringify({ ...ledger, structuralReasons: undefined, simReasons: undefined }, null, 1));
  console.log(`wrote ${path.relative(repo, LIB)} (${reviewed.length} elements) and ${path.relative(repo, LEDGER)}`);
}

/* -------------------------------------------------------------------- pick */

async function pick() {
  const games = arg("games", "").split(",").filter(Boolean);
  const times = Number(arg("times", "1"));
  type Game = { name: string; axes: Axes; sections: Omit<Authoring, "seed" | "axes" | "encounters"> };
  const list: Game[] = [];
  for (const dir of games) {
    const d = JSON.parse(await readFile(path.join(dir, "debug.json"), "utf8"));
    const i = JSON.parse(await readFile(path.join(dir, "intake.json"), "utf8"));
    list.push({ name: path.basename(dir), axes: i.state.axes, sections: { brief: d.sections.brief, skeleton: d.sections.skeleton, narrative: d.sections.narrative, tables: d.sections.tables } });
  }
  if (process.argv.includes("--fixtures")) {
    for (const [name, spec] of Object.entries(REGIONAL_FIXTURES)) {
      const d = decompile(spec);
      list.push({ name, axes: d.axes, sections: { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, tables: d.tables } });
    }
  }
  const env = { ...process.env, MODEL_PRESET: "savant" } as Record<string, string | undefined>;
  const meter = new CostMeter();
  const models = createModels({ env, meter, clock: realClock, log: (l) => console.log(l) });
  const rows: unknown[] = [];
  for (const g of list) {
    const brief = g.sections.brief as BriefOut;
    const context = encountersElements(g.axes, brief);
    const offered = [...context.matchAll(/^- ([a-z0-9_]+) \(/gm)].map((m) => m[1]!);
    for (let k = 0; k < times; k++) {
      const t0 = Date.now();
      let enc: EncountersOut | null = null;
      let note = "";
      try {
        // The pipeline's own encounters request (stages/fill.ts) with elements on.
        enc = await models.json<EncountersOut>({
          role: "mid", label: "encounters", system: encountersSystem(g.axes.view, false), ...(context ? { context } : {}), user: encountersUser(JSON.stringify(brief), idPlan(brief)),
          schema: encountersSchema(false).json, schemaName: "encounters", effort: "low", maxTokens: 12000, timeoutMs: 240_000,
        });
      } catch (err) {
        note = String((err as Error).message).slice(0, 160);
      }
      const written = (enc?.behaviors ?? []).map((b) => ({ id: b.id, enemy: b.enemy, states: (b.states ?? []).length }));
      const { spec, repairs } = compile({ seed: 7, axes: g.axes, ...g.sections, encounters: enc, elements: true });
      const used = spec.behaviors.map((b) => ({ id: b.id, on: spec.enemies.find((e) => e.behavior === b.id)?.id ?? "", library: !!behaviorElementById(b.id.replace(/_\d+$/, "")) }));
      const v = await runVerify(spec);
      const won = v.report.playtests.filter((p) => p.outcome === "won").length;
      const kept = v.spec.behaviors.length;
      const row = {
        game: g.name, try: k + 1, s: Math.round((Date.now() - t0) / 1000), offered, written, used, kept,
        dropped: repairs.filter((r) => /^behaviour /.test(r)), ok: v.report.ok, errors: v.report.issues.filter((x) => x.severity === "error" && !x.fixed).map((x) => `${x.code}: ${x.message}`.slice(0, 200)),
        playtests: `${won}/${v.report.playtests.length} won`, outcomes: v.report.playtests.map((p) => p.outcome + (p.stuck ? ` (${p.stuck.objective}: ${p.stuck.note})` : "")), note,
      };
      rows.push({ ...row, encounters: enc });
      console.log(JSON.stringify(row));
    }
  }
  await mkdir(OUT, { recursive: true });
  const file = path.join(OUT, `pick_${Date.now()}.json`);
  await writeFile(file, JSON.stringify({ rows, usd: meter.usd }, null, 1));
  console.log(`spent $${meter.usd.toFixed(4)}; wrote ${path.relative(repo, file)}`);
}

const mode = process.argv[2];
(mode === "generate" ? generate() : mode === "write" ? write() : mode === "pick" ? pick() : Promise.reject(new Error("usage: elements.ts generate|write|pick ..."))).catch((err) => {
  console.error(err);
  process.exit(1);
});
