import { traceIdOf } from "../src/aggregate/traceId";

const [game, ...plays] = process.argv.slice(2);
if (!game || !plays.length) {
  console.error("usage: tsx scripts/trace-id.ts <gameId> <play id>...");
  process.exit(2);
}
for (const play of plays) console.log(traceIdOf(game, play));
