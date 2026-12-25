import { describe, expect, it } from "vitest";
import { REVEAL_POLICY, TICK_HZ, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Director, memoryLearned } from "./director";
import { regardNews } from "./notices";
import { waypointTarget } from "./objectives";
import { routeGoal } from "./open/geo";
import { RouteVeil, directionLine } from "./veil";

const plain = FIXTURES.top_lanternfox!;
const goalGame: GameSpec = { ...plain, meta: { ...plain.meta, guidance: "goal" } };
const ANSWER = "Go to the mill and take the brass key";

interface Scene { t: number; x: number; area: string; stage: number; boss: boolean; tx: number }

function stateOf(s: Scene, open = false): SimState {
  const target = { area: "a", x: s.tx, y: 0, label: "the mill" };
  return {
    tick: Math.round(s.t * TICK_HZ), mode: "playing", areaId: s.area, roomId: "",
    entities: [{ id: 1, x: s.x, y: 0, vx: 0, vy: 0 }],
    player: { entity: 1, weapons: { primary: "sword", secondary: "", special: "" }, inventory: {}, abilities: [] },
    quests: [{ id: "q", title: "The Mill Key", state: "active", stage: s.stage, text: "Get into the old mill", progress: 0, goal: 1, main: true, instruction: ANSWER, brief: "Take the key", target }],
    guide: { instruction: ANSWER, reason: "The mill is locked.", target, how: "Press {interact}.", after: ["Open the mill"] },
    boss: s.boss ? { ref: "b" } : null, wave: null, dialogue: null,
    ...(open ? { open: { waypoint: null, offer: null, markers: [
      { id: "m", icon: "story", area: "a", x: s.tx, y: 0, label: "the mill", pin: true },
      { id: "shop", icon: "shop", area: "a", x: 4, y: 9, label: "Shop", pin: false },
    ] } } : {}),
  } as unknown as SimState;
}

function rig(spec = goalGame) {
  const veil = new RouteVeil(spec);
  const s: Scene = { t: 0, x: 0, area: "a", stage: 0, boss: false, tx: 40 };
  veil.step(stateOf(s), []);
  const run = (seconds: number, speed: number, events: SimEvent[] = []) => {
    for (let i = 0; i < seconds * 10; i++) {
      s.t += 0.1;
      s.x += (Math.floor(i / 20) % 2 ? -1 : 1) * speed * 0.1;
      veil.step(stateOf(s), events);
    }
  };
  return { veil, s, run };
}

describe("a game that shows the goal and hides the route", () => {
  it("leaves the state of any other game alone, as the same object", () => {
    const { veil, s } = rig(plain);
    const state = stateOf(s);
    expect(veil.view(state)).toBe(state);
    expect(veil.reveal).toBe(2);
  });

  it("hides the step, the marker, the reason and the next one, and never changes what the simulation holds", () => {
    const { veil, s } = rig();
    const state = stateOf(s, true);
    const before = structuredClone(state);
    const seen = veil.view(state);
    expect(state).toEqual(before);
    expect(JSON.stringify(seen)).not.toContain(ANSWER);
    expect(JSON.stringify(seen)).not.toContain("mill is locked");
    expect(waypointTarget(seen)).toBeNull();
    expect(routeGoal(seen, { id: "a" } as never)).toBeNull();
    expect(seen.guide!.instruction).toBe("Get into the old mill");
    expect(seen.open!.markers.map((m) => m.id)).toEqual(["shop"]);
  });

  it("names who has the next job in an open world while no job is on, and still hides where the mark is", () => {
    const { veil, s } = rig();
    const state = stateOf(s, true);
    const asks = { ...state, quests: [], guide: { ...state.guide!, instruction: "Talk to Osk at the Locks in Lowgate." } } as SimState;
    const seen = veil.view(asks);
    expect(seen.guide).toMatchObject({ instruction: "Talk to Osk at the Locks in Lowgate.", reason: "", target: null });
    expect(waypointTarget(seen)).toBeNull();
  });

  it.each(["full", "lean", "bare"] as const)("shows the goal and not the step on a %s screen", (density) => {
    const spec = { ...goalGame, meta: { ...goalGame.meta, text: { voice: "plain", density } } } as GameSpec;
    const d = new Director({ spec, now: () => 1000, learned: memoryLearned() });
    const { veil, s } = rig(spec);
    const read = () => {
      const seen = veil.view(stateOf(s));
      d.step(seen, [], 1000);
      return { screen: d.screen(seen).tracker!, help: d.summary(seen), first: d.opening(seen).first };
    };
    const hidden = read();
    expect(JSON.stringify(hidden)).not.toContain(ANSWER);
    expect(hidden.screen.line).toBe("Get into the old mill");
    expect(hidden.screen.target).toBeNull();
    veil.ask();
    const way = read();
    expect(way.screen.why).toBe("Look to the right.");
    expect(way.help.next!.why).toBe("Look to the right.");
    expect(way.screen.target).toBeNull();
    veil.ask();
    expect(read().screen.target).toMatchObject({ x: 40 });
    expect(read().help.next!.text).toBe(ANSWER);
  });

  it("points the way to a player who has wandered without progress, then shows the spot", () => {
    const { veil, run } = rig();
    run(REVEAL_POLICY.wanderSeconds - 2, 4);
    expect(veil.reveal).toBe(0);
    run(4, 4);
    expect(veil.reveal).toBe(1);
    run(REVEAL_POLICY.spotSeconds + 1, 4);
    expect(veil.reveal).toBe(2);
  });

  it("waits longer for a player who stands still", () => {
    const { veil, run } = rig();
    run(REVEAL_POLICY.wanderSeconds + 5, 0);
    expect(veil.reveal).toBe(0);
    run(REVEAL_POLICY.stillSeconds - REVEAL_POLICY.wanderSeconds, 0);
    expect(veil.reveal).toBe(1);
  });

  it("does not count a boss fight or blows traded as being stuck", () => {
    const { veil, s, run } = rig();
    s.boss = true;
    run(REVEAL_POLICY.stillSeconds * 2, 4);
    s.boss = false;
    run(REVEAL_POLICY.stillSeconds * 2, 4, [{ t: "player_hurt" } as SimEvent]);
    expect(veil.reveal).toBe(0);
  });

  it("hides the route again when a quest moves on or a new place is reached, not when an old one is", () => {
    const { veil, s, run } = rig();
    veil.ask();
    s.stage = 1;
    run(0.2, 0);
    expect(veil.reveal).toBe(0);
    veil.ask();
    s.area = "b";
    run(0.2, 0);
    expect(veil.reveal).toBe(0);
    veil.ask();
    s.area = "a";
    run(0.2, 0);
    expect(veil.reveal).toBe(1);
  });

  it("keeps the step out of the notices", () => {
    const { veil, s } = rig();
    const out = veil.events(stateOf(s), [
      { t: "hint", about: "guide", text: ANSWER }, { t: "quest", quest: "q", state: "started", text: ANSWER },
      { t: "quest", quest: "q", state: "done", text: "The Mill Key" }, { t: "toast", text: "Saved." },
    ]);
    expect(out).toEqual([
      { t: "quest", quest: "q", state: "started", text: "Get into the old mill" },
      { t: "quest", quest: "q", state: "done", text: "The Mill Key" }, { t: "toast", text: "Saved." },
    ]);
  });

  it("names a direction in plain words", () => {
    expect(directionLine(2, 1, false, 6)).toBe("It is close by.");
    expect(directionLine(-20, 0, false, 6)).toBe("Look to the left.");
    expect(directionLine(0, 20, false, 6)).toBe("Look further down.");
    expect(directionLine(20, -20, false, 6)).toBe("Look up and to the right.");
    expect(directionLine(20, -20, true, 6)).toBe("Look to the north-east.");
  });
});

describe("the words about how somebody feels", () => {
  it("says the feeling once, and never twice in two ways", () => {
    expect(regardNews("Orla", -1, "Orla thinks less of you.")).toEqual({ title: "Orla does not trust you." });
    expect(regardNews("Orla", 1, "")).toEqual({ title: "Orla likes you." });
    expect(regardNews("Orla", -3, "Orla has left for good.")).toEqual({ title: "Orla has left for good." });
    expect(regardNews("Orla", -3, "You took from her chest.")).toEqual({ title: "You took from her chest.", sub: "Orla hates you" });
  });
});

describe("notices of what people remember and what changed", () => {
  it("shows the reason with how the person feels, and the place with what happened to it", () => {
    const d = new Director({ spec: plain, now: () => 1000, learned: memoryLearned() });
    const region = plain.regions[0]!;
    d.notices.handle([
      { t: "remember", npc: "mara", name: "Mara", n: -3, because: "You took from her chest." },
      { t: "scar", id: "fire", region: region.id, kind: "burned", text: "" },
    ], plain);
    expect(d.notices.visible("minor")[0]).toMatchObject({ title: "You took from her chest.", sub: "Mara hates you" });
    expect(d.notices.visible("major")[0]).toMatchObject({ title: region.name });
    expect(d.notices.visible("major")[0]!.sub).toBeTruthy();
  });
});
