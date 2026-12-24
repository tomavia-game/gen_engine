import { briefIndexMarkdown, buildBriefIndex } from "../src/brief";
import { stableJson } from "../src/aggregate/util";
import { Args, fromCaller, main } from "./args";
import { briefsIn } from "./build";
import { BUNDLE_OPTIONS, BUNDLE_USAGE, sourceFrom } from "./bundle";

const USAGE = `usage: pnpm --filter @gen/telemetry brief <gameId> [--dir telemetry] ${BUNDLE_USAGE} [--json]
       pnpm --filter @gen/telemetry brief --all [--dir telemetry] ${BUNDLE_USAGE} [--json]`;

await main(USAGE, async () => {
  const args = new Args(process.argv.slice(2), ["all", "json"], ["dir", ...BUNDLE_OPTIONS]);
  const dir = args.path("dir") ?? fromCaller("telemetry");
  const source = sourceFrom(args);
  if (args.has("all")) {
    if (source.bundle) throw new Error("--all reads many games, so --bundle does not fit it");
    const index = buildBriefIndex([...(await briefsIn(dir, source)).values()].map((b) => b.brief));
    process.stdout.write(args.has("json") ? stableJson(index) : briefIndexMarkdown(index));
    return 0;
  }
  const game = args.words[0];
  if (!game) throw new Error("name a game");
  const found = (await briefsIn(dir, source, game)).get(game);
  if (!found) throw new Error(`${dir}/traces holds no readable traces of ${game}`);
  process.stdout.write(args.has("json") ? stableJson(found.brief) : found.markdown);
  return 0;
});
