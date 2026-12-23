/**
 * The "playtest" stage: one full playthrough per seed by the mid-skill bot on
 * a freshly generated world, reported as PlaytestResult rows plus issues a
 * repair model can act on (where the bot got stuck, on what, and why).
 */
import type { BuiltWorld, Difficulty, GameSpec, Issue } from "@gen/spec";
import { createSim } from "@gen/sim";
import type { VerifyStage } from "../pipeline";
import { Bot, type PlaytestRun, type Wallet } from "./bot";
import type { PlanHints } from "./brain";
import { dyn, issue, timed, placePath, playCap, worldFor } from "./shared";
import { openPlaytestStage } from "./open/stage";
import { carelessPushes } from "./careless";
import { permadeathIssues } from "./permadeath";
import { OPENING_SECONDS, openingIssues } from "./opening";
import { keepOf } from "./keep";
import { namedGoods, shopPriceIssues } from "./human/shops";
import { keepOrder } from "./world";
import { enemyCost, hazardFalls, hazardWords, regionTally } from "./hurt";

export interface PlayOptions {
  seed: number;
  skill?: "low" | "mid" | "high";
  maxSeconds?: number;
  balance?: Record<string, number>;
  hints: PlanHints;
  trace?: boolean;
  /** Failed attempts at a boss before giving up (default 2: auto-balance measures fights itself). */
  maxBossAttempts?: number;
  /** A person at the controls (human/human.ts). */
  human?: import("./human/human").Human;
  /** Wall-clock end of the run (BotOptions.deadline); absent, bounded by simulated time only. */
  deadline?: number;
}

export function playthrough(spec: GameSpec, world: BuiltWorld, o: PlayOptions): { bot: Bot; run: PlaytestRun } {
  const sim = createSim({ spec, world, seed: o.seed, balance: o.balance });
  const tally = regionTally(sim);
  const bot = new Bot(sim, spec, { onEvents: tally.take, seed: o.seed, skill: o.skill ?? "mid", maxSeconds: playCap(spec, o.maxSeconds), hints: o.hints, trace: o.trace, maxBossAttempts: o.maxBossAttempts ?? 2, human: o.human, ...(o.deadline !== undefined ? { deadline: o.deadline } : {}) });
  const run = bot.run();
  tally.attach(run.regions);
  return { bot, run };
}

/** Issues for one playtest: softlocks with their place and objective, unreachable ledges, missing spawns. */
export function runIssues(spec: GameSpec, world: BuiltWorld, run: PlaytestRun, opts: { balanceLater: boolean; label?: string }): Issue[] {
  const r = run.result;
  const out: Issue[] = [];
  const tag = opts.label ? `${opts.label} ` : "";
  if (r.outcome === "won") return out;
  const st = r.stuck;
  const place = st ? placePath(spec, world, st.area, st.x, st.y) : { path: "", where: "" };
  const note = st?.note ?? "";
  const obj = st?.objective ?? "";
  switch (r.outcome) {
    case "error":
      out.push(issue("playtest.bot_error", "", `${tag}Playtest (seed ${r.seed}) crashed: ${(r.error ?? "").split("\n")[0]}.`, "This is an engine bug, not a spec problem; report it."));
      break;
    case "timeout":
      out.push(issue("playtest.timeout", place.path, `${tag}Playtest (seed ${r.seed}) ran out of time after ${r.seconds}s of play, at ${place.where}, while working on: ${obj}.`,
        `Shorten the route to ${obj.split(":").pop()?.trim() || "the goal"} or make it clearer; a mid-skill player should finish well inside ${Math.round(r.seconds / 60)} minutes.`));
      break;
    case "lost":
      out.push(issue("playtest.lost", place.path, `${tag}The mid-skill bot lost (seed ${r.seed}) at ${place.where}: ${note}.`,
        opts.balanceLater ? "Auto-balance will try to bring this fight into range." : "Lower the boss's toughness or attack power, or give the player a heal before the fight.",
        opts.balanceLater ? "warn" : "error"));
      break;
    case "softlock": {
      const boss = endedAtBoss(r) ? Object.entries(r.bossFights).find(([ref, f]) => !f.won && new RegExp(`defeat ${ref}\\b`).test(obj))?.[0] : undefined;
      if (boss && /no progress/.test(note)) {
        // Stuck while fighting a boss it keeps losing to (a tough boss that sends it back each fall): a loss at that
        // boss, which balance and the human stage steer, not a way that does not open.
        out.push(issue("playtest.lost", place.path, `${tag}The mid-skill bot lost (seed ${r.seed}) at ${place.where}: it kept falling to boss ${boss} (${r.bossFights[boss]!.attempts} attempts) and made no progress.`,
          opts.balanceLater ? "Auto-balance will try to bring this fight into range." : "Lower the boss's toughness or attack power, or give the player a heal before the fight.",
          opts.balanceLater ? "warn" : "error"));
      } else if (/has no spawn|no reachable source|Nothing in the built world|Nothing the bot can reach|Nothing grants|no plan for objective|not active/.test(note)) {
        out.push(issue("playtest.objective_stuck", place.path || objectivePath(spec, obj), `${tag}Playtest (seed ${r.seed}) is stuck on "${obj}" in ${place.where}: ${note}`,
          `Make sure what "${obj}" needs is placed in a region the player reaches (an NPC's region and landmark, a treasure beat for the item, an object with that flag).`));
      } else if (/no jump route|none landed|no walkable path|cannot reach/.test(note)) {
        out.push(issue("playtest.unreachable", place.path, `${tag}Playtest (seed ${r.seed}): from ${place.where} the bot cannot reach the next goal of "${obj}": ${note}.`,
          `In that region, lower the ledge or narrow the gap on the way (or move the ability that crosses it earlier); required jumps must stay within the jump envelope.`));
      } else {
        out.push(issue("playtest.softlock", place.path, `${tag}Playtest (seed ${r.seed}) made no progress at ${place.where} while working on "${obj}": ${note}.`,
          `Check that the way on from ${place.where} opens: a door's requirement, a sealed room's enemies, or a puzzle the player can solve.`));
      }
      break;
    }
  }
  return out;
}

/**
 * A run that ended at a boss: lost there, or stuck (softlock, timeout) while working on defeating a boss it had fought
 * and not beaten. Either way the fight is what stopped it, and the boss is this stage's to tune (balance left bosses to
 * it). A tough boss the mid bot keeps dying to reads as "no progress" when its deaths send it back each time.
 */
export function endedAtBoss(r: { outcome: string; bossFights: Record<string, { won: boolean }>; stuck?: { objective: string } }): boolean {
  if (r.outcome === "lost") return true;
  if (r.outcome !== "softlock" && r.outcome !== "timeout") return false;
  const fought = Object.entries(r.bossFights).filter(([, f]) => !f.won).map(([ref]) => ref);
  return fought.some((ref) => new RegExp(`defeat ${ref}\\b`).test(r.stuck?.objective ?? ""));
}

function objectivePath(spec: GameSpec, objective: string): string {
  const m = /^(\w+) stage (\d+)/.exec(objective);
  if (!m) return "";
  const qi = spec.quests.findIndex((q) => q.id === m[1]);
  return qi >= 0 ? `quests[${qi}].stages[${Number(m[2]) - 1}].objective` : "";
}

/** Region health costs from the main run: deaths outside boss fights, or nothing at all. */
export function regionIssues(spec: GameSpec, run: PlaytestRun): Issue[] {
  const out: Issue[] = [];
  for (const [id, r] of Object.entries(run.regions)) {
    const ri = spec.regions.findIndex((x) => x.id === id);
    const reg = spec.regions[ri];
    if (!reg || reg.boss) continue;
    const share = r.damage / Math.max(1, r.maxHp);
    if (r.deaths > 0 || share > 2) {
      const cost = enemyCost(r, reg.enemies.map((e) => e.enemy));
      const hazards = hazardWords(hazardFalls(r));
      const foes = cost.falls > 0 || cost.damage * 2 >= r.damage;
      out.push(issue("playtest.region_hard", `regions[${ri}]`, `${id} cost the mid-skill bot ${r.deaths} deaths${hazards ? ` (${hazards})` : ""} and ${Math.round(share * 100)}% of its health in ${Math.round(r.seconds)}s.`,
        foes ? `Lower ${id}'s difficulty or thin its enemy mix; auto-balance scales the enemy damage there.` : `Its hazards did this, not its enemies: take a hazards beat out of ${id} or lower its difficulty. Auto-balance has no number for hazards.`));
    } else if (reg.enemies.length && share < 0.03 && r.seconds > 20) {
      out.push(issue("playtest.region_trivial", `regions[${ri}]`, `${id} cost the mid-skill bot almost nothing (${Math.round(share * 100)}% health in ${Math.round(r.seconds)}s).`,
        `Raise ${id}'s difficulty or add a gauntlet or ambush beat if it should threaten the player.`));
    }
  }
  return out;
}

/**
 * Shop prices against what the mid-skill bot actually held (#18): each shop's
 * cheapest item must be affordable before the first boss fight after the shop
 * is first reached (or by the end of the run when no boss follows), with the
 * currency at its peak by then (enemy drops, pickups, rewards). The static
 * check (world.shop_unaffordable) only compares prices with finite currency.
 *
 * With `fix`, a cheapest price above what was held is lowered to it (fixed,
 * warning): prices never change the built world, so the bot's run still holds.
 * When nothing at all was held, no price can fix it: the player starts with a
 * purse of that price instead (spec.player.items, fixed, warning). More money
 * at the start only widens what the player can do, so the run still holds.
 */
export function shopIssues(spec: GameSpec, wallet: Wallet, opts: { fix: boolean }): Issue[] {
  const out: Issue[] = [];
  const cur = wallet.currency;
  if (!cur || spec.open) return out;
  spec.npcs.forEach((n, ni) => {
    if (!n.shop.length) return;
    const met = wallet.marks.findIndex((m) => m.kind === "region" && m.id === n.region);
    if (met < 0) return;
    const boss = wallet.marks.slice(met + 1).find((m) => m.kind === "boss");
    const held = boss ? boss.peak : wallet.peak;
    let si = 0;
    n.shop.forEach((e, k) => { if (e.price < n.shop[si]!.price) si = k; });
    const e = n.shop[si]!;
    if (e.price <= held) return;
    const by = boss ? `before the fight with ${boss.id}` : "in the whole playthrough";
    const said = `${n.id}'s cheapest item, ${e.item}, costs ${e.price} ${cur}, but the mid-skill bot never held more than ${held} ${cur} ${by}, so a player reaching ${n.region} cannot buy anything there in time.`;
    if (opts.fix && held >= 1) {
      const old = e.price;
      e.price = held;
      const i = issue("playtest.shop_unaffordable", `npcs[${ni}].shop[${si}].price`, `${said} Lowered the price from ${old} to ${held}.`,
        `If ${old} mattered, give enemies in ${n.region} and the regions after it a ${cur} drop or put ${cur} on the way, and restore it.`);
      i.fixed = true;
      out.push(i);
    } else if (opts.fix) {
      // Nothing was held: a start purse that covers the cheapest item (one purse, the largest any shop needs).
      const start = spec.player.items.find((it) => it.item === cur);
      const had = start?.n ?? 0;
      if (had < e.price) {
        if (start) start.n = e.price;
        else spec.player.items.push({ item: cur, n: e.price });
      }
      const i = issue("playtest.shop_unaffordable", `npcs[${ni}].shop[${si}].price`, `${said} The player now starts with ${Math.max(had, e.price)} ${cur}.`,
        `Give enemies on the way a ${cur} drop or put ${cur} in chests before ${boss?.id ?? "the end"}, then remove the start purse.`);
      i.fixed = true;
      out.push(i);
    } else {
      out.push(issue("playtest.shop_unaffordable", `npcs[${ni}].shop[${si}].price`, said,
        `Give enemies on the way a ${cur} drop or put ${cur} in chests before ${boss?.id ?? "the end"}, or lower ${e.item}'s price.`));
    }
  });
  return out;
}

const SHOP_SKILL = { relaxed: "low", standard: "mid", tough: "high" } as const;

export function namedPrices(spec: GameSpec, wallets: readonly { who: string; wallet: Wallet; won: boolean }[], difficulty: Difficulty): Issue[] {
  const best = new Map<string, { price: number; found: Issue }>();
  const at = (s: GameSpec, path: string) => { const m = /^npcs\[(\d+)\]\.shop\[(\d+)\]/.exec(path)!; return { ni: Number(m[1]), good: s.npcs[Number(m[1])]!.shop[Number(m[2])]! }; };
  for (const w of wallets) {
    const trial = structuredClone(spec);
    for (const found of shopPriceIssues(trial, w.wallet, { difficulty, who: w.who, fix: true, won: true })) {
      if (!found.fixed || found.code !== "human.shop_named") continue;
      const { ni, good } = at(trial, found.path);
      const met = w.wallet.marks.findIndex((m) => m.kind === "region" && m.id === spec.npcs[ni]!.region);
      if (!w.won && !w.wallet.marks.slice(met + 1).some((m) => m.kind === "boss")) continue;
      const price = good.price;
      if (price < (best.get(found.path)?.price ?? Infinity)) best.set(found.path, { price, found });
    }
  }
  const out: Issue[] = [];
  const was = spec.npcs.map((n) => n.shop.map((e) => e.price));
  for (const [path, { price, found }] of best) {
    const { good } = at(spec, path);
    if (good.price <= price) continue;
    good.price = price;
    out.push({ ...found, code: "playtest.shop_unaffordable", severity: "warn" });
  }
  for (const [path, { price }] of best) {
    const { ni, good } = at(spec, path);
    out.push(...keepOrder(spec, ni, was[ni]!, was[ni]![spec.npcs[ni]!.shop.indexOf(good)]!, price, "playtest.shop_unaffordable"));
  }
  return out;
}

export const playtestStage: VerifyStage = {
  name: "playtest",
  kind: "dynamic",
  run(ctx) {
    timed(ctx, "playtest", () => {
    // Open worlds: per-mission runs and the survival ladder (docs/OPENWORLD.md, V2).
    if (ctx.spec.open) return openPlaytestStage(ctx);
    const d = dyn(ctx);
    const spec = ctx.spec;
    const seeds = ctx.options.seeds?.length ? ctx.options.seeds : [spec.meta.seed];
    // A revision keeping a stored balance (keep.ts): the game is played with it from the start, and it is where
    // balance and the human stage start from.
    const keep = keepOf(ctx);
    if (keep) ctx.report.balance = { ...keep.start };
    for (const seed of seeds) {
      const world = worldFor(ctx, seed);
      const { bot, run } = playthrough(spec, world, { seed, maxSeconds: ctx.options.maxSeconds, hints: d.hints, ...(keep ? { balance: { ...keep.start } } : {}) });
      d.runs.push(run);
      d.main ??= { bot, run, seed };
      ctx.report.playtests.push(run.result);
      ctx.report.issues.push(...runIssues(spec, world, run, { balanceLater: !ctx.options.noBalance }));
    }
    if (d.main) ctx.report.issues.push(...permadeathIssues(spec, d.main.run));
    if (d.main?.run.result.outcome === "won") {
      ctx.report.issues.push(...regionIssues(spec, d.main.run));
      const fixed = structuredClone(spec);
      const shops = shopIssues(fixed, d.main.bot.wallet, { fix: true });
      if (shops.some((i) => i.fixed)) ctx.spec = fixed;
      ctx.report.issues.push(...shops);
    }
    if (d.main && namedGoods(ctx.spec).size > 0) {
      const difficulty = spec.meta.difficulty;
      const skill = SHOP_SKILL[difficulty];
      const wallets = [{ who: "mid-skill bot", wallet: d.main.bot.wallet, won: d.main.run.result.outcome === "won" }];
      if (skill !== "mid") {
        const other = playthrough(spec, worldFor(ctx, d.main.seed), { seed: d.main.seed, skill, maxSeconds: ctx.options.maxSeconds, hints: d.hints, ...(keep ? { balance: { ...keep.start } } : {}) });
        wallets.push({ who: `${skill}-skill bot`, wallet: other.bot.wallet, won: other.run.result.outcome === "won" });
      }
      const fixed = structuredClone(ctx.spec);
      const named = namedPrices(fixed, wallets, difficulty);
      if (named.length) ctx.spec = fixed;
      ctx.report.issues.push(...named);
    }
    // The first minutes as a newcomer plays them (opening.ts): a fall outside a boss fight is a difficulty cliff.
    const first = seeds[0]!;
    const opening = playthrough(spec, worldFor(ctx, first), { seed: first, skill: "low", maxSeconds: OPENING_SECONDS, hints: d.hints, maxBossAttempts: 1 }).run;
    ctx.report.issues.push(...openingIssues(spec, opening));
    // Push-block puzzles must survive a careless player, not only the bot's planned pushes.
    ctx.report.issues.push(...carelessPushes(spec, worldFor(ctx, seeds[0]!), seeds[0]!).issues);
    });
  },
};
