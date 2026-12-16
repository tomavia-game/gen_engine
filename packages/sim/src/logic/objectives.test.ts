/**
 * Deliver, activate, survive and defend objectives count only what happens in their own
 * stage, and wave rosters ramp from easy to hard (issues #9, #11, #12, #13).
 */
import { describe, expect, it } from "vitest";
import { GEN_SIEGE, type GameSpec, type Quest, type Spawn } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { kill } from "../combat/damage";
import { requestTransition } from "../modes";
import { objectBroken } from "../objects";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP, world } from "../test-utils";
import { giveItem } from "./items";
import { startQuest, tryDeliver, updateQuests } from "./quests";
import { waveRoster, waveTierCap } from "./roster";
import { DEFEND, siegeTarget } from "./defend";

const quest = (stages: Quest["stages"], extra: Partial<Quest> = {}): Quest => ({
  id: "q", title: "Q", desc: "", main: true, auto: true, rewards: [], next: "", stages, ...extra,
});
const qd = (g: Game) => g.d.quests.find((q) => q.id === "q")!;
const enemies = (g: Game) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive);
const killAll = (g: Game) => { for (const e of enemies(g)) kill(g, e, g.player.id); };

describe("deliver: each stage needs its own hand-in (#13)", () => {
  const spec = () => bareSpec("top", (s) => {
    s.quests = [quest([
      { text: "Bring a Glim to Fen", objective: { type: "deliver", ref: "glim", to: "baker_fen", n: 1 }, then: [{ do: "set_flag", ref: "shelf_1", text: "", n: 0 } as never] },
      { text: "Bring a second Glim to Fen", objective: { type: "deliver", ref: "glim", to: "baker_fen", n: 1 }, then: [{ do: "set_flag", ref: "shelf_2", text: "", n: 0 } as never] },
    ], { rewards: [{ do: "set_flag", ref: "paid", text: "", n: 0 } as never] })];
    s.player.items = [];
  });

  it("two stages that each ask for one item complete one hand-in at a time, in order", () => {
    const g = game(spec(), world({ map: OPEN_TOP }, "top"));
    run(g, 2);
    giveItem(g, "glim", 1);
    tryDeliver(g, "baker_fen");
    expect(qd(g).state).toBe("active");
    expect(qd(g).stage).toBe(1);
    expect(qd(g).progress).toBe(0);
    expect(g.state.flags.shelf_1).toBe(true);
    expect(g.state.flags.shelf_2).toBeFalsy();
    expect(g.state.flags.paid).toBeFalsy();
    // Pressing again empty-handed changes nothing.
    tryDeliver(g, "baker_fen");
    expect(qd(g).stage).toBe(1);
    giveItem(g, "glim", 1);
    tryDeliver(g, "baker_fen");
    expect(qd(g).state).toBe("done");
    expect(g.state.flags.shelf_2).toBe(true);
    expect(g.state.flags.paid).toBe(true);
    expect(g.state.player.inventory.glim ?? 0).toBe(0);
  });

  it("holding both items hands each stage its own, and nothing more", () => {
    const g = game(spec(), world({ map: OPEN_TOP }, "top"));
    run(g, 2);
    giveItem(g, "glim", 3);
    tryDeliver(g, "baker_fen");
    expect(qd(g).state).toBe("done");
    expect(g.state.player.inventory.glim).toBe(1);
  });

  it("a later quest asking for the same item and person is not met by an earlier quest's hand-in", () => {
    const g = game(bareSpec("top", (s) => {
      s.quests = [
        quest([{ text: "Bring a Glim to Fen", objective: { type: "deliver", ref: "glim", to: "baker_fen", n: 1 }, then: [] }], { next: "q2" }),
        quest([{ text: "Bring another Glim to Fen", objective: { type: "deliver", ref: "glim", to: "baker_fen", n: 1 }, then: [] }], { id: "q2", auto: false }),
      ];
    }), world({ map: OPEN_TOP }, "top"));
    run(g, 2);
    giveItem(g, "glim", 1);
    tryDeliver(g, "baker_fen");
    const q2 = g.d.quests.find((q) => q.id === "q2")!;
    expect(q2.state).toBe("active");
    expect(q2.progress).toBe(0);
  });
});

describe("activate: a repeated object counts from its own stage (#13)", () => {
  it("two stages on the same lever need two uses", () => {
    const g = game(bareSpec("top", (s) => {
      s.quests = [quest([
        { text: "Pull the lever", objective: { type: "activate", ref: "lever", to: "", n: 1 }, then: [] },
        { text: "Pull the lever again", objective: { type: "activate", ref: "lever", to: "", n: 1 }, then: [] },
      ])];
    }), world({ map: OPEN_TOP }, "top"));
    run(g, 2);
    g.d.used.lever = 1;
    updateQuests(g);
    expect(qd(g).stage).toBe(1);
    expect(qd(g).state).toBe("active");
    g.d.used.lever = 2;
    updateQuests(g);
    expect(qd(g).state).toBe("done");
  });

  it("a first activate stage still counts a use made before it began", () => {
    const g = game(bareSpec("top", (s) => {
      s.quests = [quest([{ text: "Light the lantern", objective: { type: "activate", ref: "lantern", to: "", n: 1 }, then: [] }], { auto: false })];
    }), world({ map: OPEN_TOP }, "top"));
    run(g, 2);
    g.d.used.lantern = 1;
    startQuest(g, "q");
    expect(qd(g).state).toBe("done");
  });
});

/* ------------------------------------------------------------------ waves */

const ARENA = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #.............P..............#
  #............................#
  #............................#
  #............................#
  ##############################`;

function twoRegions(mut?: (s: GameSpec) => void, arena: Partial<{ spawns: Spawn[]; lighting: string }> = {}) {
  const spec = bareSpec("top", (s) => {
    const wr = s.regions.find((r) => r.id === "marsh_road")!;
    wr.waves = { count: 2, seconds: 60 };
    wr.enemies = [{ enemy: "mill_rat", weight: 1 }];
    mut?.(s);
  });
  const w = asciiWorld({
    start: "lowmarsh",
    areas: {
      lowmarsh: { view: "top", region: "lowmarsh", map: ARENA },
      marsh_road: { view: "top", region: "marsh_road", map: ARENA, anchors: { arrive: { x: 3, y: 5.5 } }, spawns: arena.spawns, lighting: arena.lighting },
    },
  });
  return game(spec, w);
}

describe("survive in a game with waves counts waves, never seconds (#12)", () => {
  const survive = (n: number) => (s: GameSpec) => {
    s.quests = [quest([
      { text: "Survive the waves", objective: { type: "survive", ref: "", to: "", n }, then: [] },
      { text: "Reach the mill", objective: { type: "reach", ref: "old_mill", to: "", n: 1 }, then: [] },
    ])];
  };

  it("does not advance while no wave runs, then counts cleared waves", () => {
    const g = twoRegions(survive(2));
    g.d.pl.godMode = true;
    run(g, 60 * 20);
    expect(g.d.wave).toBeNull();
    expect(qd(g).stage).toBe(0);
    expect(qd(g).progress).toBe(0);
    expect(g.state.guide?.instruction ?? "").toMatch(/^Survive 2 waves on the Marsh Road/);
    requestTransition(g, "marsh_road", "arrive");
    run(g, 60 * 3);
    expect(g.state.wave?.n).toBe(1);
    expect(qd(g).stage).toBe(0);
    killAll(g);
    run(g, 10);
    expect(qd(g).progress).toBe(1);
    run(g, 60 * 4);
    expect(g.state.wave?.n).toBe(2);
    killAll(g);
    run(g, 10);
    expect(qd(g).stage).toBe(1);
  });

  it("is met once no wave is left anywhere, so it cannot hold the quest forever", () => {
    const g = twoRegions(survive(5));
    g.d.pl.godMode = true;
    run(g, 2);
    expect(qd(g).stage).toBe(0);
    (g.d.areas.marsh_road ??= { gone: [], objs: {}, tiles: {}, visited: true }).objs.waves = { done: true };
    run(g, 2);
    expect(qd(g).stage).toBe(1);
  });

  it("a game without waves still counts seconds", () => {
    const g = game(bareSpec("top", survive(5)), world({ map: OPEN_TOP }, "top"));
    run(g, 60 * 3);
    expect(qd(g).stage).toBe(0);
    run(g, 60 * 3);
    expect(qd(g).stage).toBe(1);
  });
});

describe("wave rosters ramp from the region's easiest enemies (#11)", () => {
  const mix = (s: GameSpec) => {
    const wr = s.regions.find((r) => r.id === "marsh_road")!;
    wr.waves = { count: 9, seconds: 45 };
    wr.enemies = [{ enemy: "mill_rat", weight: 1 }, { enemy: "paper_wraith", weight: 3 }, { enemy: "seal_golem", weight: 3 }, { enemy: "inkwell", weight: 2 }];
  };

  it("wave 1 of nine fields only the lowest tier, with no brute and no shooter the starting weapon cannot answer", () => {
    const spec = bareSpec("top", mix);
    const r = spec.regions.find((x) => x.id === "marsh_road")!;
    expect(waveRoster(spec, r, 1).map((e) => e.id)).toEqual(["mill_rat"]);
    expect(waveTierCap(spec, r, 1)).toBe(1);
    expect(waveTierCap(spec, r, 9)).toBe(4);
    expect(waveRoster(spec, r, 9).map((e) => e.id).sort()).toEqual(["inkwell", "mill_rat", "paper_wraith", "seal_golem"]);
    for (let n = 1; n <= 9; n++) expect(waveTierCap(spec, r, n)).toBeGreaterThanOrEqual(waveTierCap(spec, r, Math.max(1, n - 1)));
  });

  it("swaps a listed tier-4 brute in wave 1 for an enemy the wave allows, and lights wave enemies at night", () => {
    const g = twoRegions((s) => { mix(s); s.quests = []; }, {
      spawns: [
        { uid: "w1_a", kind: "enemy", ref: "seal_golem", x: 4.5, y: 2.5, dormant: true },
        { uid: "w1_b", kind: "enemy", ref: "seal_golem", x: 24.5, y: 2.5, dormant: true },
      ],
      lighting: "night",
    });
    g.d.pl.godMode = true;
    requestTransition(g, "marsh_road", "arrive");
    run(g, 60 * 3);
    expect(g.state.wave?.n).toBe(1);
    const live = enemies(g);
    expect(live.map((e) => e.ref)).toEqual(["mill_rat", "mill_rat"]);
    for (const e of live) expect(e.light).toBeGreaterThan(0);
  });

  it("ranged wave enemies hunt the player with their own reach instead of a stretched one", () => {
    const g = twoRegions((s) => {
      const wr = s.regions.find((r) => r.id === "marsh_road")!;
      wr.waves = { count: 1, seconds: 60 };
      wr.enemies = [{ enemy: "paper_wraith", weight: 1 }];
      s.quests = [];
    });
    g.d.pl.godMode = true;
    requestTransition(g, "marsh_road", "arrive");
    run(g, 60 * 3);
    const live = enemies(g);
    expect(live.length).toBeGreaterThan(0);
    for (const e of live) {
      expect(e.ai.hunt).toBe(true);
      expect(e.ai.aggro).toBeLessThan(20);
    }
  });
});

/* ----------------------------------------------------------------- defend */

describe("defend counts only while the target is under attack, and can be lost (#9)", () => {
  const defendGame = (n = 8, mut?: (s: GameSpec) => void) => {
    const spec = bareSpec("top", (s) => {
      s.meta.gen = GEN_SIEGE;
      mut?.(s);
      s.objects.push({ id: "core_pylon", type: "pylon", name: "Core Pylon", region: "marsh_road", at: "", item: "", flag: "", text: "", hidden: false });
      s.regions.find((r) => r.id === "marsh_road")!.enemies = [{ enemy: "mill_rat", weight: 1 }];
      s.quests = [quest([
        { text: "Defend the Core Pylon", objective: { type: "defend", ref: "core_pylon", to: "", n }, then: [] },
        { text: "Reach the mill", objective: { type: "reach", ref: "old_mill", to: "", n: 1 }, then: [] },
      ])];
    });
    const w = asciiWorld({
      start: "marsh_road",
      areas: { marsh_road: { view: "top", region: "marsh_road", map: ARENA.replace("P", "."), anchors: { start: { x: 26.5, y: 5.5 } }, spawns: [{ uid: "cp", kind: "object", ref: "core_pylon", x: 3.5, y: 5.5 }] } },
    });
    const g = game(spec, w);
    g.d.pl.godMode = true;
    return g;
  };
  const pylon = (g: Game) => (g.state.entities as Entity[]).find((e) => e.ref === "core_pylon")!;

  it("standing away from the target with nothing attacking it passes no time", () => {
    const g = defendGame();
    // The player starts across the room, beyond guarding distance.
    expect(Math.abs(g.player.x - 3.5)).toBeGreaterThan(DEFEND.guard);
    run(g, 60 * 15);
    expect(qd(g).stage).toBe(0);
    expect(qd(g).timer).toBe(0);
    expect(enemies(g).length).toBe(0);
  });

  it("guarding it brings attackers; the time held counts while they attack", () => {
    const g = defendGame();
    g.player.x = 5.5;
    run(g, 60 * 1);
    expect(qd(g).timer).toBe(0);
    run(g, 60 * 2);
    expect(enemies(g).length).toBeGreaterThan(0);
    run(g, 60 * 12);
    expect(qd(g).stage).toBe(1);
    expect(pylon(g).alive).toBe(true);
  });

  it("when the target falls the stage starts again with the target whole", () => {
    const g = defendGame(30);
    g.player.x = 5.5;
    run(g, 60 * 4);
    expect(qd(g).timer).toBeGreaterThan(0);
    const t = pylon(g);
    t.hp = 1;
    const foe = enemies(g)[0]!;
    foe.x = t.x;
    foe.y = t.y;
    foe.spawnT = 0;
    t.obj!.hurtT = 0;
    const ev = run(g, 2);
    expect(t.alive).toBe(true);
    expect(t.hp).toBe(t.maxHp);
    expect(qd(g).stage).toBe(0);
    expect(qd(g).timer).toBeLessThan(0.1);
    expect(ev.some((e) => e.t === "toast" && e.text === "The Core Pylon fell. Defend it again: keep enemies off it until the time is up.")).toBe(true);
  });

  /** Wear the target down to nothing with an attacker on top of it. */
  const fell = (g: Game) => {
    g.player.x = 5.5;
    run(g, 60 * 4);
    const t = pylon(g);
    t.hp = 1;
    const foe = enemies(g)[0]!;
    foe.x = t.x;
    foe.y = t.y;
    foe.spawnT = 0;
    t.obj!.hurtT = 0;
    return run(g, 2);
  };

  it("a rule on object_destroyed makes the fall final: the game is lost with the rule's own text (#69)", () => {
    const text = "The Core Pylon fell and the dark came in. Stay beside it and strike what touches it.";
    const g = defendGame(30, (s) => {
      s.rules.push({ id: "pylon_lost", on: "object_destroyed", ref: "core_pylon", n: 0, if: [], once: true, do: [{ do: "lose", ref: "", n: 0, at: "", text }] });
    });
    const ev = fell(g);
    expect(g.state.mode).toBe("lost");
    expect(ev.some((e) => e.t === "toast" && e.text.startsWith("The Core Pylon fell. Defend it again"))).toBe(false);
    expect(ev.some((e) => e.t === "end" && e.result === "lost" && e.text === text)).toBe(true);
  });

  it("without such a rule the stage still starts again (games with a defend stage today are unchanged)", () => {
    const g = defendGame(30);
    fell(g);
    expect(g.state.mode).toBe("playing");
    expect(pylon(g).alive).toBe(true);
  });

  it("a breakable that breaks signals object_destroyed with its id", () => {
    const g = defendGame(30, (s) => {
      s.rules.push({ id: "pylon_gone", on: "object_destroyed", ref: "core_pylon", n: 0, if: [], once: true, do: [{ do: "toast", ref: "", n: 0, at: "", text: "gone" }] });
      s.quests = [];
    });
    const t = pylon(g);
    const ev: { t: string; text?: string }[] = [];
    kill(g, t, g.player.id);
    ev.push(...(run(g, 2) as { t: string; text?: string }[]));
    expect(ev.some((e) => e.t === "toast" && e.text === "gone")).toBe(true);
  });

  it("in an open world a breaking object sends no object_destroyed signal: published worlds play as before", () => {
    // Round B's ringside couriers (mission valve_locks) timed out with the signal: the extra quest pass in the
    // tick a lock broke shifted the run. Open-world missions read a broken object by polling instead.
    const signals = (open: boolean) => {
      const g = defendGame(30, (s) => { s.quests = []; });
      if (open) (g.spec as { open?: unknown }).open = {};
      const seen: string[] = [];
      const real = g.signal.bind(g);
      g.signal = (type, ref, n) => { seen.push(type); real(type, ref, n); };
      objectBroken(g, pylon(g), g.player.id);
      return seen;
    };
    expect(signals(false)).toContain("object_destroyed");
    expect(signals(true)).not.toContain("object_destroyed");
  });

  it("attackers go for the target when it is nearer than the player, and wear it down (#69)", () => {
    const g = defendGame(30);
    g.player.x = 5.5;
    run(g, 60 * 3);
    expect(enemies(g).length).toBeGreaterThan(0);
    // The player steps a few tiles off (still in the room, so the attackers stay active): they are nearer the pylon and go for it.
    g.player.x = 15.5;
    let low = pylon(g).maxHp;
    let fellOnce = false;
    for (let i = 0; i < 60 * 10; i++) {
      const ev = run(g, 1);
      low = Math.min(low, pylon(g).hp);
      if (ev.some((e) => e.t === "toast" && e.text.startsWith("The Core Pylon fell"))) fellOnce = true;
    }
    expect(low < pylon(g).maxHp || fellOnce).toBe(true);
  });

  it("without an active defend stage no attacker goes for a pylon: games with no defend stage play as before", () => {
    // The same pylon and a wave attacker nearer to it than the player, but the quest's current stage is not defend.
    const g = defendGame(30, () => {});
    const q = g.spec.quests[0]!;
    q.stages[0] = { text: "Reach the mill", objective: { type: "reach", ref: "old_mill", to: "", n: 1 }, then: [] };
    run(g, 2);
    const p = pylon(g);
    const foe = { x: p.x + 1, y: p.y, ai: { wave: true } } as unknown as Entity;
    g.player.x = p.x + 12;
    expect(siegeTarget(g, foe)).toBeUndefined();
  });

  it("with the player nearer than the target, attackers come for the player as before", () => {
    const g = defendGame(30);
    g.player.x = 5.5;
    run(g, 60 * 3);
    const foe = enemies(g)[0]!;
    foe.x = g.player.x + 1;
    foe.y = g.player.y;
    run(g, 1);
    expect(foe.ai.wave).toBe(true);
    // Its own archetype drives it (the siege step only runs when the target is nearer).
    expect(Math.hypot(foe.x - g.player.x, foe.y - g.player.y)).toBeLessThan(Math.hypot(foe.x - pylon(g).x, foe.y - pylon(g).y));
  });
});
