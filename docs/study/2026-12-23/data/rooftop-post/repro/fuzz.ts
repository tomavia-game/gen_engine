import { parseSpec } from "../../../../packages/spec/src/index"; import { verify } from "../../../../packages/verify/src/index"; import { rooftop } from "./spec";
const V: any[] = [];
for (const seed of [1, 2]) for (const time of [0, 300]) for (const [abil, start] of [[["dash", "double_jump", "glide", "ground_pound"], ["wall_jump"]], [["wall_jump", "dash", "double_jump", "glide"], []], [["wall_jump", "dash", "double_jump", "glide"], ["stomp"]], [[], ["wall_jump", "dash", "double_jump", "glide"]]] as any) for (const enemies of [false, true]) V.push({ seed, time, abil, start, enemies, weapon: false });
for (const o of V) { const t = Date.now();
  try { const { report } = await verify(parseSpec(rooftop(o)), { seeds: [o.seed] } as any);
    const e = report.issues.filter((i) => /bot_error|stage_failed/.test(i.code));
    console.log(e.length ? "CRASH" : "-", JSON.stringify({ ...o }), report.playtests.map((p) => p.outcome + " " + p.seconds + (p.error ? " " + p.error : "")).join("|"), e.map((i) => i.message).join(" / "), [...new Set(report.issues.filter((i) => i.severity === "error").map((i) => i.code))].join(","), Date.now() - t);
  } catch (err: any) { console.log("THROW", JSON.stringify(o), err.stack.slice(0, 400)); } }
