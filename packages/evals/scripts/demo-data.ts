/**
 * Writes made-up but well-formed results for every suite, so the site's /evals pages can be built
 * and checked before real runs exist. Nothing it writes is a measurement: never commit its output.
 *
 *   pnpm exec tsx packages/evals/scripts/demo-data.ts /tmp/evals-demo [--samples <dir>]
 *
 * Writes `<out>/index.json` and `<out>/runs/<suite>/*.json`; samples (tiny WebP files) go to
 * `<dir>/demo/...` (default `<out>/samples/demo/...`) and are referenced as `/eval-samples/demo/...`,
 * so copying `<dir>/demo` to `apps/web/public/eval-samples/demo` makes them load in a local build.
 *
 * The values come from a fixed hash, so the output is the same every time. Everything passes
 * through `EvalRun.parse` and `EvalIndex.parse`, so it is valid by construction.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { EvalIndex, EvalRun, SCHEMA_VERSION, type EvalItem, type Judged, type MetricDef, type Stat, type SuiteId, type SuiteInfo } from "../src/record";
import { COMMON_METRICS } from "../src/catalogue";
import { buildIndex, runFile } from "../src/store";
import { judged as judgedOf, summariseWith } from "../src/summary";
import { SUBJECTS, type SubjectDef } from "../src/subjects";
import type { Suite } from "../src/suite";

const args = process.argv.slice(2);
const out = path.resolve(args[0] ?? "/tmp/evals-demo");
const si = args.indexOf("--samples");
const sampleRoot = path.resolve(si >= 0 && args[si + 1] ? args[si + 1]! : path.join(out, "samples"));

// ------------------------------------------------------------------ deterministic noise

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}
const between = (key: string, lo: number, hi: number) => lo + (hi - lo) * hash(key);
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

// ------------------------------------------------------------------ suites

const m = (id: string, label: string, unit: MetricDef["unit"], better: MetricDef["better"], about: string, extra: Partial<MetricDef> = {}): MetricDef =>
  ({ id, label, unit, better, kind: "measured", about, ...extra });
const j = (criterion: string, label: string, about: string, category?: MetricDef["category"]): MetricDef =>
  ({ id: `judged.${criterion}`, label, unit: "score", better: "higher", kind: "judged", about, ...(category ? { category } : {}) });

interface DemoSuite {
  info: SuiteInfo;
  /** Builds one item's metrics from a subject "strength" in [0, 1] and a noise key. */
  item(subject: SubjectDef, strength: number, item: string, rep: number): Partial<EvalItem> & { metrics: Record<string, number> };
  reps: number;
}

const ITEMS = {
  "image-gen": [["character", "Character sheet"], ["enemy", "Enemy sheet"], ["boss", "Boss sheet"], ["vehicle", "Vehicle, four directions"], ["prop", "Prop sheet"], ["texture", "Ground texture"], ["effect", "Effect sheet"], ["icons", "Item icons"], ["backdrop", "Backdrop"], ["edit-hero-hurt", "Edit: hero, hurt"], ["edit-jar-hurt", "Edit: inkpot, hurt"], ["edit-wolf-tell", "Edit: wolf, wind-up"]],
  vector: [["crop", "Crop growth stage"], ["tool", "Held tool"], ["bed", "Placed bed"], ["padlock", "Padlock beacon"], ["wreck", "Wreck marker"], ["minimap", "Minimap icon"], ["emblem", "HUD emblem"], ["tree", "Simple tree"]],
  match: [["fixture-meadow", "Meadow fixture"], ["fixture-caves", "Caves fixture"], ["open-saltmarrow", "Saltmarrow (open city)"], ["open-sundered", "Sundered Vale (open survival)"], ["stored-pirates", "Stored game: harbour raid"], ["stored-orbit", "Stored game: orbital station"]],
  elements: [["fixture-meadow", "Meadow fixture"], ["fixture-caves", "Caves fixture"], ["stored-pirates", "Stored game: harbour raid"], ["stored-orbit", "Stored game: orbital station"]],
  games: [["side", "Side view: a lighthouse keeper"], ["top", "Top view: a haunted orchard"], ["city", "Open city: a courier in a rainy port"], ["survival", "Open survival: a frozen valley"], ["newarea", "New area: a desert caravan"]],
} satisfies Record<SuiteId, string[][]>;

const items = (id: SuiteId) => ITEMS[id].map(([i, label]) => ({ id: i!, label: label! }));

const SUITES: DemoSuite[] = [
  {
    reps: 3,
    info: {
      id: "image-gen", title: "Creating visuals with image models", subjectKind: "image",
      about: "Each image model draws nine asset briefs, one per library category, through the same prompts and processing the art library uses. The library's own checks and image measures are applied to every result.",
      items: items("image-gen"),
      metrics: [
        ...COMMON_METRICS,
        ...[
          m("usd_per_usable", "Dollars per usable asset", "usd", "lower", "Spend divided by the number of results that pass the library's checks.", { category: "cost" }),
          m("seconds_per_image", "Seconds per image", "seconds", "lower", "Seconds from the request to a processed image.", { category: "speed_generation" }),
          m("passes_checks", "Passes library checks", "share", "higher", "Share of results that pass slicing, bounds, clean background and frame count.", { category: "validity" }),
          m("edge_density", "Edge density at game size", "ratio", "higher", "Share of pixels on an edge after scaling to game size.", { category: "complexity" }),
          m("colours", "Colours at game size", "count", "none", "Distinct colours after scaling to game size and quantising."),
          m("frame_consistency", "Frame consistency", "share", "higher", "Agreement of size, palette and foot line between the frames of one sheet."),
          m("palette_distance", "Distance to library palette", "ratio", "lower", "Mean colour distance to the library's palette for the category."),
          j("style_fit", "Style fit (judged)", "Fit with the painted storybook family, scored 1 to 5 by blind judges.", "judged"),
          j("readability", "Readability at game size (judged)", "Whether the asset reads at the size it is shown in play, 1 to 5."),
        ].map((x) => ({ ...x, scope: "sheets" })),
        // Edits of an existing sprite: only some models can edit, so these columns are their own block.
        m("edit.keptBase", "Kept the outline and palette of the base", "share", "higher", "Share of edits whose shape, foot line and colours stay near the input's.", { scope: "edits", category: "validity" }),
        m("edit.usable", "Usable edits", "share", "higher", "Share of edits that pass the measured checks and both judges accept as the same character.", { scope: "edits" }),
        m("edit.seconds", "Seconds per edit", "seconds", "lower", "Seconds from the request to a processed edit.", { scope: "edits", category: "speed_generation" }),
        { ...j("style_fit", "Style fit of the edit (judged)", "Fit with the painted storybook family, 1 to 5.", "judged"), id: "edit.judged.style_fit", scope: "edits" },
      ],
      limits: ["One repetition per brief (two on the three sheet briefs in real runs); small differences are noise.", "Judged columns come from two blind judges per item."],
    },
    item(s, k, item, rep) {
      const key = `${s.id}|${item}|${rep}`;
      if (item.startsWith("edit-")) {
        const kept = between(key + "k", 0, 1) < 0.6 + 0.35 * k ? 1 : 0;
        const accept = item === "edit-jar-hurt" && s.id.includes("flare") ? 0 : 1;
        const sec = r3(between(key + "s", 8, 30));
        return {
          usd: r6(between(key + "u", 0.03, 0.05)),
          seconds: sec,
          metrics: { "edit.keptBase": kept, "edit.usable": kept && accept ? 1 : 0, "edit.seconds": sec } as Record<string, number>,
          flags: (between(key + "l", 0, 1) < 0.4 ? { kind: "edit", limbSuspect: "2 thin parts more than the base" } : { kind: "edit" }) as Record<string, string>,
          judged: { style_fit: judgedOf([accept ? 5 : 2, accept ? 4 : 2]) } as Record<string, Judged>,
        };
      }
      const pass = between(key + "p", 0, 1) < 0.55 + 0.4 * k ? 1 : 0;
      const usd = r6(between(key + "u", 0.03, 0.06) * (s.id.includes("flare") ? 0.5 : 1) * (s.id === "gpt-image-2" ? 0.7 : 1));
      return {
        usd,
        seconds: r3(between(key + "s", 18, 60) * (s.id.includes("flare") ? 0.6 : 1)),
        metrics: {
          usd_per_usable: pass ? usd : r6(usd * 2),
          seconds_per_image: r3(between(key + "s", 18, 60) * (s.id.includes("flare") ? 0.6 : 1)),
          passes_checks: pass,
          edge_density: r3(between(key + "e", 0.06, 0.12) + 0.06 * k),
          colours: Math.round(between(key + "c", 30, 90) + 40 * k),
          frame_consistency: r3(between(key + "f", 0.6, 0.8) + 0.18 * k),
          palette_distance: r3(between(key + "d", 0.08, 0.2) - 0.06 * k),
        },
        judged: {
          style_fit: judgedOf([Math.min(5, Math.round(2 + 3 * k + between(key + "j1", -0.6, 0.6))), Math.min(5, Math.round(2 + 3 * k + between(key + "j2", -0.9, 0.9)))]),
          readability: judgedOf([Math.min(5, Math.round(2.5 + 2.5 * k + between(key + "j3", -0.6, 0.6))), Math.min(5, Math.round(2.5 + 2.5 * k + between(key + "j4", -0.6, 0.6)))]),
        },
      };
    },
  },
  {
    reps: 3,
    info: {
      id: "vector", title: "Creating visuals with text models", subjectKind: "text",
      about: "Each text model draws eight small pieces of art the engine otherwise draws in code, answered as one SVG in a fixed box. The SVG is parsed, rendered and measured.",
      items: items("vector"),
      metrics: [
        ...COMMON_METRICS,
        m("usd_per_valid", "Dollars per valid drawing", "usd", "lower", "Spend divided by the number of drawings that parse and render inside the box.", { category: "cost" }),
        m("valid", "Valid SVG", "share", "higher", "Share of answers that parse, use only allowed elements and render.", { category: "validity" }),
        m("in_box", "Inside its box", "share", "higher", "Share of renders whose drawn pixels stay inside the box."),
        m("elements", "Elements", "count", "higher", "Number of drawn elements in the SVG.", { category: "complexity" }),
        m("palette_distance", "Distance to brief palette", "ratio", "lower", "Mean colour distance between the colours used and the brief's palette."),
        m("bytes", "Size", "bytes", "lower", "Size of the SVG text."),
        j("faithfulness", "Faithful to the brief (judged)", "Whether the drawing shows what the brief asked for, 1 to 5.", "judged"),
      ],
      limits: ["Eight briefs, two repetitions each: sixteen drawings per model."],
    },
    item(s, k, item, rep) {
      const key = `${s.id}|${item}|${rep}`;
      const valid = between(key + "v", 0, 1) < 0.6 + 0.38 * k ? 1 : 0;
      const usd = r6(between(key + "u", 0.0004, 0.002) * (s.tier === "top" ? 12 : s.tier === "mid" ? 4 : 1));
      const n = Math.round(between(key + "n", 6, 20) + 30 * k);
      return {
        usd, seconds: r3(between(key + "s", 3, 9) * (s.tier === "top" ? 3 : s.tier === "mid" ? 1.8 : 1) * (s.provider === "subq" ? 2.5 : 1)),
        metrics: { usd_per_valid: valid ? usd : r6(usd * 2), valid, in_box: valid && between(key + "b", 0, 1) < 0.9 ? 1 : 0, elements: n, palette_distance: r3(between(key + "d", 0.05, 0.25) - 0.05 * k), bytes: Math.round(n * between(key + "y", 60, 110)) },
        excerpt: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">\n  <rect x="8" y="40" width="48" height="16" fill="#6f9a63"/>\n  <path d="M32 8 L48 40 L16 40 Z" fill="#bf944c"/>\n  <!-- ${item}, ${n} elements -->`,
        judged: { faithfulness: judgedOf([Math.min(5, Math.max(1, Math.round(2 + 3 * k + between(key + "j1", -1, 1)))), Math.min(5, Math.max(1, Math.round(2 + 3 * k + between(key + "j2", -1, 1))))]) },
      };
    },
  },
  {
    reps: 3,
    info: {
      id: "match", title: "Combining existing visuals", subjectKind: "text",
      about: "Each text model picks library art for every entity of six fixed games, through the pipeline's asset job. Picks are checked against a gold set of acceptable assets per slot.",
      items: items("match"),
      metrics: [
        ...COMMON_METRICS,
        m("usd_per_game", "Dollars per game", "usd", "lower", "Spend on the asset job for one game.", { category: "cost" }),
        m("seconds_match", "Seconds per game", "seconds", "lower", "Seconds the asset job took for one game.", { category: "speed_combination" }),
        m("valid_ids", "Valid ids and roles", "share", "higher", "Share of picks that name an asset that exists and fits the slot's role.", { category: "validity" }),
        m("gold", "Agrees with gold set", "share", "higher", "Share of slots whose top pick is in the gold set; the gold set was written by an agent and GPT-6.2 Astra.", { kind: "labelled", notRankedFor: ["gpt-6.2-astra"], notRankedWhy: "it wrote these labels" }),
        m("tag_overlap", "Tag overlap", "ratio", "higher", "Overlap between the picked asset's tags and the entity's look."),
        m("dup_sprites", "One sprite, two characters", "count", "lower", "Slots where one sprite was given to two different characters.", { category: "bugs" }),
        m("era_mismatch", "Wrong era or place", "count", "lower", "Picks whose biome or era tags contradict the game's."),
      ],
      limits: ["The gold sets were labelled by an agent reading the library's descriptions, not by a person.", "Six games, two repetitions each."],
    },
    item(s, k, item, rep) {
      const key = `${s.id}|${item}|${rep}`;
      return {
        usd: r6(between(key + "u", 0.002, 0.006) * (s.tier === "top" ? 10 : s.tier === "mid" ? 3 : 1)),
        seconds: r3(between(key + "s", 8, 20) * (s.tier === "top" ? 2.5 : 1.2)),
        metrics: {
          usd_per_game: r6(between(key + "u", 0.002, 0.006) * (s.tier === "top" ? 10 : s.tier === "mid" ? 3 : 1)),
          seconds_match: r3(between(key + "s", 8, 20) * (s.tier === "top" ? 2.5 : 1.2)),
          valid_ids: r3(Math.min(1, 0.8 + 0.2 * k + between(key + "v", -0.05, 0.05))),
          gold: r3(Math.min(1, 0.45 + 0.45 * k + between(key + "g", -0.1, 0.1))),
          tag_overlap: r3(0.3 + 0.4 * k + between(key + "t", -0.05, 0.05)),
          dup_sprites: Math.round(between(key + "d", 0, 3) * (1 - k)),
          era_mismatch: Math.round(between(key + "e", 0, 2) * (1 - k)),
        },
        excerpt: `player -> hero_knight_0${1 + Math.floor(between(key, 0, 4))}\nmerchant -> npc_trader_02\nslime -> enemy_slime_green`,
      };
    },
  },
  {
    reps: 3,
    info: {
      id: "elements", title: "Combining gameplay elements", subjectKind: "text",
      about: "Each text model writes the encounters of four games with the gameplay-element library switched on. Its picks are compiled and the bots play the result.",
      items: items("elements"),
      metrics: [
        ...COMMON_METRICS,
        m("usd_pick", "Dollars per request", "usd", "lower", "Spend on the encounters request for one game.", { category: "cost" }),
        m("seconds_pick", "Seconds per request", "seconds", "lower", "Seconds the encounters request took.", { category: "speed_combination" }),
        m("valid_picks", "Valid picks", "share", "higher", "Share of picked elements that exist in the library.", { category: "validity" }),
        m("kept", "Kept by compile", "share", "higher", "Share of picks the compiler kept."),
        m("proven", "Proven by bots", "share", "higher", "Share of games the bots then finished."),
      ],
      limits: ["Four games: one game more or less moves a share by a quarter."],
    },
    item(s, k, item, rep) {
      const key = `${s.id}|${item}|${rep}`;
      const usd = r6(between(key + "u", 0.003, 0.008) * (s.tier === "top" ? 10 : s.tier === "mid" ? 3 : 1));
      const sec = r3(between(key + "s", 10, 25) * (s.tier === "top" ? 2.2 : 1.1));
      return { usd, seconds: sec, metrics: { usd_pick: usd, seconds_pick: sec, valid_picks: r3(Math.min(1, 0.7 + 0.3 * k)), kept: r3(Math.min(1, 0.6 + 0.35 * k + between(key + "k", -0.1, 0.1))), proven: between(key + "p", 0, 1) < 0.5 + 0.45 * k ? 1 : 0 } };
    },
  },
  {
    reps: 3,
    info: {
      id: "games", title: "Whole games", subjectKind: "lineup",
      about: "Each line-up of three text models writes whole games from five fixed prompts, through the same pipeline the site uses, with images off. The numbers come from what the pipeline reports.",
      items: items("games"),
      metrics: [
        ...COMMON_METRICS,
        m("usd_game", "Dollars per game", "usd", "lower", "Metered spend of the whole pipeline for one game.", { category: "cost" }),
        m("seconds_game", "Seconds per game", "seconds", "lower", "Seconds from the prompt to a verified game.", { category: "speed_generation" }),
        m("finished", "Verified game", "share", "higher", "Share of prompts that produced a playable, verified game.", { category: "validity" }),
        m("issues", "Bugs in what the models wrote", "count", "lower", "Verify issues found before any repair, all severities.", { category: "bugs" }),
        m("issues_shipped", "Bugs left in what ships", "count", "lower", "Errors and warnings left in the shipped game; a failed game ships nothing and reports none.", { category: "bugs" }),
        m("text_issues", "Text issues", "count", "lower", "Plain-text issues found before the text pass."),
        m("schema_slips", "Schema slips", "count", "lower", "Replies that did not match the schema and were retried."),
        m("distinct_assets", "Distinct assets", "count", "higher", "Different art assets in the built world.", { category: "complexity" }),
        m("slots_matched", "Art matched from library", "share", "higher", "Share of art slots filled from the library."),
      ],
      limits: ["One game per prompt and line-up: five games behind each number.", "Images are off, so art slots are matched or missing."],
    },
    item(s, k, item, rep) {
      const key = `${s.id}|${item}|${rep}`;
      const fin = between(key + "f", 0, 1) < 0.55 + 0.45 * k;
      const issues = Math.round(between(key + "i", 2, 14) * (1.2 - k));
      const paths = ["first_time", "code_repairs", "simplified", "spine"] as const;
      const vpath = fin ? paths[Math.min(3, Math.floor(between(key + "vp", 0, 4) * (1.1 - k)))]! : "failed";
      const codes: Record<string, number> = {};
      for (const c of ["unreachable_key", "jump_too_far", "softlock", "text_cryptic", "missing_giver"]) {
        const v = Math.round(between(key + c, 0, 3) * (1.1 - k));
        if (v) codes[c] = v;
      }
      const cuts: Record<string, number> = {};
      if (!fin || vpath === "simplified") cuts[item === "city" ? "side_mission" : "optional_area"] = 1;
      return {
        ok: fin,
        usd: r6(between(key + "u", 0.15, 0.4) * (s.id.includes("claude") ? 1.4 : s.id.includes("savant") ? 0.15 : 1)),
        seconds: r3(between(key + "s", 180, 520) * (s.id.includes("savant") ? 1.8 : 1)),
        metrics: {
          usd_game: r6(between(key + "u", 0.15, 0.4) * (s.id.includes("claude") ? 1.4 : s.id.includes("savant") ? 0.15 : 1)),
          seconds_game: r3(between(key + "s", 180, 520) * (s.id.includes("savant") ? 1.8 : 1)),
          finished: fin ? 1 : 0,
          issues, ...(fin ? { issues_shipped: Math.round(between(key + "is", 0, 3) * (1.1 - k)) } : {}), text_issues: Math.round(between(key + "t", 0, 6) * (1 - k)), schema_slips: Math.round(between(key + "x", 0, 3) * (1 - k)),
          distinct_assets: Math.round(between(key + "a", 20, 40) + 30 * k), slots_matched: r3(0.6 + 0.35 * k),
        },
        flags: { verify_path: vpath },
        tallies: { issue_codes: codes, ladder_cuts: cuts },
        excerpt: `Title: ${item === "side" ? "The Last Lamp" : item === "top" ? "Orchard of Whispers" : item === "city" ? "Rain Courier" : item === "survival" ? "Frostbound" : "Sand and Bells"}`,
        ...(fin ? {} : { error: "verify failed after the repair ladder: the finale could not be reached" }),
      };
    },
  },
];

// ------------------------------------------------------------------ subjects and runs

/** A made-up strength per subject so rankings look plausible. */
const STRENGTH: Record<string, number> = {
  "gpt-6-luna": 0.35, "gpt-6.1-terra": 0.55, "gpt-6.2-sol": 0.6, "gpt-6.2-astra": 0.8, "gpt-6.3-astra": 0.85,
  "claude-haiku-5-5": 0.45, "claude-sonnet-5-5": 0.75, "claude-opus-5-5": 0.9, "subq-savant-1.4": 0.3,
  "gpt-image-2.6-sunburst": 0.85, "gpt-image-2.6-flare": 0.65, "gpt-image-2.5-sunburst": 0.7, "gpt-image-2.5-flare": 0.5, "gpt-image-2": 0.35,
  "lineup-claude": 0.85, "lineup-openai": 0.7, "lineup-openai-next": 0.75, "lineup-savant": 0.3,
};

/** Subjects deliberately left out of a suite, so the method page has something to say about coverage. */
const SKIP: Partial<Record<SuiteId, string[]>> = { elements: ["claude-opus-5-5", "gpt-6.1-terra"], "image-gen": ["gpt-image-2"] };

const UNPRICED = new Set(["gpt-6.1-terra", "gpt-6.3-astra"]);

async function sample(suite: SuiteId, subject: string, item: string, k: number): Promise<string> {
  const hue = Math.round(hash(subject + item) * 360);
  const shapes = Math.round(3 + k * 6);
  let body = "";
  for (let i = 0; i < shapes; i++) {
    const x = Math.round(between(`${subject}${item}x${i}`, 8, 88)), y = Math.round(between(`${subject}${item}y${i}`, 8, 88));
    body += `<circle cx="${x}" cy="${y}" r="${Math.round(between(`${subject}${item}r${i}`, 6, 22))}" fill="hsl(${(hue + i * 37) % 360},55%,${45 + i * 3}%)"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="hsl(${hue},25%,18%)"/>${body}</svg>`;
  const rel = path.join("demo", suite, subject, `${item}.webp`);
  const file = path.join(sampleRoot, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, await sharp(Buffer.from(svg)).webp({ quality: 70 }).toBuffer());
  return `/eval-samples/${rel.split(path.sep).join("/")}`;
}

/** The code and art library most demo runs share; some runs differ on purpose to show each reason a run is not ranked. */
const CODE = "demo0000000000000000000000000000000tree2";
const LIBRARY = "demo-library-manifest-sha256-1";

interface MakeOpts { skipItems?: string[]; complete?: boolean; strengthShift?: number; onlyItems?: number; reps?: number; code?: string | null; library?: string; dirty?: boolean }

/** A short, stable hash of item ids, as `Stat.itemsKey`. */
const itemsKey = (ids: string[]) => Math.floor(hash([...new Set(ids)].sort().join("|")) * 0xffffffff).toString(16).padStart(8, "0");

/**
 * The summary as the results contract has it: ok, seconds and dollars over every item; sheet columns
 * over sheet items only; edit columns (`edit.` ids, judged ones as `edit.judged.*`) over edit items
 * only; every stat with how many distinct items stand behind it and a key of their ids.
 */
function scopedSummary(items: EvalItem[]): Record<string, Stat> {
  const isEdit = (i: EvalItem) => i.item.startsWith("edit-");
  const withItems = (sum: Record<string, Stat>, subset: EvalItem[], rename: (k: string) => string = (k) => k) => {
    const out: Record<string, Stat> = {};
    for (const [k, v] of Object.entries(sum)) {
      const crit = k.startsWith("judged.") ? k.slice(7) : undefined;
      const ids = subset.filter((i) => (crit ? i.judged?.[crit] : k in i.metrics || ["ok", "seconds", "usd"].includes(k))).map((i) => i.item);
      out[rename(k)] = { ...v, items: new Set(ids).size, itemsKey: itemsKey(ids) };
    }
    return out;
  };
  const all = withItems(summariseWith([], items), items);
  const edits = items.filter(isEdit);
  if (!edits.length) return all;
  const common = ["ok", "seconds", "usd"];
  const sheets = withItems(summariseWith([], items.filter((i) => !isEdit(i))), items.filter((i) => !isEdit(i)));
  const edit = withItems(summariseWith([], edits), edits, (k) => (k.startsWith("judged.") ? `edit.${k}` : k));
  const out: Record<string, Stat> = {};
  for (const k of common) if (all[k]) out[k] = all[k]!;
  for (const [k, v] of Object.entries(sheets)) if (!common.includes(k)) out[k] = v;
  for (const [k, v] of Object.entries(edit)) if (!common.includes(k)) out[k] = v;
  return out;
}

async function makeRun(suite: DemoSuite, subject: SubjectDef, date: string, commit: string, opts: MakeOpts = {}): Promise<EvalRun> {
  const k = Math.max(0, Math.min(1, (STRENGTH[subject.id] ?? 0.5) + (opts.strengthShift ?? 0)));
  // Only the newer image models can edit a sprite: the edit items are their own scope.
  const canEdit = subject.id.startsWith("gpt-image-2.6");
  const list = suite.info.items.slice(0, opts.onlyItems ?? suite.info.items.length).filter((i) => !opts.skipItems?.includes(i.id) && (!i.id.startsWith("edit-") || canEdit));
  const out: EvalItem[] = [];
  for (const it of list) {
    for (let rep = 1; rep <= (opts.reps ?? suite.reps); rep++) {
      // One item fails outright, to show how a failure looks.
      if (suite.info.id === "vector" && subject.id === "gpt-6-luna" && it.id === "padlock" && rep === 2) {
        out.push({ item: it.id, rep, ok: false, seconds: 30, usd: 0.0003, metrics: { valid: 0 }, error: "timed out after 30 s" });
        continue;
      }
      const got = suite.item(subject, k, it.id, rep);
      const samples = rep === 1 && (suite.info.id === "image-gen" || suite.info.id === "vector") ? [await sample(suite.info.id, subject.id, it.id, k)] : undefined;
      out.push({ item: it.id, rep, ok: got.ok ?? true, seconds: got.seconds ?? 10, usd: got.usd ?? 0, metrics: got.metrics, ...(got.flags ? { flags: got.flags } : {}), ...(got.tallies ? { tallies: got.tallies } : {}), ...(samples ? { samples } : {}), ...(got.excerpt ? { excerpt: got.excerpt } : {}), ...(got.judged ? { judged: got.judged } : {}), ...(got.error ? { error: got.error } : {}) });
    }
  }
  const complete = opts.complete ?? true;
  const ymd = date.slice(0, 10).replace(/-/g, "");
  const spend = r6(out.reduce((s, i) => s + i.usd, 0));
  const notes: string[] = ["Demo data: made up to build the site; not a measurement."];
  if (UNPRICED.has(subject.id)) notes.push("A model in this run has no list price in the pipeline's table; its dollars use the price of its tier's most expensive known model.");
  const failed = out.filter((i) => !i.ok).length;
  if (failed) notes.push(`${failed} of ${out.length} items did not finish; they count as failures in "ok".`);
  const limits = [...suite.info.limits];
  if (!complete) limits.push(`A partial run: ${list.length} of the suite's ${suite.info.items.length} items.`);
  return EvalRun.parse({
    schema: SCHEMA_VERSION, id: `${suite.info.id}--${subject.id}--${ymd}-${commit.slice(0, 7)}`, suite: suite.info.id,
    subject: { kind: subject.kind, id: subject.id, label: subject.label, provider: subject.provider, models: subject.models },
    commit, date, runner: subject.provider === "anthropic" || subject.id === "lineup-claude" ? "actions" : "workspace",
    inputs: {
      items: list.map((i) => i.id), hash: "demo" + hash(suite.info.id).toString(16).slice(2, 12), seeds: [1, 2],
      // null: a file written before code and library were recorded.
      ...(opts.code === null ? {} : { code: opts.code ?? CODE, library: opts.library ?? LIBRARY }), ...(opts.dirty ? { dirty: true } : {}),
    },
    reps: opts.reps ?? suite.reps, spendUsd: spend, ...(UNPRICED.has(subject.id) ? { usdEstimated: true } : {}), seconds: r3(out.reduce((s, i) => s + i.seconds, 0)),
    complete, items: out, summary: scopedSummary(out), notes, limits,
  });
}

rmSync(path.join(out, "runs"), { recursive: true, force: true });
rmSync(path.join(sampleRoot, "demo"), { recursive: true, force: true });
const runs: EvalRun[] = [];
/** Runs that show each reason a run is not ranked (suite, subject, what differs). */
const ODD: Record<string, { date?: string; opts: MakeOpts }> = {
  "vector|gpt-6-luna": { date: "2026-12-13T10:00:00.000Z", opts: { code: "demo0000000000000000000000000000000tree1" } },
  "vector|subq-savant-1.4": { date: "2026-12-15T12:00:00.000Z", opts: { dirty: true, code: "demo0000000000000000000000000000000tree3" } },
  "vector|gpt-6.1-terra": { opts: { reps: 2 } },
  "match|gpt-6-luna": { opts: { library: "demo-library-manifest-sha256-0" } },
  "match|claude-haiku-5-5": { date: "2026-12-12T10:00:00.000Z", opts: { code: null } },
  "image-gen|gpt-image-2.5-flare": { opts: { reps: 1 } },
  // Eight of the nine sheets: measured on a different set of items, so never ranked with the others.
  "image-gen|gpt-image-2.5-sunburst": { opts: { skipItems: ["backdrop"] } },
  "games|lineup-savant": { opts: { reps: 2 } },
};
for (const suite of SUITES) {
  const subjects = SUBJECTS.filter((s) => s.kind === suite.info.subjectKind && !SKIP[suite.info.id]?.includes(s.id));
  for (const s of subjects) {
    const odd = ODD[`${suite.info.id}|${s.id}`];
    runs.push(await makeRun(suite, s, odd?.date ?? "2026-12-15T10:00:00.000Z", "3accfd1e0000000000000000000000000000beef", odd?.opts));
  }
}
// Two runs of one subject: the newer one is the one leaderboards use.
const vector = SUITES.find((s) => s.info.id === "vector")!;
runs.push(await makeRun(vector, SUBJECTS.find((s) => s.id === "gpt-6.2-sol")!, "2026-12-14T09:00:00.000Z", "620582b000000000000000000000000000000000", { strengthShift: -0.2 }));
// A newer run that is still being written: not latest.
const games = SUITES.find((s) => s.info.id === "games")!;
runs.push(await makeRun(games, SUBJECTS.find((s) => s.id === "lineup-openai")!, "2026-12-16T08:00:00.000Z", "4bbbbbb000000000000000000000000000000000", { complete: false, onlyItems: 2 }));

for (const r of runs) {
  const file = path.join(out, runFile(r));
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(r, null, 1) + "\n");
}
// buildIndex takes Suite objects only to describe them; the demo's descriptions replace that part.
const stubs = SUITES.map((s) => ({ id: s.info.id, title: s.info.title, about: s.info.about, subjectKind: s.info.subjectKind, defaultReps: s.reps, seeds: [], items: [], metrics: [], limits: [], run: async () => ({ ok: false, usd: 0, metrics: {} }) }) satisfies Suite);
const index = EvalIndex.parse({ ...buildIndex(runs, stubs), suites: SUITES.map((s) => s.info) });
writeFileSync(path.join(out, "index.json"), JSON.stringify(index, null, 1) + "\n");
console.log(`demo: ${runs.length} runs, ${index.suites.length} suites, $${index.totalSpendUsd} in ${out}; samples in ${path.join(sampleRoot, "demo")}`);
