import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { TEXT_DENSITIES, TEXT_VOICES, parseSpec, type TextStyle } from "@gen/spec";
import { withContentPolicy } from "../src/prompts/mature";
import { CostMeter } from "../src/providers/cost";
import { createModels } from "../src/providers/router";
import { wordsIn } from "../src/text/editor";
import { rewriteText } from "../src/text/rewrite";
import { realClock } from "../src/util/clock";
import { dumpText } from "./text-dump";

const USAGE = "usage: text-variants.ts <bundle.json> --out DIR [--styles plain/lean,plain/bare,gruff/lean,dry/lean] [--cap USD] [--set variants/<set> --keys c,d,e,f] [--no-editor]";

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k: string, d: string) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1]! : d; };
  const file = argv.find((a, i) => !a.startsWith("--") && (i === 0 || !argv[i - 1]!.startsWith("--") || argv[i - 1] === "--no-editor"));
  if (!file) {
    console.error(USAGE);
    process.exit(2);
  }
  const outDir = path.resolve(opt("out", "out/text-variants"));
  const cap = Number(opt("cap", "15"));
  const styles = opt("styles", "plain/lean,plain/bare,gruff/lean,dry/lean").split(",").map((s) => {
    const [voice, density] = s.split("/");
    if (!(TEXT_VOICES as readonly string[]).includes(voice!) || !(TEXT_DENSITIES as readonly string[]).includes(density!) || density === "full") throw new Error(`unknown style ${s}`);
    return { voice, density } as TextStyle;
  });
  const setDir = argv.includes("--set") ? path.resolve(opt("set", "")) : "";
  const keys = opt("keys", "c,d,e,f").split(",");
  mkdirSync(outDir, { recursive: true });
  const raw = JSON.parse(readFileSync(file, "utf8")) as { spec?: unknown; bundle?: { spec: unknown } };
  const base = parseSpec(raw.bundle?.spec ?? raw.spec ?? raw);
  const meter = new CostMeter();
  const log = (s: string) => console.log(s);
  const themes = base.meta.themes ?? [];
  const models = withContentPolicy(createModels({ env: process.env, meter, clock: realClock, log }), { themes, mature: !!base.meta.mature && themes.length > 0 });
  writeFileSync(path.join(outDir, "control.txt"), dumpText(base));
  const report: Record<string, unknown>[] = [{ style: "control", words: wordsIn(base) }];
  for (const [i, style] of styles.entries()) {
    const name = `${style.voice}-${style.density}`;
    if (meter.usd >= cap) {
      log(`spending cap reached at $${meter.usd.toFixed(2)}; ${name} not written`);
      break;
    }
    const done = await rewriteText(models, base, { style, seed: `${base.meta.title}/${name}`, editor: !argv.includes("--no-editor"), log });
    if (!done.lines.rewritten) throw new Error(`${name}: the model wrote no lines, so nothing was saved`);
    writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ ...raw, spec: done.spec }));
    writeFileSync(path.join(outDir, `${name}.txt`), dumpText(done.spec));
    writeFileSync(path.join(outDir, `${name}-people.txt`), `${done.people}\n`);
    const key = keys[i];
    if (setDir && key) writeFileSync(path.join(setDir, `${key}.json`), `${JSON.stringify(done.spec, null, 1)}\n`);
    report.push({ style: name, words: done.words.after, lines: done.lines, facts: done.facts, issues: done.left, usd: Number(meter.usd.toFixed(3)) });
    log(`${name}: ${done.words.before} words now ${done.words.after}; ${done.lines.rewritten} lines rewritten, ${done.lines.again} a second time, ${done.lines.edited} changed by the editor; ${done.facts.wrong} false, ${done.facts.dropped} of them left out or put plainly, ${done.facts.unread} not read for facts; ${done.left.length} problems left; $${meter.usd.toFixed(2)} so far`);
  }
  writeFileSync(path.join(outDir, "report.json"), JSON.stringify({ models: [...new Set(meter.calls.map((c) => c.model))], usd: Number(meter.usd.toFixed(3)), calls: meter.calls, variants: report }, null, 2));
  log(`done: $${meter.usd.toFixed(2)} with ${[...new Set(meter.calls.map((c) => c.model))].join(", ")}`);
}

if (process.argv[1]?.endsWith("text-variants.ts")) void main();
