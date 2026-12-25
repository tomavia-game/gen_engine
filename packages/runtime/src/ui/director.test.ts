import { describe, expect, it } from "vitest";
import { MESSAGE_POLICY, TICK_HZ, type GameSpec, type GuideView, type QuestView, type SimEvent, type SimState, type TextDensity } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Director, eventLine, memoryLearned, type LearnedStore } from "./director";
import { Notices } from "./notices";
import { handleOpenEvents } from "./open/status";

const top = FIXTURES.top_lanternfox!;
const city = FIXTURES.open_saltmarrow!;
const vale = FIXTURES.open_sundered_vale!;

function withText(spec: GameSpec, density: TextDensity): GameSpec {
  return { ...spec, meta: { ...spec.meta, text: { voice: "plain", density } } };
}

interface World {
  t: number;
  ms: number;
  px: number;
  py: number;
  vx: number;
  mode: SimState["mode"];
  guide: GuideView | null;
  quests: QuestView[];
  tutorial: { about: string; text: string; step: number; of: number } | null;
  event: { kind: string; text: string; x: number; y: number; timeLeft: number } | null;
  open: boolean;
}

function world(over: Partial<World> = {}): World {
  return { t: 0, ms: 1000, px: 0, py: 0, vx: 0, mode: "playing", guide: null, quests: [], tutorial: null, event: null, open: false, ...over };
}

function stateOf(w: World): SimState {
  return {
    tick: Math.round(w.t * TICK_HZ), mode: w.mode, areaId: "a", roomId: "",
    entities: [{ id: 1, x: w.px, y: w.py, vx: w.vx, vy: 0 }],
    player: { entity: 1, weapons: { primary: "sword", secondary: "", special: "" }, inventory: {}, abilities: [] },
    quests: w.quests, guide: w.guide, boss: null, wave: null, dialogue: null,
    ...(w.open ? { open: { tutorial: w.tutorial, markers: [], event: w.event } } : {}),
  } as unknown as SimState;
}

function rig(spec: GameSpec, density: TextDensity, learned: LearnedStore = memoryLearned()) {
  const w = world({ open: !!spec.open });
  const d = new Director({ spec: withText(spec, density), now: () => w.ms, learned });
  const run = (seconds: number, events: SimEvent[] = []) => {
    d.step(stateOf(w), events, w.ms);
    const steps = Math.round(seconds * 10);
    for (let i = 0; i < steps; i++) {
      w.t += 0.1;
      w.ms += 100;
      d.notices.tick();
      d.step(stateOf(w), [], w.ms);
    }
  };
  const titles = (lane: "major" | "minor" | "hint" | "bark") => d.notices.visible(lane).map((n) => n.title);
  return { w, d, run, titles, screen: () => d.screen(stateOf(w)) };
}

const toast = (text: string): SimEvent => ({ t: "toast", text });
const guide = (over: Partial<GuideView> = {}): GuideView => ({
  instruction: "Talk to Mara at the Mill in Mill Town.", brief: "Talk to Mara", reason: "", target: { area: "a", x: 100, y: 0, label: "Mara" },
  how: "Walk up to Mara and press {interact}.", after: ["Bring the Lantern to the Tower."], ...over,
});
const quest = (over: Partial<QuestView> = {}): QuestView => ({
  id: "q1", title: "The Lost Lantern", state: "active", stage: 0, text: "Talk to Mara", progress: 0, goal: 1, main: true,
  instruction: "Talk to Mara at the Mill in Mill Town.", brief: "Talk to Mara", target: { area: "a", x: 100, y: 0, label: "Mara" }, ...over,
});

describe("director: a full-density game is shown as before", () => {
  it("fills the lanes exactly as the notices alone do", () => {
    const events: SimEvent[] = [
      toast("Saved"), toast("Saved"), { t: "banner", text: top.regions[0]!.name, sub: "A line about the place." },
      { t: "hint", about: "move", text: "Use {move} to walk." }, { t: "quest", quest: top.quests[0]!.id, state: "advanced", text: "Next step" },
      { t: "checkpoint", x: 0, y: 0 }, { t: "pickup", item: top.items[0]!.id, n: 2, x: 0, y: 0 },
    ];
    const r = rig(top, "full");
    r.d.step(stateOf(r.w), events, r.w.ms);
    const plain = new Notices(() => 1000);
    plain.observe(stateOf(r.w));
    plain.handle(events, top);
    handleOpenEvents(plain, events, top, 1000, stateOf(r.w));
    for (const lane of ["major", "minor", "hint", "bark", "quest"] as const) {
      expect(r.d.notices.visible(lane).map((n) => [n.title, n.sub, n.count])).toEqual(plain.visible(lane).map((n) => [n.title, n.sub, n.count]));
      expect(r.d.notices.queuedCount(lane)).toBe(plain.queuedCount(lane));
    }
  });

  it("draws the whole tracker: title, the full line, how and then", () => {
    const r = rig(top, "full");
    r.w.guide = guide();
    r.w.quests = [quest()];
    r.run(0.1);
    const t = r.screen().tracker!;
    expect(t.title).toBe("The Lost Lantern");
    expect(t.line).toBe("Talk to Mara at the Mill in Mill Town.");
    expect(t.how).toBe("Walk up to Mara and press {interact}.");
    expect(t.then).toBe("Bring the Lantern to the Tower.");
    r.run(120);
    expect(r.screen().pulse).toBe(false);
  });
});

describe("director: budget", () => {
  it("lets through no more feedback than the burst, then refills by the minute", () => {
    const r = rig(top, "lean");
    const p = MESSAGE_POLICY.lean;
    r.run(0, Array.from({ length: 12 }, (_, i) => toast(`Thing ${i}`)));
    const first = r.d.stats.shown;
    expect(first).toBe(p.burst);
    expect(r.d.stats.dropped.budget).toBe(12 - p.burst);
    r.run(60);
    r.run(0, Array.from({ length: 30 }, (_, i) => toast(`Later ${i}`)));
    expect(r.d.stats.shown - first).toBeLessThanOrEqual(p.burst);
    expect(r.d.stats.shown - first).toBeGreaterThan(0);
  });

  it("holds a minute of play to the budget", () => {
    for (const density of ["lean", "bare"] as const) {
      const r = rig(top, density);
      for (let s = 0; s < 60; s++) r.run(1, [toast(`Line ${s}`), toast(`Other ${s}`)]);
      expect(r.d.stats.shown).toBeLessThanOrEqual(MESSAGE_POLICY[density].perMinute + MESSAGE_POLICY[density].burst);
    }
  });

  it("always shows a critical message, even with the budget spent", () => {
    const r = rig(city, "lean");
    r.run(0, Array.from({ length: 12 }, (_, i) => toast(`Thing ${i}`)));
    r.run(0, [{ t: "mission", quest: city.quests[0]!.id, state: "passed", title: "Dock Run", text: "Paid.", reward: 400 }]);
    expect(r.d.notices.visible("major").concat([]).some((n) => n.title === "Dock Run") || r.d.notices.queuedCount("major") > 0).toBe(true);
    r.run(0, [{ t: "busted", cost: 40 }]);
    expect(r.d.stats.dropped.budget).toBe(12 - MESSAGE_POLICY.lean.burst);
  });

  it("a boss's line costs nothing in lean and is not shown in bare", () => {
    const boss = top.bosses[0]!;
    const phase: SimEvent = { t: "boss", ref: boss.id, state: "phase", phase: 1, bark: "Mind the left hand." } as SimEvent;
    const lean = rig(top, "lean");
    lean.run(0, Array.from({ length: 12 }, (_, i) => toast(`Thing ${i}`)));
    const spent = lean.d.stats.dropped.budget;
    lean.run(0, [phase]);
    expect(lean.titles("bark")).toEqual(["Mind the left hand."]);
    expect(lean.d.stats.dropped.budget).toBe(spent);
    const bare = rig(top, "bare");
    bare.run(0, [phase]);
    expect(bare.titles("bark")).toEqual([]);
  });

  it("drops the simulation's own restated guide line: the stall line is the director's", () => {
    for (const density of ["lean", "bare"] as const) {
      const r = rig(top, density);
      r.run(1, [{ t: "hint", about: "guide", text: "Talk to Sedge on the Marsh Road. Take the east exit from Lowmarsh Village." }]);
      expect(r.titles("hint")).toEqual([]);
      expect(r.screen().hint).toBeNull();
    }
  });

  it("shows fewer toasts at once as the density drops", () => {
    for (const density of ["full", "lean", "bare"] as const) {
      const r = rig(top, density);
      r.run(0, [toast("One"), toast("Two"), toast("Three"), toast("Four")]);
      expect(r.d.notices.visible("minor").length).toBeLessThanOrEqual(MESSAGE_POLICY[density].toasts);
      expect(r.screen().toasts.length).toBeLessThanOrEqual(MESSAGE_POLICY[density].toasts);
    }
  });

  it("does not show the same line twice", () => {
    const r = rig(top, "lean");
    r.run(30, [toast("Night has fallen.")]);
    r.run(30, [toast("Night has fallen.")]);
    expect(r.d.stats.dropped.repeat).toBe(1);
    const f = rig(top, "full");
    f.run(30, [toast("Night has fallen.")]);
    f.run(1, [toast("Night has fallen.")]);
    expect(f.titles("minor")).toEqual(["Night has fallen."]);
  });
});

describe("director: cards", () => {
  const q = top.quests[0]!;

  it("lean: a new stage flashes the tracker and shows no card; a quest that starts later shows its title once", () => {
    const r = rig(top, "lean");
    r.run(5);
    r.run(0, [{ t: "quest", quest: q.id, state: "advanced", text: "Find the Lantern in the Mill" }]);
    expect(r.titles("major")).toEqual([]);
    expect(r.d.notices.questFlash[q.id]).toBe(r.w.ms);
    r.run(0, [{ t: "quest", quest: q.id, state: "started", text: "Find the Lantern in the Mill" }]);
    expect(r.titles("major")).toEqual([q.title]);
    expect(r.d.notices.visible("major")[0]!.body).toBeUndefined();
  });

  it("lean: the quest that starts with the game shows no card and no briefing", () => {
    const r = rig(top, "lean");
    r.w.mode = "intro";
    r.run(0.1);
    r.w.mode = "playing";
    r.run(0.1, [{ t: "quest", quest: q.id, state: "started", text: "x" }]);
    expect(r.titles("major")).toEqual([]);
    const f = rig(top, "full");
    f.w.mode = "intro";
    f.run(0.1);
    f.w.mode = "playing";
    f.run(0.1);
    expect(f.d.notices.visible("major")[0]?.kind).toBe("briefing");
  });

  it("bare: no objective cards at all", () => {
    const r = rig(top, "bare");
    r.run(5);
    r.run(0, [{ t: "quest", quest: q.id, state: "started", text: "x" }, { t: "quest", quest: q.id, state: "done", text: "x" }]);
    expect(r.titles("major")).toEqual([]);
  });

  it("a region banner is the name alone below full density", () => {
    const name = top.regions[0]!.name;
    const ev: SimEvent = { t: "banner", text: name, sub: `${name}: watch for bats.` };
    const lean = rig(top, "lean");
    lean.run(0, [ev]);
    expect(lean.d.notices.visible("major")[0]).toMatchObject({ title: name });
    expect(lean.d.notices.visible("major")[0]!.sub).toBeUndefined();
    const full = rig(top, "full");
    full.run(0, [ev]);
    expect(full.d.notices.visible("major")[0]!.sub).toBe(`${name}: watch for bats.`);
  });
});

describe("director: a card and a conversation", () => {
  const passed = (title: string): SimEvent => ({ t: "mission", quest: city.quests[0]!.id, state: "passed", title, text: "", reward: 100 });

  it("a card cut off as it appears is shown once, after the talk, not before and again after", () => {
    const r = rig(city, "lean");
    r.run(0, [passed("Dock Run")]);
    expect(r.screen().card?.title).toBe("Dock Run");
    r.w.mode = "dialogue";
    r.d.notices.observe(stateOf(r.w));
    expect(r.d.notices.visible("major")).toEqual([]);
    r.run(8);
    expect(r.screen().card).toBeNull();
    r.w.mode = "playing";
    r.d.notices.observe(stateOf(r.w));
    r.run(0.2);
    expect(r.screen().card?.title).toBe("Dock Run");
  });

  it("a card the player has had time to read does not come back after the talk", () => {
    const r = rig(city, "lean");
    r.run(3, [passed("Dock Run")]);
    expect(r.screen().card?.title).toBe("Dock Run");
    r.w.mode = "dialogue";
    r.d.notices.observe(stateOf(r.w));
    r.run(8);
    r.w.mode = "playing";
    r.d.notices.observe(stateOf(r.w));
    r.run(0.2);
    expect(r.screen().card).toBeNull();
  });

  it("full density keeps today's flow: the card waits out the talk and returns for the rest of its time", () => {
    const r = rig(city, "full");
    r.run(1, [passed("Dock Run")]);
    r.w.mode = "dialogue";
    r.d.notices.observe(stateOf(r.w));
    r.run(8);
    r.w.mode = "playing";
    r.d.notices.observe(stateOf(r.w));
    r.run(0.2);
    expect(r.screen().card?.title).toBe("Dock Run");
  });
});

describe("director: control hints", () => {
  const move: SimEvent = { t: "hint", about: "move", text: "Use {move} to walk." };

  it("never shows a hint for something the player does first", () => {
    const r = rig(top, "lean");
    r.run(1, [move]);
    expect(r.titles("hint")).toEqual([]);
    r.w.vx = 2;
    r.run(1);
    r.w.vx = 0;
    r.run(30);
    expect(r.titles("hint")).toEqual([]);
  });

  it("shows it after the delay when the player has not, and takes it away at first success", () => {
    const r = rig(top, "lean");
    r.run(MESSAGE_POLICY.lean.hintDelay - 1, [move]);
    expect(r.titles("hint")).toEqual([]);
    r.run(1.5);
    expect(r.titles("hint")).toEqual(["Use {move} to walk."]);
    r.w.vx = 2;
    r.run(0.2);
    expect(r.titles("hint")).toEqual([]);
  });

  it("does not return once learned, in this session or the next", () => {
    const learned = memoryLearned();
    const r = rig(top, "lean", learned);
    r.w.vx = 2;
    r.run(1, [move]);
    r.w.vx = 0;
    r.run(20, [move]);
    expect(r.titles("hint")).toEqual([]);
    const again = rig(top, "lean", learned);
    again.run(20, [move]);
    expect(again.titles("hint")).toEqual([]);
  });

  it("answers the player's own action at once (a locked door)", () => {
    const r = rig(top, "lean");
    r.run(0.1, [{ t: "hint", about: "locked", text: "This door needs the Brass Key." }]);
    expect(r.titles("hint")).toEqual(["This door needs the Brass Key."]);
  });

  it("shows an attack hint only until the first swing", () => {
    const r = rig(top, "lean");
    r.run(MESSAGE_POLICY.lean.hintDelay + 1, [{ t: "hint", about: "attack", text: "Press {attack} to swing." }]);
    expect(r.titles("hint")).toEqual(["Press {attack} to swing."]);
    r.run(0.2, [{ t: "attack", id: 1, weapon: "sword", kind: "melee_swing", x: 0, y: 0, dir: 0, combo: 0 }]);
    expect(r.titles("hint")).toEqual([]);
  });
});

describe("director: escalation when the player stalls", () => {
  it("nothing, then the marker pulses, then one short line; progress clears it", () => {
    const r = rig(top, "lean");
    const p = MESSAGE_POLICY.lean.stall;
    r.w.guide = guide();
    r.w.quests = [quest()];
    r.run(p.pulse - 1);
    expect(r.screen()).toMatchObject({ stall: 0, pulse: false, hint: null });
    expect(r.screen().tracker).toMatchObject({ line: "Talk to Mara", title: "", how: "", then: "" });
    r.run(2);
    expect(r.screen()).toMatchObject({ stall: 1, pulse: true, hint: null });
    r.run(p.line - p.pulse);
    const s = r.screen();
    expect(s.stall).toBe(2);
    expect(s.hint?.title).toBe("Walk up to Mara and press {interact}.");
    expect(s.tracker!.line).toBe("Talk to Mara at the Mill in Mill Town.");
    r.w.px = 30;
    r.run(0.2);
    expect(r.screen()).toMatchObject({ stall: 0, pulse: false, hint: null });
    expect(r.screen().tracker!.line).toBe("Talk to Mara");
  });

  it("walking toward the target is never a stall", () => {
    const r = rig(top, "lean");
    r.w.guide = guide({ target: { area: "a", x: 10000, y: 0, label: "Mara" } });
    for (let i = 0; i < 80; i++) {
      r.w.px += 100;
      r.run(1);
    }
    expect(r.screen().stall).toBe(0);
    expect(r.titles("hint")).toEqual([]);
  });

  it("does not count time in a conversation or a fight", () => {
    const r = rig(top, "lean");
    r.w.guide = guide();
    r.w.mode = "dialogue";
    r.run(60);
    r.w.mode = "playing";
    r.run(1);
    expect(r.screen().stall).toBe(0);
    for (let i = 0; i < 40; i++) r.run(1, [{ t: "player_hurt", dmg: 1, x: 0, y: 0 }]);
    expect(r.screen().stall).toBe(0);
  });

  it("holds one instructional element at a time", () => {
    const r = rig(top, "lean");
    r.w.guide = guide();
    r.run(0.1, [{ t: "hint", about: "locked", text: "This door needs the Brass Key." }]);
    r.run(MESSAGE_POLICY.lean.stall.line + 5, []);
    const hints = r.d.notices.visible("hint");
    expect(hints.length).toBeLessThanOrEqual(1);
  });
});

describe("director: tutorial steps", () => {
  const lesson = { about: "interact", text: "Press {interact} beside people.", step: 2, of: 7 };

  it("a step the player completes within the delay is never drawn", () => {
    const r = rig(city, "lean");
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay - 1);
    expect(r.screen().lesson).toBeNull();
    r.w.tutorial = null;
    r.run(1, [{ t: "lesson", about: "interact", state: "done" }]);
    expect(r.screen().lesson).toBeNull();
  });

  it("is drawn after the delay without a count, and never returns once done", () => {
    const learned = memoryLearned();
    const r = rig(city, "lean", learned);
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay + 0.5);
    expect(r.screen().lesson).toMatchObject({ about: "interact", of: 0 });
    r.w.tutorial = null;
    r.run(1, [{ t: "lesson", about: "interact", state: "done" }]);
    const next = rig(city, "lean", learned);
    next.w.tutorial = lesson;
    next.run(30);
    expect(next.screen().lesson).toBeNull();
  });

  it("gives way to a hint that is already up", () => {
    const r = rig(city, "lean");
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay + 0.5);
    expect(r.screen().lesson).not.toBeNull();
    r.run(0.1, [{ t: "hint", about: "locked", text: "This door needs the Brass Key." }]);
    expect(r.screen().lesson).toBeNull();
  });

  it("a step for something the player already did is never drawn, in this session or the next", () => {
    const learned = memoryLearned();
    const r = rig(vale, "lean", learned);
    r.run(1, [{ t: "block", state: "mined", block: "oak", x: 0, y: 0, progress: 1 }, { t: "craft", recipe: "plank", item: "plank", n: 1 }]);
    for (const about of ["gather", "craft"]) {
      r.w.tutorial = { about, text: "Hit an Oak Tree with {attack} to chop it.", step: 5, of: 7 };
      r.run(MESSAGE_POLICY.lean.hintDelay + 2);
      expect(r.screen().lesson, about).toBeNull();
      expect(learned.has(`lesson:${about}`), about).toBe(true);
    }
    r.w.tutorial = { about: "build", text: "Press {build} to hold the Plank Wall.", step: 7, of: 7 };
    r.run(MESSAGE_POLICY.lean.hintDelay + 0.5);
    expect(r.screen().lesson).toMatchObject({ about: "build" });
  });

  it("a step the player has had time to read and a hint then cut off does not come back", () => {
    const r = rig(city, "lean");
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay + 4);
    expect(r.screen().lesson).not.toBeNull();
    r.run(12, [{ t: "hint", about: "locked", text: "This door needs the Brass Key." }]);
    expect(r.titles("hint")).toEqual([]);
    expect(r.screen().lesson).toBeNull();
  });

  it("a step cut off before it could be read returns once the hint is gone", () => {
    const r = rig(city, "lean");
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay + 0.5);
    expect(r.screen().lesson).not.toBeNull();
    r.run(12, [{ t: "hint", about: "locked", text: "This door needs the Brass Key." }]);
    expect(r.titles("hint")).toEqual([]);
    expect(r.screen().lesson).not.toBeNull();
  });

  it("a step that has been on screen ten seconds in all is not drawn again", () => {
    const r = rig(city, "lean");
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay + 5);
    expect(r.screen().lesson).not.toBeNull();
    r.w.tutorial = null;
    r.run(2);
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.lean.hintDelay + 4);
    expect(r.screen().lesson).not.toBeNull();
    r.run(3);
    expect(r.screen().lesson).toBeNull();
  });

  it("bare draws no step until the player stalls", () => {
    const r = rig(city, "bare");
    r.w.guide = guide();
    r.w.tutorial = lesson;
    r.run(MESSAGE_POLICY.bare.stall.pulse - 1);
    expect(r.screen().lesson).toBeNull();
    r.run(2);
    expect(r.screen().lesson).toMatchObject({ about: "interact" });
  });

  it("full density draws it at once with its count", () => {
    const r = rig(city, "full");
    r.w.tutorial = lesson;
    r.run(0.1);
    expect(r.screen().lesson).toMatchObject({ step: 2, of: 7 });
  });
});

describe("director: one line for one thing", () => {
  it("a save at a checkpoint is one chip", () => {
    const r = rig(city, "lean");
    r.run(0.5, [{ t: "checkpoint", x: 0, y: 0 }, toast("Game saved")]);
    expect(r.titles("minor")).toEqual(["Checkpoint reached"]);
  });

  it("losing the law once is the lesson about the law", () => {
    const learned = memoryLearned();
    const r = rig(city, "lean", learned);
    r.run(1, [{ t: "wanted", level: 0, from: 2 }]);
    r.w.tutorial = { about: "wanted", text: "Break their line of sight and leave the search circle.", step: 6, of: 6 };
    r.run(MESSAGE_POLICY.lean.hintDelay + 2);
    expect(r.screen().lesson).toBeNull();
    expect(learned.has("lesson:wanted")).toBe(true);
  });
});

describe("director: a step with a count", () => {
  it("the count stands beside the line and not inside it", () => {
    for (const line of ["Bring 3 Lost Pages to Pell (1 of 3).", "Bring 3 Lost Pages to Pell (1 so far)."]) {
      const r = rig(top, "full");
      r.w.quests = [quest({ progress: 1, goal: 3, instruction: line })];
      r.w.guide = guide({ instruction: line });
      r.run(0.1);
      expect(r.screen().tracker).toMatchObject({ line: "Bring 3 Lost Pages to Pell.", progress: { n: 1, of: 3 } });
      r.w.quests = [quest({ progress: 1, goal: 3, instruction: line, main: false })];
      expect(r.d.summary(stateOf(r.w)).quests[0]).toMatchObject({ line: "Bring 3 Lost Pages to Pell.", progress: { n: 1, of: 3 } });
    }
  });

  it("a line whose count is not shown beside it keeps it", () => {
    const line = "Bring 3 Lost Pages to Pell (2 of 3).";
    const r = rig(top, "full");
    r.w.quests = [quest({ instruction: line })];
    r.w.guide = guide({ instruction: line });
    r.run(0.1);
    expect(r.screen().tracker?.line).toBe(line);
  });
});

describe("director: fail conditions on the tracker", () => {
  const fails = ["Finish before the time runs out", "Do not get knocked out or arrested", "Keep the Ranch Horse in one piece"];

  it("below full density only the ones the screen does not already show are listed", () => {
    for (const [density, want] of [["full", fails], ["lean", [fails[2]]], ["bare", [fails[2]]]] as const) {
      const r = rig(city, density);
      r.w.quests = [quest({ fails, timeLeft: 40 })];
      r.w.guide = guide();
      r.run(0.1);
      expect(r.screen().tracker?.fails, density).toEqual(want);
    }
  });
});

describe("director: the same news twice", () => {
  const twice: SimEvent[] = [
    { t: "discover", poi: "pier_four", name: "Pier Four", kind: "dock" }, toast("Discovered Pier Four"),
    { t: "busted", cost: 40 }, toast("You were arrested and released at Pier Four. It cost you 40 Chits."),
  ];

  it("a found place and an arrest are each told once, in every density", () => {
    for (const density of ["full", "lean", "bare"] as const) {
      const r = rig(city, density);
      r.run(5);
      r.run(0.1, twice);
      const said = [...r.titles("minor"), ...r.titles("major")];
      expect(said.filter((x) => /Pier Four/.test(x)), density).toEqual(["You found Pier Four."]);
      expect(said.filter((x) => /arrested/.test(x)), density).toEqual(["You were arrested"]);
    }
  });

  it("nightfall and morning are left to the clock below full density", () => {
    const dark: SimEvent[] = [{ t: "clock", phase: "night", day: 1 }, { t: "clock", phase: "dawn", day: 2 }];
    const spec = structuredClone(city);
    spec.open!.clock.nights = 2;
    const lean = rig(spec, "lean");
    lean.run(5, dark);
    expect(lean.titles("minor")).toEqual([]);
    const full = rig(spec, "full");
    full.run(1, dark);
    expect(full.titles("minor")).toEqual(["It is night now, so stay near a light.", "It is the morning of day 2."]);
  });
});

describe("director: street events", () => {
  const trader = { kind: "trader", text: "A trader has stopped to the southeast, in the Mesa Ranches selling Canteen, which no shop sells. Go and buy one before they move on." };

  it("lean and bare name the event in one short sentence; full shows the sentence", () => {
    expect(eventLine("full", trader)).toBe(trader.text);
    expect(eventLine("lean", trader)).toBe("A trader nearby sells a Canteen.");
    expect(eventLine("bare", { kind: "ambush", text: "Rattler Bandits are closing in to the north. Fight them off or get away." })).toBe("Rattler Bandits are closing in.");
    expect(eventLine("lean", { kind: "stranded", text: "Take them to the Old Mill, southeast, in Mesa Ranches. They pay when you get there." })).toBe("Take them to the Old Mill.");
    expect(eventLine("lean", { kind: "stranded", text: "Someone to the north needs to get to the Old Mill. Go to them and offer to take them there." })).toBe("Someone nearby needs a ride.");
    expect(eventLine("lean", { kind: "new_kind", text: "A crowd has gathered. Go and look." })).toBe("A crowd has gathered.");
  });

  it("the screen carries the line", () => {
    const r = rig(city, "lean");
    r.w.event = { ...trader, x: 0, y: 0, timeLeft: 30 };
    r.run(0.1);
    expect(r.screen().event).toBe("A trader nearby sells a Canteen.");
  });
});

describe("director: what a stored game gets", () => {
  it("a game without a text style is lean", () => {
    const d = new Director({ spec: top, now: () => 0 });
    expect(d.density).toBe("lean");
    expect(d.screen(stateOf(world())).intro.length).toBeLessThanOrEqual(MESSAGE_POLICY.lean.introLines);
  });

  it("bare draws no side quests and no intro lines", () => {
    const r = rig(top, "bare");
    r.w.quests = [quest(), quest({ id: "q2", main: false, title: "Side" })];
    r.w.guide = guide();
    r.run(0.1);
    expect(r.screen().side).toEqual([]);
    expect(r.screen().intro).toEqual([]);
  });
});
