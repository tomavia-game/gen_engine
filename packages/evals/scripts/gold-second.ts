/**
 * A second labeller for the match suite's gold set that is not a Claude model, and the agreement
 * between the two.
 *
 * For each game an OpenAI model gets the game's slots and the same shortlists the first labeller
 * chose from (`labelSlots`, the slots `scripts/gold-candidates.ts` prints), with every asset's id,
 * name, tags and description, and lists the acceptable ids per slot. It never sees the first
 * labeller's answers. One call per game, through the pipeline's router (strict JSON schema, low
 * effort). Writes `src/suites/match/gold/<game>.second.json`, then `gold/agreement.json`.
 *
 *   OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 \
 *     pnpm --filter @gen/evals exec tsx scripts/gold-second.ts [--model gpt-6.2-astra] [--games a,b] [--slots diff.json] [--print] [--agreement]
 *
 * --print writes the first game's request to stdout and calls nothing; --agreement only recomputes
 * agreement.json from the files already written. --slots takes the JSON `scripts/gold-diff.ts --json`
 * writes (or { game: [slot keys] }) and asks only about those slots (a game's added and changed ones):
 * their answers replace the old ones, slots the job no longer asks are dropped, the rest are kept, and
 * the call is recorded under `updates` beside the first call's prompt hash.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CostMeter, createModels } from "@gen/pipeline";
import { realClock } from "@gen/pipeline/util/clock";
import { S } from "@gen/pipeline/schema/builder";
import { libraryManifest, matchGames } from "../src/suites/match/games";
import { loadGold } from "../src/suites/match/index";
import {
  AGREEMENT_ABOUT, agreementOf, cleanReply, GOLD_DIR, labelSlots, loadSecond, pairsFromFiles, promptHash, SECOND_SYSTEM, secondRequest,
  type AgreementFile, type SecondGold, type SlotPair,
} from "../src/suites/match/labelling";
import { REPO } from "../src/store";

const args = process.argv.slice(2).filter((a) => a !== "--");
const opt = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const model = opt("--model") ?? "gpt-6.2-astra";
const only = opt("--games")?.split(",");
const m = libraryManifest();
/** --slots: per game, the slot keys to ask again (gold-diff's added and changed, or a plain list). */
const slotsFile = opt("--slots");
const ask: Record<string, string[]> | undefined = slotsFile
  ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(slotsFile, "utf8")) as Record<string, string[] | { added: string[]; changed: string[] }>)
    .map(([g, v]) => [g, Array.isArray(v) ? v : [...v.added, ...v.changed]]))
  : undefined;
const games = matchGames().filter((g) => (!only || only.includes(g.id)) && (!ask || (ask[g.id]?.length ?? 0) > 0));

const schema = S.obj({
  slots: S.arr(S.obj({
    slot: S.str("The slot key exactly as given."),
    ok: S.arr(S.str(), "0 to 5 acceptable asset ids from this slot's own shortlist, best first; empty when none is acceptable."),
    why: S.str("One short sentence."),
  })),
});

if (args.includes("--print")) {
  console.log(SECOND_SYSTEM + "\n\n" + secondRequest(games[0]!, labelSlots(games[0]!, m)));
  process.exit(0);
}

if (!args.includes("--agreement")) {
  if (!process.env.OPENAI_API_KEY) throw new Error("set OPENAI_API_KEY (in the build workspace: OPENAI_API_KEY=proxy-injected)");
  const ref = `openai:${model}`;
  const env = { ...process.env, MODEL_SMALL: ref, MODEL_MID: ref, MODEL_TOP: ref, MODEL_PRESET: "" };
  const meter = new CostMeter();
  const models = createModels({ env, meter, clock: realClock });
  const rawDir = path.join(REPO, "packages/evals/out/raw/gold-second");
  mkdirSync(rawDir, { recursive: true });
  const date = new Date().toISOString().slice(0, 10);
  // Games run at once: six calls is well inside the provider's limits and keeps the wall time short.
  await Promise.all(games.map(async (g) => {
    const all = labelSlots(g, m);
    const previous = ask ? loadSecond(g.id) : undefined;
    if (ask && !previous) throw new Error(`${g.id}: --slots updates an existing second labeller's file; run without it first`);
    const slots = ask ? all.filter((s) => ask[g.id]!.includes(s.key)) : all;
    const user = secondRequest(g, slots);
    const t0 = Date.now();
    const reply = await models.json<{ slots: { slot: string; ok: string[]; why: string }[] }>({
      role: "mid", label: `gold_second_${g.id}`, system: SECOND_SYSTEM, user, schema: schema.json, schemaName: "gold_second", effort: "low", maxTokens: 30_000, timeoutMs: 600_000,
    });
    writeFileSync(path.join(rawDir, `${g.id}.reply.json`), JSON.stringify(reply, null, 1));
    const { slots: labelled, dropped } = cleanReply(reply, slots);
    const hash = promptHash(SECOND_SYSTEM, schema.json, user);
    const labelledBy = `openai:${model}, from library descriptions`;
    let file: SecondGold = { game: g.id, labelledBy, date, promptHash: hash, slots: labelled };
    if (previous) {
      // Keep the answers to slots still asked and not asked again; drop slots the job no longer asks.
      const kept = Object.fromEntries(Object.entries(previous.slots).filter(([k]) => all.some((s) => s.key === k) && !labelled[k]));
      const merged = Object.fromEntries(all.filter((s) => kept[s.key] || labelled[s.key]).map((s) => [s.key, labelled[s.key] ?? kept[s.key]!]));
      if (previous.labelledBy !== labelledBy) throw new Error(`${g.id}: the kept answers are from ${previous.labelledBy}; relabel the whole game with ${model} instead`);
      file = { ...previous, slots: merged, updates: [...(previous.updates ?? []), { date, promptHash: hash, slots: Object.keys(labelled) }] };
    }
    writeFileSync(path.join(GOLD_DIR, `${g.id}.second.json`), JSON.stringify(file, null, 1) + "\n");
    console.log(`${g.id}: ${Object.keys(labelled).length} of ${slots.length} slots asked${previous ? ` (of ${all.length})` : ""} in ${Math.round((Date.now() - t0) / 1000)} s${dropped.length ? `; dropped: ${dropped.join("; ")}` : ""}`);
  }));
  console.log(`spend: $${meter.usd.toFixed(4)} over ${meter.calls.length} calls (${meter.calls.filter((c) => !c.ok).length} failed)`);
}

// Agreement over every game that has both files, from the files alone (each slot's candidates are the
// shortlist the first labeller recorded), so it does not move when the library does.
const perGame: AgreementFile["games"] = {};
const all: SlotPair[] = [];
let second = "";
for (const g of matchGames()) {
  const s = loadSecond(g.id);
  if (!s) continue;
  second = s.labelledBy;
  const pairs = pairsFromFiles(loadGold(g.id), s);
  perGame[g.id] = agreementOf(pairs);
  all.push(...pairs);
}
if (!all.length) throw new Error("no second labeller files yet");
const out: AgreementFile = { first: loadGold(matchGames()[0]!.id).labelledBy, second, about: AGREEMENT_ABOUT, games: perGame, overall: agreementOf(all) };
writeFileSync(path.join(GOLD_DIR, "agreement.json"), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify({ games: perGame, overall: out.overall }, null, 1));
