import { buildWorld } from "@gen/worldgen";
import { Args, fromCaller, main } from "./args";
import { briefsIn } from "./build";
import { BUNDLE_OPTIONS, BUNDLE_USAGE, loadGame, sourceFrom, type BundleSource } from "./bundle";
import { spotLink } from "./link";
import { playStage, playWhole, type Spot, type StageAsk } from "./play";
import { stageReport } from "./report";

const USAGE = `usage: pnpm --filter @gen/telemetry repro <gameId> --quest <id> --stage <i> [--area <id> --at <x>,<y>]
       pnpm --filter @gen/telemetry repro <gameId> --finding <n> [--dir telemetry]
       pnpm --filter @gen/telemetry repro <gameId>            (the bot plays the whole game)
options: ${BUNDLE_USAGE} [--seconds 180] [--seed n] [--god]
exit code: 0 the bot finished the stage (or the game), 1 it did not, 2 the command could not run`;

function spotFrom(args: Args): Spot | undefined {
  const at = args.get("at");
  const area = args.get("area");
  if (at === undefined) return undefined;
  const m = /^(-?\d{1,5}),(-?\d{1,5})$/.exec(at);
  if (!m || !area) throw new Error("--at takes <x>,<y> and needs --area <id>");
  return { area, x: Number(m[1]), y: Number(m[2]) };
}

async function askOf(args: Args, game: string, source: BundleSource): Promise<{ ask: StageAsk | null; version: number | null }> {
  const n = args.int("finding");
  if (n === undefined) {
    const quest = args.get("quest");
    if (quest === undefined) return { ask: null, version: null };
    const at = spotFrom(args);
    return { ask: { quest, stage: args.int("stage") ?? 0, ...(at ? { at } : {}) }, version: null };
  }
  const brief = (await briefsIn(args.path("dir") ?? fromCaller("telemetry"), source, game)).get(game)?.brief;
  const f = brief?.findings[n - 1];
  if (!brief || !f) throw new Error(`the brief of ${game} has ${brief?.findings.length ?? 0} findings; --finding counts from 1`);
  console.log(`Finding ${n}: ${f.title}\n`);
  const p = f.place;
  if (p.quest === undefined || p.stage === undefined) return { ask: null, version: brief.version };
  const at = p.area !== undefined && p.x !== undefined && p.y !== undefined ? { area: p.area, x: p.x, y: p.y } : undefined;
  return { ask: { quest: p.quest, stage: p.stage, ...(at ? { at } : {}) }, version: brief.version };
}

await main(USAGE, async () => {
  const args = new Args(process.argv.slice(2), ["god"], ["finding", "quest", "stage", "area", "at", "seconds", "seed", "dir", ...BUNDLE_OPTIONS]);
  const game = args.words[0];
  if (!game) throw new Error("name a game");
  const source = sourceFrom(args);
  const { ask, version } = await askOf(args, game, source);
  const loaded = await loadGame(game, source, version);
  const seed = args.int("seed") ?? loaded.spec.meta.seed;
  const world = buildWorld(loaded.spec, seed);
  const played = { spec: loaded.spec, world, seed, balance: loaded.balance };
  console.log(`${loaded.spec.meta.title} (${game}${loaded.version !== null ? `, version ${loaded.version}` : ""}), seed ${seed}, from ${loaded.from}`);

  const whole = (): number => {
    const r = playWhole(played);
    console.log(`RESULT of the whole game: ${r.finished ? "the bot finished it" : "the bot DID NOT finish it"}\n${r.lines.map((l) => `  ${l}`).join("\n")}`);
    return r.finished ? 0 : 1;
  };
  if (!ask) return whole();
  const seconds = args.int("seconds");
  const full: StageAsk = { ...ask, ...(seconds !== undefined ? { seconds } : {}), ...(args.has("god") ? { god: true } : {}) };
  const out = playStage(played, full);
  let code = 1;
  let spot = ask.at;
  if (out.ok) {
    console.log(stageReport(loaded.spec, world, full, out.run).join("\n"));
    code = out.run.bot.finished ? 0 : 1;
    spot ??= out.run.bot.start;
  } else {
    console.log(`The state at this stage could not be reconstructed: ${out.why}.\nThe bot played the whole game from the start instead.\n`);
    whole();
  }
  if (spot) console.log(`\n${(await spotLink(loaded, spot, seed)).join("\n")}`);
  return code;
});
