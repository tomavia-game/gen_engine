// 1) a reference side-view game with its starting moves removed; 2) the rooftop spec; each as is and with the cache guard patched in memory.
import { FIXTURES } from "../../../../packages/spec/src/fixtures/index"; import { parseSpec, sideEnvelope } from "../../../../packages/spec/src/index";
import { verify } from "../../../../packages/verify/src/index"; import { SideNav } from "../../../../packages/verify/src/dynamic/nav-side"; import { rooftop } from "./spec";
import { readFileSync } from "node:fs";
const go = async (l: string, spec: any) => { const { report } = await verify(parseSpec(structuredClone(spec)), {} as any);
  console.log(l, "ok", report.ok, report.playtests.map((p) => `${p.seed} ${p.outcome} ${p.seconds}s ${JSON.stringify(p.stuck ?? "").slice(0, 260)}`).join(" | "), "\n   ", report.issues.filter((i) => i.severity === "error").map((i) => `${i.code}: ${i.message.slice(0, 170)}`).join("\n    ")); };
const sides = Object.entries(FIXTURES).filter(([, s]: any) => s.meta.view === "side");
const mouse = (() => { const b = JSON.parse(readFileSync("docs/study/2026-12-14-b/bundles/clockwork-mouse.json", "utf8")); return b.spec ?? b; })();
const games: [string, any][] = [...sides, ["clockwork-mouse", mouse]] as any;
const none = (s: any) => ({ ...structuredClone(s), player: { ...s.player, abilities: [] } });
const order = ["wall_jump", "dash", "double_jump", "glide"];
for (const phase of ["as is", "patched"]) {
  if (phase === "patched") Object.defineProperty(SideNav.prototype, "env", { configurable: true, get(this: any) { const ab = [...this.bot.state.player.abilities, ...this.extra]; const k = ab.join(","); if (k !== this.envKey || !this.envCache) { this.envKey = k; this.envCache = sideEnvelope(this.bot.spec.player, ab); } return this.envCache; } });
  for (const [n, s] of games) { if (phase === "as is") await go(`[${phase}] ${n}, own moves ${s.player.abilities}`, s); await go(`[${phase}] ${n}, no starting move`, none(s)); }
  for (const seed of [1, 2]) await go(`[${phase}] rooftop seed ${seed}, no starting move`, rooftop({ abil: order, start: [], seed }));
}
