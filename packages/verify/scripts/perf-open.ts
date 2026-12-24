import { Button, NO_INPUT, type GameSpec, type InputFrame } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim";
import { enterVehicle } from "@gen/sim/open/vehicles/index";
import type { Entity } from "@gen/sim/entity";

const args = process.argv.slice(2);
const opt = (n: string, d: number) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? Number(args[i + 1]) : d;
};
const TICKS = opt("ticks", 4000);
const SEED = opt("seed", 1);
const ids = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
console.warn = () => {};

interface Case { name: string; hour: number; wanted: number; mode: "stand" | "walk" | "drive" }
const CASES: Case[] = [
  { name: "stand day", hour: 12, wanted: 0, mode: "stand" },
  { name: "walk day", hour: 12, wanted: 0, mode: "walk" },
  { name: "drive day", hour: 12, wanted: 0, mode: "drive" },
  { name: "walk night", hour: 22, wanted: 0, mode: "walk" },
  { name: "drive night", hour: 22, wanted: 0, mode: "drive" },
  { name: "walk wanted 3", hour: 12, wanted: 3, mode: "walk" },
  { name: "drive wanted 3", hour: 12, wanted: 3, mode: "drive" },
];

function fresh(spec: GameSpec, c: Case): Game {
  const g = new Game({ spec: structuredClone(spec), world: buildWorld(spec, SEED), seed: SEED, autostart: true });
  g.inject({ godMode: true, hour: c.hour });
  if (c.mode === "drive") {
    const v = (g.state.entities as Entity[]).filter((e) => e.kind === "vehicle").sort((a, b) => Math.hypot(a.x - g.player.x, a.y - g.player.y) - Math.hypot(b.x - g.player.x, b.y - g.player.y))[0];
    if (v) {
      g.player.x = v.x;
      g.player.y = v.y;
      g.inject({ abilities: ["hotwire"] });
      enterVehicle(g, v, true);
    }
  }
  if (c.wanted) g.inject({ wanted: c.wanted });
  return g;
}

function stick(t: number, mode: Case["mode"]): InputFrame {
  if (mode === "stand") return NO_INPUT;
  const a = t / (mode === "drive" ? 240 : 150);
  return { ...NO_INPUT, moveX: Math.cos(a), moveY: Math.sin(a), buttons: mode === "walk" && t % 300 < 150 ? Button.Dash : 0 };
}

const summary: Record<string, Record<string, { ms: number; live: number }>> = {};
for (const id of ids.length ? ids : Object.keys(OPEN_FIXTURES)) {
  const spec = OPEN_FIXTURES[id]!;
  summary[id] = {};
  for (const c of CASES) {
    if (process.env.CASE && !c.name.includes(process.env.CASE)) continue;
    if (c.wanted && !spec.open?.wanted.faction) continue;
    if (c.mode === "drive" && !(spec.vehicles ?? []).length) continue;
    const g = fresh(spec, c);
    for (let t = 0; t < 600; t++) (g.step(stick(t, c.mode)), g.drainEvents());
    if (c.wanted) g.inject({ wanted: c.wanted });
    let live = 0;
    const t0 = process.cpuUsage();
    for (let t = 0; t < TICKS; t++) {
      g.step(stick(t + 600, c.mode));
      g.drainEvents();
      live += g.state.entities.length;
    }
    const cpu = process.cpuUsage(t0);
    const ms = (cpu.user + cpu.system) / 1000 / TICKS;
    summary[id]![c.name] = { ms: +ms.toFixed(4), live: Math.round(live / TICKS) };
    console.log(`${id.padEnd(20)} ${c.name.padEnd(16)} ${ms.toFixed(4)} ms/tick  ${Math.round(live / TICKS)} live`);
  }
}
console.log(JSON.stringify(summary));
