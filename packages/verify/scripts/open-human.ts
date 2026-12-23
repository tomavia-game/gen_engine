import { readFileSync } from "node:fs";
import { parseSpec, type Difficulty } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import "../src/index";
import { createVerify, defaultStages, type StageContext } from "../src/pipeline";
import { openHumanOf } from "../src/dynamic/open/stage";

const [name = "open_saltmarrow", diffArg = "relaxed,standard,tough", seedArg] = process.argv.slice(2);
const raw = OPEN_FIXTURES[name] ?? (() => {
  const j = JSON.parse(readFileSync(name, "utf8")) as { spec?: unknown; output?: { spec?: unknown } };
  return (j.spec ?? j.output?.spec) as typeof OPEN_FIXTURES[string];
})();
if (!raw) throw new Error(`unknown open fixture ${name}`);
for (const difficulty of diffArg.split(",") as Difficulty[]) {
  const spec = parseSpec({ ...structuredClone(raw), meta: { ...structuredClone(raw).meta, difficulty } });
  let ctx: StageContext | undefined;
  const stages = defaultStages().map((st, i) => (i ? st : { ...st, run: (c: StageContext) => ((ctx = c), st.run(c)) }));
  const verify = createVerify({ stages });
  const t0 = performance.now();
  const { report } = await verify(spec, { seeds: [seedArg ? Number(seedArg) : spec.meta.seed], human: { open: true } });
  const pass = ctx ? openHumanOf(ctx) : undefined;
  console.log(JSON.stringify({
    fixture: name, difficulty, verifyMs: Math.round(performance.now() - t0), ok: report.ok, human: report.human ?? null,
    pass: pass ? {
      ms: pass.ms, timing: pass.timing, pace: pass.pace, steered: pass.steered, timers: pass.timers, replay: pass.replay ?? null,
      fights: pass.fights.map((f) => ({ ref: f.ref, wonAt: f.won ? f.tries : 0, attempts: f.attempts.map((a) => ({ won: a.won, seconds: Math.round(a.seconds), hpLost: Math.round(a.hpLostPct), left: Math.round(a.bossLeftPct) })) })),
    } : null,
    issues: report.issues.filter((i) => i.code.startsWith("human.") || i.code === "balance.applied" || i.severity === "error").map((i) => `${i.severity} ${i.code} ${i.path}: ${i.message}`),
  }));
}
