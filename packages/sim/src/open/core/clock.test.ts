import { describe, expect, it } from "vitest";
import { CLOCK, Button, type SimEvent } from "@gen/spec";
import { run, tap } from "../../testing";
import { core } from "./data";
import { dayLength, sunAt } from "./clock";
import { live, openGame, openSpec, place, rule } from "./test-helpers";
import { spawnObject } from "../../objects";
import { spawnEnemy } from "../../spawn";

const flagRule = (id: string, on: string, n: number, flag: string) => rule({ id, on, n, do: [{ do: "set_flag", ref: flag }], once: true });

describe("clock", () => {
  it("advances 24 hours per CLOCK.dayLength seconds and wraps into the next day", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const len = dayLength(g);
    expect(len).toBe(CLOCK.dayLength[g.spec.open!.clock.dayLength - 1]);
    const h0 = core(g).hour;
    run(g, 60 * 10);
    expect(core(g).hour - h0).toBeCloseTo((10 * 24) / len, 1);
    g.inject({ hour: 23.9 });
    run(g, Math.ceil(((0.2 * len) / 24) * 60));
    expect(core(g).day).toBe(2);
    expect(g.state.open!.clock.day).toBe(2);
    expect(g.state.open!.clock.hour).toBeLessThan(1);
  });

  it("phase changes emit clock events, fire night_began and day_began, and set the open area's lighting", () => {
    const spec = openSpec("open_sundered_vale", true, (s) => {
      s.rules = [flagRule("n", "night_began", 0, "saw_night"), flagRule("d", "day_began", 2, "saw_day2"), flagRule("t", "time_of_day", 21, "saw_21")];
    });
    const g = openGame(spec);
    g.inject({ hour: 19.9 });
    const len = dayLength(g);
    const ev: SimEvent[] = run(g, Math.ceil(((1.3 * len) / 24) * 60));
    expect(ev.some((e) => e.t === "clock" && e.phase === "night")).toBe(true);
    expect(g.state.flags.saw_night).toBe(true);
    expect(g.state.flags.saw_21).toBe(true);
    expect(g.state.lighting).toBe("night");
    expect(g.state.open!.clock.phase).toBe("night");
    expect(g.state.open!.clock.sun).toBeLessThan(0.2);
    g.inject({ hour: 4.95 });
    run(g, Math.ceil(((0.2 * len) / 24) * 60));
    expect(g.state.flags.saw_day2).toBeUndefined();
    expect(g.state.open!.clock.phase).toBe("dawn");
  });

  it("set_time moves the clock forward and the hour and night conditions read it", () => {
    const spec = openSpec("open_saltmarrow", true, (s) => {
      s.rules = [
        rule({ id: "late", on: "game_start", ref: "", n: 0, if: [], do: [{ do: "set_time", ref: "", n: 22, at: "", text: "" }], once: true }),
        rule({ id: "isnight", on: "timer", ref: "", n: 1, if: [{ test: "night", ref: "", op: "is", n: 0 }, { test: "hour", ref: "", op: "ge", n: 22 }], do: [{ do: "set_flag", ref: "night_ok", n: 0, at: "", text: "" }], once: true }),
      ];
    });
    const g = openGame(spec);
    expect(Math.floor(core(g).hour)).toBe(22);
    run(g, 70);
    expect(g.state.flags.night_ok).toBe(true);
  });

  it("warns before a dangerous night", () => {
    const g = openGame(openSpec("open_sundered_vale", true));
    expect(g.spec.open!.clock.nights).toBeGreaterThan(0);
    const len = dayLength(g);
    g.inject({ hour: CLOCK.night - ((CLOCK.duskWarning + 5) * 24) / len });
    const ev = run(g, 10 * 60);
    expect(ev.some((e) => e.t === "hint" && e.about === "night")).toBe(true);
  });

  it("the sun is 0 at midnight and 1 at noon", () => {
    expect(sunAt(0)).toBe(0);
    expect(sunAt(12)).toBe(1);
    expect(sunAt(6)).toBeCloseTo(0.5, 2);
  });
});

describe("sleep", () => {
  it("a safehouse at night sleeps to morning, heals, sets the respawn point and saves", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const safe = live(g).find((e) => e.kind === "object" && e.variant === "safehouse");
    expect(safe, "the fixture's safehouse object streams in at home").toBeDefined();
    g.inject({ hour: 22, hpPct: 40 });
    place(g, safe!.x, safe!.y + 0.6);
    const ev = tap(g, Button.Interact);
    expect(g.state.mode).toBe("sleep");
    const more = run(g, Math.ceil(CLOCK.sleepSeconds * 60) + 2);
    expect(g.state.mode).toBe("playing");
    expect(Math.floor(core(g).hour)).toBe(CLOCK.wake);
    expect(core(g).day).toBe(2);
    expect(g.state.player.hp).toBe(g.state.player.maxHp);
    expect([...ev, ...more].some((e) => e.t === "save")).toBe(true);
    expect(g.d.checkpoint.x).toBeCloseTo(g.player.x, 1);
    expect(core(g).rests.length).toBe(1);
  });

  it("a safehouse by day saves without sleeping; a bed near enemies refuses to sleep and says why", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const safe = live(g).find((e) => e.kind === "object" && e.variant === "safehouse")!;
    g.inject({ hour: 12 });
    place(g, safe.x, safe.y + 0.6);
    const ev = tap(g, Button.Interact);
    expect(g.state.mode).toBe("playing");
    expect(ev.some((e) => e.t === "save")).toBe(true);

    const h = openGame(openSpec("open_sundered_vale", true));
    // A quiet spot away from everything, with a bed beside the player.
    const o = h.area.open!;
    const d = o.districts[o.districts.length - 1]!;
    place(h, Math.floor(d.center.x) + 0.5, Math.floor(d.center.y) + 0.5);
    for (const e of live(h)) if (e !== h.player) h.remove(e);
    h.compact();
    const bed = spawnObject(h, { uid: "", kind: "object", ref: "bed", objectType: "bed", x: h.player.x + 0.9, y: h.player.y })!;
    expect(bed.variant).toBe("bed");
    h.inject({ hour: 23 });
    const foe = spawnEnemy(h, "gloomling", h.player.x + 5, h.player.y, false)!;
    const ev2 = tap(h, Button.Interact);
    expect(h.state.mode).toBe("playing");
    expect(ev2.some((e) => e.t === "hint" && e.about === "sleep")).toBe(true);
    h.remove(foe);
    run(h, 1);
    tap(h, Button.Interact);
    expect(h.state.mode).toBe("sleep");
  });
});
