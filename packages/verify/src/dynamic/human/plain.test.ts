/**
 * A player who cannot plan (human/plain.ts): off by default and then nothing moves; on, it steps out of warnings
 * the shortest way without trying inputs on a copy of the game, and the Bit Bounce boss is harder for it.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Flag, HUMAN, parseSpec, type EntityView, type GameSpec, type Telegraph } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import { playthrough } from "../playtest";
import { planHints } from "../shared";
import { humanFight, plainFight, type HumanFight } from "./fight";
import { Human } from "./human";
import { PlainDodge, type PlainView } from "./plain";

const raw = JSON.parse(readFileSync(new URL("./fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const REF = "metastable";

function setup() {
  const st = runStatic(parseSpec(raw.spec), {});
  const spec: GameSpec = st.spec;
  const seed = spec.meta.seed;
  const world = buildWorld(spec, seed);
  const hints = planHints({ static: st });
  const at = playthrough(spec, world, { seed, hints }).bot.bossStarts.find((s) => s.ref === REF)!;
  return { spec, seed, world, hints, at };
}

const facts = (f: HumanFight) => f.attempts.map((a) => ({ won: a.won, seconds: a.seconds, hpLostPct: a.hpLostPct, bossLeftPct: a.bossLeftPct, hurt: a.hurt }));
const digest = (f: HumanFight) => createHash("sha256").update(JSON.stringify({ a: facts(f), tally: f.human.tally })).digest("hex").slice(0, 16);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

describe("a player who cannot plan", () => {
  const s = setup();
  const avg = HUMAN.average;
  const fight = (plain: boolean, balance: Record<string, number>, i: number, tries = 1) =>
    (plain ? plainFight : humanFight)(s.spec, s.world, REF, s.at.at, balance, avg, s.seed * 31 + i, s.hints, { tries, minutesPlayed: 1.5 });

  it("is off by default, and then the fight is exactly as before the option existed", () => {
    // Recorded on 007a97e8, the tree just before human/plain.ts was merged (it has the body-width floor for tall
    // bosses, which changed this fight), and again on 1e3d46e2 after the merged change that keeps a boss harmless
    // through its intro (human/plain.ts untouched in between): the average person on Bit Bounce, as written and shipped.
    // And again after the stalk rule that applies only while the player is cornered (review 5, n3): a tall stalking
    // boss now walks up to a player in the open, which changes these fights; plain.ts and combat.ts unchanged.
    // A sim change that touches this fight moves these; re-record them only with plain.ts and combat.ts unchanged.
    // And again for the body rule (FEEL.bossBodyInAttackOnly, on; stream C), plain.ts and combat.ts unchanged: with
    // the body harmless outside its body attacks, the fight as written is won in 27.6 s at 33% of the health (was
    // 31 s, 38%; digest 12bd3d48dd4406a0), and as shipped the first try is lost at 74 s with the boss at 32% and the
    // second won in 86.9 s (was one try won in 90.5 s at 98% of the health; digest 1f25084c13028fb5).
    const written = fight(false, {}, 0, 2);
    const shipped = fight(false, raw.balance, 0, 2);
    expect(written.human.plain).toBe(false);
    expect(digest(written)).toBe("15efa61d1c623211");
    expect(digest(shipped)).toBe("cf4bdf8a83f7f40b");
    expect(shipped.attempts.map((a) => [a.won, Math.round(a.seconds * 10) / 10, Math.round(a.bossLeftPct)])).toEqual([[false, 74, 32], [true, 86.9, 0]]);
  }, 60_000);

  it("never tries inputs on a copy of the game, and does worse against the shipped Bit Bounce boss than the planner", () => {
    const seeds = [0, 1, 2];
    const plans = seeds.map((i) => fight(false, raw.balance, i, 2));
    const plain = seeds.map((i) => fight(true, raw.balance, i, 2));
    const won = (fs: HumanFight[]) => fs.filter((f) => f.won).length;
    const left = (fs: HumanFight[]) => mean(fs.flatMap((f) => f.attempts.map((a) => a.bossLeftPct)));
    expect(won(plain)).toBeLessThanOrEqual(won(plans));
    expect(left(plain)).toBeGreaterThan(left(plans));
  }, 120_000);

  it("is deterministic for a seed", () => {
    const a = fight(true, raw.balance, 4, 2);
    const b = fight(true, raw.balance, 4, 2);
    expect(digest(a)).toBe(digest(b));
    expect(a.human.plain).toBe(true);
  }, 60_000);

  it("survives longer when the boss's damage is eased", () => {
    const hp = { [`${REF}.hp`]: 3.76 };
    const secs = (dmg: number) => mean([0, 1, 2].map((i) => fight(true, { ...hp, [`${REF}.damage`]: dmg }, i).attempts[0]!.seconds));
    expect(secs(0.5)).toBeGreaterThan(secs(1) * 1.3);
  }, 120_000);
});

describe("the plain way out of a warning", () => {
  const me = { id: 1, kind: "player", x: 10, y: 10, w: 0.8, h: 0.8, flags: 0, vx: 0, vy: 0 } as unknown as EntityView;
  const circle = (x: number, r: number): Telegraph => ({ shape: "circle", x, y: 10, r, w: 0, dir: 0, t: 0.3 });
  const view = (tg: Telegraph, fam = 1): PlainView => ({
    side: true, px: me.x, py: me.y, me, tick: 0, shots: [], entities: [me],
    tells: [{ key: "a", tg, left: 0.5, fam }], jumpHeight: 0, speed: 5,
    inside: (t, x, y, pad) => Math.hypot(x - t.x, y - t.y) <= t.r + pad,
    solidAt: () => false, bodyY: (e) => e.y,
  });

  it("is the shortest one it can see, kept while the warning shows, and sometimes the wrong one", () => {
    let wrong = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const d = new PlainDodge(new Human(HUMAN.newcomer, seed, { plain: true }));
      const m = d.decide(view(circle(9, 2), 0))!;
      expect(m.jump).toBe(false);
      if (m.move.x < 0) wrong++;
      else expect(m.move).toEqual({ x: 1, y: 0 });
      // The same warning next tick: the same choice.
      expect(d.decide({ ...view(circle(9, 2), 0), tick: 1 })!.move).toEqual(m.move);
    }
    // The newcomer's wrong-press rate for a new warning is about one in ten.
    expect(wrong).toBeGreaterThan(5);
    expect(wrong).toBeLessThan(45);
  });

  it("does nothing about a warning it is not in, and walks off a body on top of it", () => {
    const d = new PlainDodge(new Human(HUMAN.average, 3, { plain: true }));
    expect(d.decide(view(circle(30, 2)))).toBeNull();
    const boss = { id: 2, kind: "boss", ref: "b", x: 10.5, y: 10, w: 2, h: 2, flags: Flag.Hostile, hp: 10, vx: 0, vy: 0, anim: "move" } as unknown as EntityView;
    const v = { ...view(circle(30, 2)), entities: [me, boss] };
    expect(d.decide(v)!.move.x).toBeLessThan(0);
  });
});
