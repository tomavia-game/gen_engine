/**
 * The human model's behaviours one by one (stream G, deliverable 9), on `Human` alone with scripted
 * inputs: no simulation. Each test isolates one behaviour by switching the others off in a copy of a
 * researched profile (`quiet`), and uses a settled person (an hour of play) unless it is about the
 * first minutes.
 */
import { describe, expect, it } from "vitest";
import { Button, HUMAN, NO_INPUT, type HumanProfile, type InputFrame } from "@gen/spec";
import { Human, OWED, type Moment, START_SHARE } from "./human";

const CALM: Moment = { hpFrac: 1, danger: false, steady: true };
const SETTLED = { minutesPlayed: 60 };
const frame = (o: Partial<InputFrame> = {}): InputFrame => ({ ...NO_INPUT, ...o });
/** A profile with every imperfection off except the ones a test puts back. */
const quiet = (p: HumanProfile, o: Partial<HumanProfile> = {}): HumanProfile => ({
  ...p, timingSd: 0, wrongPress: [0, 0], lapsePerMinute: 0, wrongWay: 0, detour: 1, attackUptime: 1, ...o,
});
const run = (h: Human, wants: InputFrame[], now: Moment | ((i: number) => Moment) = CALM): InputFrame[] =>
  wants.map((w, i) => h.filter(w, typeof now === "function" ? now(i) : now));
const repeat = (n: number, f: (i: number) => InputFrame): InputFrame[] => Array.from({ length: n }, (_, i) => f(i));
/** Ticks at which a button goes down. */
const edges = (out: InputFrame[], b: number): number[] => out.flatMap((f, i) => ((f.buttons & b) && !(i > 0 && out[i - 1]!.buttons & b) ? [i] : []));
/** One-tick presses of a button every `every` ticks. */
const taps = (n: number, b: number, every: number): InputFrame[] => repeat(n * every, (i) => frame({ buttons: i % every === 0 ? b : 0 }));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const sd = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const ticks = (s: number) => Math.round(s * 60);

describe("determinism", () => {
  const script = repeat(3000, (i) => frame({ moveX: (i >> 6) % 3 === 0 ? -1 : 1, buttons: (i % 9 === 0 ? Button.Attack : 0) | (i % 37 === 0 ? Button.Jump : 0) }));
  const play = (seed: number) => {
    const h = new Human(HUMAN.newcomer, seed);
    h.newPlace();
    const out = run(h, script, (i) => ({ hpFrac: i > 2000 ? 0.2 : 1, danger: i % 500 < 100, steady: i % 7 !== 0 }));
    return { out, tally: { ...h.tally }, jumps: [h.jumpError(), h.jumpError()], react: h.reactionFor(0.3) };
  };

  it("gives identical outputs for the same profile, seed and inputs", () => {
    expect(play(11)).toEqual(play(11));
  });

  it("gives different outputs for different seeds", () => {
    expect(JSON.stringify(play(11).out)).not.toEqual(JSON.stringify(play(12).out));
  });
});

describe("getting used to the controls", () => {
  const p = quiet(HUMAN.newcomer, { wrongPress: HUMAN.newcomer.wrongPress });
  const SEEDS = 300;

  it("presses the wrong button more in the first minute and on the first uses, less with use", () => {
    let early = 0;
    let late = 0;
    for (let s = 0; s < SEEDS; s++) {
      const h = new Human(p, s);
      run(h, taps(20, Button.Jump, 30));
      early += h.tally.wrong;
      run(h, taps(160, Button.Jump, 30));
      const before = h.tally.wrong;
      run(h, taps(20, Button.Jump, 30));
      late += h.tally.wrong - before;
    }
    const [first, learned] = p.wrongPress;
    // First 20 presses in the first 10 s: well above the learned rate. Presses 181-200: close to it.
    expect(early / (20 * SEEDS)).toBeGreaterThan(first * 0.6);
    expect(late / (20 * SEEDS)).toBeLessThan(learned * 1.6);
    expect(early).toBeGreaterThan(2.5 * late);
  });

  it("learns each button on its own: a new button is fumbled again after the controls have settled", () => {
    let jumpLate = 0;
    let dashFirst = 0;
    for (let s = 0; s < SEEDS; s++) {
      const h = new Human(p, s, SETTLED);
      run(h, taps(100, Button.Jump, 30));
      const w0 = h.tally.wrong;
      run(h, taps(10, Button.Jump, 30));
      jumpLate += h.tally.wrong - w0;
      const w1 = h.tally.wrong;
      run(h, taps(10, Button.Dash, 30));
      dashFirst += h.tally.wrong - w1;
    }
    expect(dashFirst).toBeGreaterThan(2 * jumpLate);
  });

  it("presses later than meant more in the first minutes than once settled (minutesPlayed)", () => {
    const q = quiet(HUMAN.newcomer, { timingSd: HUMAN.newcomer.timingSd });
    const lateness = (o: { minutesPlayed?: number }) => {
      const d: number[] = [];
      for (let s = 0; s < 40; s++) {
        const out = run(new Human(q, s, o), taps(20, Button.Jump, 40));
        const e = edges(out, Button.Jump);
        expect(e).toHaveLength(20);
        e.forEach((t, k) => d.push(t - k * 40));
      }
      return mean(d);
    };
    const fresh = lateness({});
    const settled = lateness(SETTLED);
    // A settled person: the half-normal mean of the timing spread, |N(0, sd)| = sd * sqrt(2 / pi).
    expect(settled).toBeGreaterThan(ticks(q.timingSd) * 0.8 * 0.85);
    expect(settled).toBeLessThan(ticks(q.timingSd) * 0.8 * 1.15);
    expect(fresh).toBeGreaterThan(settled * 1.3);
  });
});

describe("delay at each step", () => {
  const p = quiet(HUMAN.average);
  const wait = ticks(p.moveLatency);
  // A start from rest is one movement, a reversal two: a start takes START_SHARE of the latency.
  const start = Math.round(wait * START_SHARE);

  it("starts moving late, by the start's share of moveLatency", () => {
    const out = run(new Human(p, 1, SETTLED), repeat(60, () => frame({ moveX: 1 })));
    const first = out.findIndex((f) => f.moveX !== 0);
    expect(first).toBe(start);
    expect(out.slice(first).every((f) => f.moveX === 1)).toBe(true);
  });

  it("reverses moveLatency late, stopping first instead of carrying on the old way", () => {
    const h = new Human(p, 1, SETTLED);
    run(h, repeat(60, () => frame({ moveX: 1 })));
    const out = run(h, repeat(60, () => frame({ moveX: -1 })));
    expect(out.slice(0, wait).every((f) => f.moveX === 0)).toBe(true);
    expect(out.slice(wait).every((f) => f.moveX === -1)).toBe(true);
  });

  it("stops at once", () => {
    const h = new Human(p, 1, SETTLED);
    run(h, repeat(60, () => frame({ moveX: 1 })));
    expect(h.filter(frame(), CALM).moveX).toBe(0);
  });

  it("starts late again after standing still, even in the same direction", () => {
    const h = new Human(p, 1, SETTLED);
    run(h, repeat(60, () => frame({ moveX: 1 })));
    run(h, repeat(60, () => frame()));
    const out = run(h, repeat(60, () => frame({ moveX: 1 })));
    expect(out.findIndex((f) => f.moveX !== 0)).toBe(start);
  });

  it("does not add the latency to a stop of a tick or two (the bot's own jitter)", () => {
    const h = new Human(p, 1, SETTLED);
    run(h, repeat(60, () => frame({ moveX: 1 })));
    const out = run(h, [frame(), frame({ moveX: 1 }), frame({ moveX: 1 })]);
    expect(out.map((f) => f.moveX)).toEqual([0, 1, 1]);
  });

  it("never lands a press early", () => {
    const q = quiet(HUMAN.newcomer, { timingSd: HUMAN.newcomer.timingSd * 2 });
    for (let s = 0; s < 30; s++) {
      const out = run(new Human(q, s), taps(30, Button.Jump, 45));
      const e = edges(out, Button.Jump);
      expect(e).toHaveLength(30);
      e.forEach((t, k) => expect(t).toBeGreaterThanOrEqual(k * 45));
    }
  });

  it("keeps a held button held for as long as the bot holds it, shifted by the same lateness", () => {
    const q = quiet(HUMAN.newcomer, { timingSd: HUMAN.newcomer.timingSd });
    const out = run(new Human(q, 3, SETTLED), [...repeat(20, () => frame({ buttons: Button.Jump })), ...repeat(40, () => frame())]);
    const held = out.filter((f) => f.buttons & Button.Jump).length;
    expect(held).toBe(20);
    expect(edges(out, Button.Jump)).toHaveLength(1);
  });
});

describe("press rate", () => {
  it("passes attack presses no faster than pressGap allows, however fast the bot offers them", () => {
    for (const base of Object.values(HUMAN)) {
      const p = quiet(base);
      const out = run(new Human(p, 5, SETTLED), taps(1800, Button.Attack, 2));
      const e = edges(out, Button.Attack);
      const gaps = e.slice(1).map((t, i) => t - e[i]!);
      expect(Math.min(...gaps), base.id).toBeGreaterThanOrEqual(Math.round(base.pressGap * 0.8 * 60));
      // With every offer taken once the gap has passed, the mean gap is pressGap (plus rounding up to the offer cadence).
      expect(mean(gaps), base.id).toBeGreaterThan(ticks(base.pressGap) - 1);
      expect(mean(gaps), base.id).toBeLessThan(ticks(base.pressGap) + 2);
    }
  });

  it("takes about attackUptime of the chances the gap leaves", () => {
    for (const base of Object.values(HUMAN)) {
      const p = quiet(base, { attackUptime: base.attackUptime });
      const h = new Human(p, 7, SETTLED);
      const out = run(h, taps(1500, Button.Attack, 60));
      const share = edges(out, Button.Attack).length / 1500;
      expect(share, base.id).toBeGreaterThan(base.attackUptime - 0.05);
      expect(share, base.id).toBeLessThan(base.attackUptime + 0.05);
      expect(h.tally.held).toBe(1500 - edges(out, Button.Attack).length);
    }
  });

  it("treats a held button as one press, not a stream of them", () => {
    const p = quiet(HUMAN.average, { attackUptime: HUMAN.average.attackUptime });
    let pressed = 0;
    for (let s = 0; s < 200; s++) {
      const out = run(new Human(p, s, SETTLED), repeat(600, () => frame({ buttons: Button.Attack })));
      const e = edges(out, Button.Attack);
      expect(e.length).toBeLessThanOrEqual(1);
      if (e.length) {
        // Held from the press to the end, like the bot's.
        expect(out.slice(e[0]!).every((f) => f.buttons & Button.Attack)).toBe(true);
        pressed++;
      }
    }
    // A held button is one chance to attack: taken at about the uptime.
    expect(pressed / 200).toBeGreaterThan(p.attackUptime - 0.1);
    expect(pressed / 200).toBeLessThan(p.attackUptime + 0.1);
  });
});

describe("not playing perfectly", () => {
  it("has lapses at about the profile's rate, and a lapse freezes the output", () => {
    const p = quiet(HUMAN.average, { lapsePerMinute: 3 });
    let lapses = 0;
    let frozen = 0;
    const minutes = 10;
    for (let s = 0; s < 8; s++) {
      const h = new Human(p, s, SETTLED);
      // The aim changes every tick, so a frozen output is visible.
      const wants = repeat(minutes * 3600, (i) => frame({ moveX: 1, aimX: 1 + (i % 5) }));
      const out = run(h, wants);
      lapses += h.tally.lapses;
      out.forEach((f, i) => {
        if (f.aimX !== wants[i]!.aimX) {
          frozen++;
          expect(f).toBe(out[i - 1]);
        }
      });
    }
    const expected = 8 * minutes * p.lapsePerMinute;
    expect(lapses).toBeGreaterThan(expected * 0.8);
    expect(lapses).toBeLessThan(expected * 1.2);
    // A lapse lasts lapseSeconds on average (0.6 to 1.4 times it). The frozen tick that happens to
    // equal the new aim is not counted, so allow a little under.
    expect(frozen / lapses).toBeGreaterThan(ticks(p.lapseSeconds) * 0.7);
    expect(frozen / lapses).toBeLessThan(ticks(p.lapseSeconds) * 1.15);
  });

  it("panics below panicAt: more wrong presses, more lapses and later presses", () => {
    const p = quiet(HUMAN.newcomer, { wrongPress: HUMAN.newcomer.wrongPress, lapsePerMinute: HUMAN.newcomer.lapsePerMinute, timingSd: HUMAN.newcomer.timingSd });
    const at = (hpFrac: number) => {
      let wrong = 0;
      let lapses = 0;
      const late: number[] = [];
      for (let s = 0; s < 120; s++) {
        const h = new Human(p, s, SETTLED);
        run(h, taps(60, Button.Jump, 30)); // past the first uses
        const w0 = h.tally.wrong;
        const out = run(h, taps(200, Button.Jump, 30), { ...CALM, hpFrac });
        wrong += h.tally.wrong - w0;
        lapses += h.tally.lapses;
        // Lateness of presses that came through in their own slot.
        for (const t of edges(out, Button.Jump)) if (t % 30 < 20) late.push(t % 30);
      }
      return { wrong, lapses, late: mean(late) };
    };
    const calm = at(p.panicAt + 0.2);
    const panic = at(p.panicAt - 0.1);
    expect(panic.wrong / calm.wrong).toBeGreaterThan(p.panicMul * 0.75);
    expect(panic.wrong / calm.wrong).toBeLessThan(p.panicMul * 1.3);
    expect(panic.lapses).toBeGreaterThan(calm.lapses);
    expect(panic.late / calm.late).toBeGreaterThan(p.panicMul * 0.8);
  });

  it("mistimes a worked-out jump by about the profile's spread, early as often as late", () => {
    for (const base of Object.values(HUMAN)) {
      const h = new Human(base, 9, SETTLED);
      h.filter(frame(), CALM);
      const errs = Array.from({ length: 4000 }, () => h.jumpError());
      expect(Math.abs(mean(errs)), base.id).toBeLessThan(base.timingSd * 0.08);
      expect(sd(errs), base.id).toBeGreaterThan(base.timingSd * 0.92);
      expect(sd(errs), base.id).toBeLessThan(base.timingSd * 1.08);
      expect(errs.filter((e) => e < 0).length / errs.length).toBeGreaterThan(0.45);
    }
  });

  it("mistimes jumps more while panicking", () => {
    const h = new Human(HUMAN.newcomer, 9, SETTLED);
    h.filter(frame(), { ...CALM, hpFrac: 0.1 });
    const errs = Array.from({ length: 4000 }, () => h.jumpError());
    expect(sd(errs)).toBeGreaterThan(HUMAN.newcomer.timingSd * HUMAN.newcomer.panicMul * 0.92);
  });
});

describe("reading", () => {
  const p = quiet(HUMAN.average);

  it("takes longer to read a longer instruction, and nothing for no text", () => {
    const h = new Human(p, 1);
    expect(h.readFor("")).toBe(0);
    expect(h.readFor("   ")).toBe(0);
    expect(h.readFor("Go to the mill")).toBeCloseTo(p.readOrient + 4 / p.readWordsPerSecond, 9);
    const a = h.readFor("Talk to Fen");
    const b = h.readFor("Talk to Fen at the bakery in Lowmarsh, then bring her the flour");
    expect(b - a).toBeCloseTo(10 / p.readWordsPerSecond, 9);
    // Slower readers take longer over the same words.
    expect(new Human(HUMAN.newcomer, 1).readFor("Talk to Fen")).toBeGreaterThan(new Human(HUMAN.practised, 1).readFor("Talk to Fen"));
  });

  it("stops the output for the pause asked for, then goes on", () => {
    const h = new Human(p, 1, SETTLED);
    run(h, repeat(60, () => frame({ moveX: 1, buttons: 0 })));
    h.pause(2);
    const out = run(h, repeat(300, () => frame({ moveX: 1 })));
    const still = out.findIndex((f) => f.moveX !== 0);
    expect(out.slice(0, ticks(2)).every((f) => f.moveX === 0 && f.buttons === 0)).toBe(true);
    // Going on again is a start: it takes the hands' latency.
    expect(still).toBe(ticks(2) + Math.round(ticks(p.moveLatency) * START_SHARE));
    expect(h.tally.readSeconds).toBe(2);
  });

  it("never starts a pause in danger or in the air, and starts it at the first safe moment", () => {
    for (const unsafe of [{ danger: true }, { steady: false }]) {
      const h = new Human(p, 1, SETTLED);
      h.pause(1);
      const out = run(h, repeat(200, () => frame({ moveX: 1 })), (i) => (i < 100 ? { ...CALM, ...unsafe } : CALM));
      expect(out.slice(ticks(p.moveLatency), 100).every((f) => f.moveX === 1)).toBe(true);
      // In danger part of it was read on the move (OWED.overlap); in the air none was.
      const left = unsafe.danger ? Math.round(60 - 100 * OWED.overlap) : 60;
      expect(out.slice(100, 100 + left - 1).every((f) => f.moveX === 0)).toBe(true);
      expect(out[100 + left + ticks(p.moveLatency) + 1]!.moveX).toBe(1);
    }
  });

  it("drops a pause when danger arrives, and does not take it up again", () => {
    const h = new Human(p, 1, SETTLED);
    run(h, repeat(60, () => frame({ moveX: 1 })));
    h.pause(3);
    const out = run(h, repeat(400, () => frame({ moveX: 1 })), (i) => (i >= 60 && i < 90 ? { ...CALM, danger: true } : CALM));
    expect(out.slice(0, 60).every((f) => f.moveX === 0)).toBe(true);
    // Danger ends the pause at once; moving again takes at most the hands' start latency.
    const back = out.findIndex((f, i) => i >= 60 && f.moveX === 1);
    expect(back).toBeGreaterThanOrEqual(60);
    expect(back).toBeLessThanOrEqual(60 + ticks(p.moveLatency));
    expect(out.slice(back).every((f) => f.moveX === 1)).toBe(true);
  });
});

describe("wayfinding", () => {
  it("sets off the wrong way in a new place at about the profile's chance, for wrongWaySeconds", () => {
    for (const base of Object.values(HUMAN)) {
      const p = quiet(base, { wrongWay: base.wrongWay });
      const wait = ticks(p.moveLatency);
      let wrong = 0;
      const N = 600;
      for (let s = 0; s < N; s++) {
        const h = new Human(p, s, SETTLED);
        h.newPlace();
        const out = run(h, repeat(ticks(p.wrongWaySeconds) + 60, () => frame({ moveX: 1 })));
        const back = out.filter((f) => f.moveX < 0).length;
        if (h.tally.wrongWays) {
          wrong++;
          // Reversed until wrongWaySeconds after arriving, less the time to start.
          expect(back).toBeGreaterThanOrEqual(ticks(p.wrongWaySeconds) - wait - 2);
          expect(back).toBeLessThanOrEqual(ticks(p.wrongWaySeconds));
        } else expect(back).toBe(0);
      }
      expect(wrong / N, base.id).toBeGreaterThan(base.wrongWay - 0.05);
      expect(wrong / N, base.id).toBeLessThan(base.wrongWay + 0.05);
    }
  });

  it("never goes the wrong way in danger", () => {
    const p = quiet(HUMAN.newcomer, { wrongWay: 1 });
    const h = new Human(p, 1, SETTLED);
    h.newPlace();
    const out = run(h, repeat(120, () => frame({ moveX: 1 })), { ...CALM, danger: true });
    expect(out.every((f) => f.moveX >= 0)).toBe(true);
  });

  it("adds about (detour - 1) of travel time in a new place by looking around, and stops once the place is known", () => {
    for (const base of Object.values(HUMAN)) {
      const p = quiet(base, { detour: base.detour });
      const h = new Human(p, 1, SETTLED);
      h.newPlace();
      const moving = 60 * 60;
      let t = 0;
      let moved = 0;
      while (moved < moving) {
        if (h.filter(frame({ moveX: 1 }), CALM).moveX) moved++;
        t++;
      }
      // The restarts after each pause are part of the cost. Up to 1.2 s of looking may still be owed at the end.
      expect(t / moved, base.id).toBeGreaterThan(base.detour - 0.03);
      expect(t / moved, base.id).toBeLessThan(base.detour + 0.015);
      expect(h.tally.lookSeconds, base.id).toBeGreaterThan((base.detour - 1) * 60 * 0.6);
      // (The restarts are part of that cost but are not counted as looking.)
      h.knownPlace();
      const look = h.tally.lookSeconds;
      run(h, repeat(3600, () => frame({ moveX: 1 })));
      // At most the debt carried over from the new place (under 1.2 s) is still paid.
      expect(h.tally.lookSeconds - look).toBeLessThan(1.3);
    }
  });

  it("does not look around in danger", () => {
    const p = quiet(HUMAN.newcomer, { detour: 2 });
    const h = new Human(p, 1, SETTLED);
    h.newPlace();
    run(h, repeat(3600, () => frame({ moveX: 1 })), { ...CALM, danger: true });
    expect(h.tally.lookSeconds).toBe(0);
  });
});

describe("learning a pattern", () => {
  it("knows a kind of warning better with each sighting, at the profile's pace", () => {
    for (const p of Object.values(HUMAN)) {
      const h = new Human(p, 1);
      expect(h.familiarity("slam")).toBe(0);
      const before: number[] = [];
      for (let i = 0; i < p.learnExposures; i++) before.push(h.see("slam"));
      // see() returns what was known when the warning appeared.
      expect(before[0]).toBe(0);
      for (let i = 1; i < before.length; i++) expect(before[i]!).toBeGreaterThan(before[i - 1]!);
      expect(h.familiarity("slam")).toBeCloseTo(1 - Math.exp(-1), 9);
      // Kinds are learned separately.
      expect(h.familiarity("sweep")).toBe(0);
    }
    // Practised players learn in fewer sightings.
    const after3 = (p: HumanProfile) => {
      const h = new Human(p, 1);
      for (let i = 0; i < 3; i++) h.see("x");
      return h.familiarity("x");
    };
    expect(after3(HUMAN.practised)).toBeGreaterThan(after3(HUMAN.average));
    expect(after3(HUMAN.average)).toBeGreaterThan(after3(HUMAN.newcomer));
  });

  it("notices, reacts and picks a way out better the better it knows a warning", () => {
    for (const p of Object.values(HUMAN)) {
      const h = new Human(p, 1, SETTLED);
      h.filter(frame(), CALM);
      expect(h.noticeChance(0)).toBeCloseTo(p.notice[0], 9);
      expect(h.noticeChance(1)).toBeCloseTo(p.notice[1], 9);
      expect(h.noticeChance(0.5)).toBeGreaterThan(h.noticeChance(0));
      expect(h.dodgeSkill(1)).toBeGreaterThan(h.dodgeSkill(0));
      expect(h.dodgeSkill(0)).toBeCloseTo(p.dodgeSkill[0], 6);
      const r0 = mean(Array.from({ length: 3000 }, () => h.reactionFor(0)));
      const r1 = mean(Array.from({ length: 3000 }, () => h.reactionFor(1)));
      expect(r1).toBeLessThan(r0);
      // The spread is skewed slow: mean factor 1 + 0.1 * 0.4 = 1.04.
      expect(r1).toBeGreaterThan(p.reaction * 0.98);
      expect(r1).toBeLessThan(p.reaction * 1.1);
      expect(r0 / r1).toBeCloseTo((p.reaction + p.unfamiliarExtra) / p.reaction, 1);
      // Reactions are never faster than 0.85 of the profile's.
      expect(Math.min(...Array.from({ length: 500 }, () => h.reactionFor(1)))).toBeGreaterThanOrEqual(p.reaction * 0.85 - 1e-9);
    }
  });

  it("orders the profiles: a practised player sees, reacts and dodges better than an average one, an average one than a newcomer", () => {
    const at = (p: HumanProfile, f: number) => {
      const h = new Human(p, 1, SETTLED);
      h.filter(frame(), CALM);
      return { notice: h.noticeChance(f), dodge: h.dodgeSkill(f), react: mean(Array.from({ length: 2000 }, () => h.reactionFor(f))) };
    };
    for (const f of [0, 0.5, 1]) {
      const [n, a, pr] = [at(HUMAN.newcomer, f), at(HUMAN.average, f), at(HUMAN.practised, f)];
      expect(pr.notice).toBeGreaterThan(a.notice);
      expect(a.notice).toBeGreaterThan(n.notice);
      expect(pr.dodge).toBeGreaterThan(a.dodge);
      expect(a.dodge).toBeGreaterThan(n.dodge);
      expect(pr.react).toBeLessThan(a.react);
      expect(a.react).toBeLessThan(n.react);
    }
  });
});

describe("menus", () => {
  it("passes menu and dialogue commands through untouched, even in a lapse", () => {
    const h = new Human(quiet(HUMAN.newcomer, { lapsePerMinute: 600 }), 1);
    const ui = frame({ ui: { type: "dialogue_advance" } });
    for (let i = 0; i < 100; i++) expect(h.filter(ui, CALM)).toBe(ui);
  });
});

describe("reading under pressure (owed reading is capped and read on the move)", () => {
  it("does not spend reading owed during a fight in one block afterwards", () => {
    const h = new Human(quiet(HUMAN.average), 1, SETTLED);
    const fight: Moment = { ...CALM, danger: true };
    // Two long lines arrive mid-fight: 20 seconds' worth of reading at a standstill.
    h.pause(10);
    h.pause(10);
    run(h, repeat(ticks(2), () => frame({ moveX: 1 })), fight);
    const after = run(h, repeat(ticks(10), () => frame({ moveX: 1 })), CALM);
    const stood = after.filter((f) => f.moveX === 0).length;
    expect(stood).toBeGreaterThan(0);
    expect(stood).toBeLessThanOrEqual(ticks(OWED.max));
  });
  it("pays what is owed off while moving under pressure", () => {
    const h = new Human(quiet(HUMAN.average), 1, SETTLED);
    h.pause(1);
    run(h, repeat(ticks(1 / OWED.overlap + 0.5), () => frame({ moveX: 1 })), { ...CALM, danger: true });
    expect(run(h, repeat(30, () => frame({ moveX: 1 })), CALM).filter((f) => f.moveX === 0).length).toBeLessThan(15);
  });
  it("still stops in full for a long read when it is safe", () => {
    const h = new Human(quiet(HUMAN.average), 1, SETTLED);
    h.pause(6);
    expect(run(h, repeat(ticks(8), () => frame({ moveX: 1 })), CALM).filter((f) => f.moveX === 0).length).toBeGreaterThanOrEqual(ticks(6) - 2);
  });
});

describe("work is not a fight", () => {
  it("lets mining presses through at the bot's rate, with slips only, and holds fight presses to the person's rate", () => {
    const p = quiet(HUMAN.newcomer, { attackUptime: 0.55 });
    const press = (work: boolean) => edges(run(new Human(p, 3, SETTLED), taps(60, Button.Attack, 6), { ...CALM, work }), Button.Attack).length;
    expect(press(true)).toBe(60);
    expect(press(false)).toBeLessThan(30);
    // Wrong presses still apply at work.
    const slip = quiet(HUMAN.newcomer, { wrongPress: [0.3, 0.3] });
    expect(edges(run(new Human(slip, 3, SETTLED), taps(100, Button.Attack, 6), { ...CALM, work: true }), Button.Attack).length).toBeLessThan(90);
  });
});

describe("reading a guide line", () => {
  it("reads the how line in full once, the instruction when it is new, and nothing when only a count changed", () => {
    const h = new Human(HUMAN.average, 1);
    const how = "Stand next to it and hit it with {attack}. What it drops goes into your bag.";
    const first = h.readGuide("Mine 14 Stone in Greenhollow.", "", how);
    expect(first).toBeCloseTo(h.readFor(`Mine 14 Stone in Greenhollow. ${how}`), 5);
    // The same line again reads nothing.
    expect(h.readGuide("Mine 14 Stone in Greenhollow.", "", how)).toBe(0);
    // A count the guide keeps in the line ("(2 left)", sim/src/guide/plan.ts) is read once; when only the count moves, nothing.
    expect(h.readGuide("Defeat every enemy in Lowmarsh Village (2 left).", "", how)).toBeGreaterThan(0);
    expect(h.readGuide("Defeat every enemy in Lowmarsh Village (1 left).", "", how)).toBe(0);
    expect(h.readGuide("Mine 13 Stone in Greenhollow.", "", how)).toBe(0);
    const next = h.readGuide("Chop 3 Oak Logs in Greenhollow.", "", how);
    expect(next).toBeCloseTo(h.readFor("Chop 3 Oak Logs in Greenhollow."), 5);
  });
});
