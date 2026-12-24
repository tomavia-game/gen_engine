import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { Flag, type QuestView, type SimEvent, type SimState } from "@gen/spec";
import { controlWord, parseTokens, plainText } from "./tokens";
import { dodge, formatDistance, hitOf, labelText, nearFade, placeWaypoint } from "./waypoint";
import { BRIEFING_MS, LANES, Notices } from "./notices";
import { activeQuests, goalText, nextStep, questLine, waypointTarget } from "./objectives";
import { interactTarget } from "./labels";

const side = FIXTURES.side_emberwake!;

function clock() {
  let t = 1000;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

describe("control tokens", () => {
  it("splits known tokens from text", () => {
    expect(parseTokens("Press {jump} to leap.")).toEqual([{ text: "Press " }, { token: "jump" }, { text: " to leap." }]);
  });

  it("replaces each token with the control for the device", () => {
    const text = "Press {jump}, then {dash}. {interact} to talk, {move} to walk.";
    expect(plainText(text, "keyboard", "side")).toBe("Press Space, then Shift. E to talk, WASD to walk.");
    expect(plainText(text, "gamepad", "side")).toBe("Press A, then B. LT to talk, LS to walk.");
    expect(plainText(text, "gamepad", "top")).toBe("Press A, then B. A to talk, LS to walk.");
    expect(plainText(text, "touch", "side")).toBe("Press the Jump button, then the Dash button. the Interact button to talk, the left stick to walk.");
  });

  it("names touch buttons the way the touch controls label them", () => {
    expect(controlWord("attack", "touch", "side", () => "Watch Blade")).toBe("the Watch Blade button");
  });

  it("covers every documented token on every device", () => {
    for (const t of ["move", "jump", "attack", "secondary", "special", "dash", "interact", "item"] as const) {
      for (const k of ["keyboard", "gamepad", "touch"] as const) {
        const out = plainText(`{${t}}`, k, "side");
        expect(out).not.toMatch(/[{}]/);
        expect(out.length).toBeGreaterThan(0);
      }
    }
  });

  it("shows unknown tokens as plain words, never raw braces", () => {
    expect(plainText("Hold {quick_item} or {Map}.", "keyboard", "side")).toBe("Hold quick item or Map.");
    expect(plainText("A stray { brace } and {} empty", "keyboard", "side")).toBe("A stray brace and  empty");
    expect(plainText("Odd {jump", "keyboard", "side")).toBe("Odd jump");
  });

  it("is case and space tolerant for known tokens", () => {
    expect(parseTokens("{ Jump }")).toEqual([{ token: "jump" }]);
  });
});

describe("waypoint geometry", () => {
  const box = { width: 800, height: 600, insets: { top: 40, right: 40, bottom: 40, left: 40 } };

  it("pins the marker on the target when it is on screen", () => {
    expect(placeWaypoint({ ...box, target: { x: 300, y: 200, visible: true }, origin: { x: 400, y: 300 } }))
      .toEqual({ mode: "on", x: 300, y: 200 });
  });

  it("puts the arrow on the right edge for a target straight to the right", () => {
    const p = placeWaypoint({ ...box, target: { x: 2000, y: 300, visible: false }, origin: { x: 400, y: 300 } });
    expect(p.mode).toBe("edge");
    expect(p.x).toBeCloseTo(760);
    expect(p.y).toBeCloseTo(300);
    expect(p.mode === "edge" && p.angle).toBeCloseTo(0);
  });

  it("follows the line from the player to the target and exits through the nearer edge", () => {
    const p = placeWaypoint({ ...box, target: { x: -600, y: -700, visible: false }, origin: { x: 400, y: 300 } });
    expect(p.mode).toBe("edge");
    expect(p.y).toBeCloseTo(40);
    expect(p.x).toBeCloseTo(140);
    expect(p.mode === "edge" && p.angle).toBeCloseTo(-3 * Math.PI / 4);
  });

  it("points down for a target below the screen", () => {
    const p = placeWaypoint({ ...box, target: { x: 400, y: 5000, visible: false }, origin: null });
    expect(p).toMatchObject({ mode: "edge", x: 400, y: 560 });
    expect(p.mode === "edge" && p.angle).toBeCloseTo(Math.PI / 2);
  });

  it("treats a point reported out of view as off screen even inside the box", () => {
    expect(placeWaypoint({ ...box, target: { x: 300, y: 200, visible: false }, origin: { x: 400, y: 300 } }).mode).toBe("edge");
  });

  it("clamps an origin outside the inset box and survives a target on the origin", () => {
    const p = placeWaypoint({ ...box, target: { x: 900, y: 300, visible: false }, origin: { x: 900, y: 300 } });
    expect(p.mode).toBe("edge");
    expect(p.x).toBeGreaterThanOrEqual(40);
    expect(p.x).toBeLessThanOrEqual(760);
  });

  it("slides an arrow and its label clear of a HUD widget", () => {
    const tracker = { left: 500, top: 0, right: 800, bottom: 250 };
    const out = dodge({ x: 760, y: 150 }, { left: 200, right: 20, up: 20, down: 20 }, [tracker], { left: 40, top: 40, right: 760, bottom: 560 }, 6);
    expect(out.x).toBe(760);
    expect(out.y).toBe(250 + 6 + 20);
  });

  it("finds a way past widgets that send it back and forth", () => {
    const menu = { left: 380, top: 4, right: 560, bottom: 40 };
    const money = { left: 500, top: 44, right: 560, bottom: 58 };
    const weapon = { left: 480, top: 60, right: 560, bottom: 110 };
    const buttons = { left: 360, top: 124, right: 560, bottom: 210 };
    const ext = { left: 90, right: 18, up: 18, down: 18 };
    const widgets = [menu, money, weapon, buttons];
    const out = dodge({ x: 540, y: 26 }, ext, widgets, { left: 26, top: 26, right: 542, bottom: 294 }, 6);
    for (const r of widgets) {
      expect(out.x + ext.right <= r.left || out.x - ext.left >= r.right || out.y + ext.down <= r.top || out.y - ext.up >= r.bottom).toBe(true);
    }
  });

  it("tells when the name over a target sits under a card, and lets the pin alone", () => {
    const card = { left: 20, top: 20, right: 270, bottom: 60 };
    const name = { left: 40, right: 40, up: 70, down: -50 };
    expect(hitOf({ x: 250, y: 110 }, name, [card])).toBe(card);
    expect(hitOf({ x: 250, y: 135 }, name, [card])).toBeUndefined();
    expect(hitOf({ x: 320, y: 110 }, name, [card])).toBeUndefined();
  });

  it("a target's name starts with a capital", () => {
    expect(labelText("the way to Beacon Summit")).toBe("The way to Beacon Summit");
    expect(labelText("Fen")).toBe("Fen");
  });

  it("leaves an arrow alone when nothing is in the way", () => {
    const p = { x: 40, y: 300 };
    expect(dodge(p, { left: 20, right: 200, up: 20, down: 20 }, [{ left: 500, top: 0, right: 800, bottom: 250 }], { left: 40, top: 40, right: 760, bottom: 560 })).toEqual(p);
  });

  it("formats distances roughly and fades when the player is on the target", () => {
    expect(formatDistance(3.2)).toBe("3 m");
    expect(formatDistance(23)).toBe("25 m");
    expect(formatDistance(137)).toBe("140 m");
    expect(nearFade(0.5)).toBe(0);
    expect(nearFade(10)).toBe(1);
    expect(nearFade(2.5)).toBeGreaterThan(0);
    expect(nearFade(2.5)).toBeLessThan(1);
  });
});

describe("objective cards", () => {
  const quest = (id: string, state: "started" | "advanced" | "done", text: string): SimEvent => ({ t: "quest", quest: id, state, text });

  it("queues cards one at a time instead of stacking them", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.handle([
      { t: "banner", text: "The frost deepens", sub: "" },
      quest("old_flames", "done", "You gathered 5 Ember Shards."),
      quest("wake_the_flame", "advanced", "Defeat the Rime Warden at Beacon Summit."),
    ], side);
    expect(n.visible("major")).toHaveLength(1);
    expect(n.queuedCount("major")).toBe(2);
    const seen: string[] = [];
    for (let i = 0; i < 6 && (n.visible("major").length || n.queuedCount("major")); i++) {
      const v = n.visible("major")[0]!;
      seen.push(`${v.sub ?? ""}|${v.title}`);
      c.advance(v.until - c.now() + 1);
      n.tick();
    }
    expect(seen).toEqual([
      "|The frost deepens",
      "Objective complete|You gathered 5 Ember Shards.",
      "New objective|Defeat the Rime Warden at Beacon Summit.",
    ]);
  });

  it("keeps an objective card up long enough to read even with a backlog", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.handle([quest("wake_the_flame", "advanced", "Defeat the Rime Warden at Beacon Summit.")], side);
    for (let i = 0; i < 3; i++) n.push("major", { title: `Banner ${i}` });
    c.advance(LANES.major.min + 10);
    n.tick();
    expect(n.visible("major")[0]!.kind).toBe("objective");
  });

  it("holds cards behind a dialogue and shows them once it closes", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.observe({ mode: "playing" });
    n.observe({ mode: "dialogue" });
    n.handle([quest("wake_the_flame", "advanced", "Find the Beacon Key on the Frozen Stair.")], side);
    expect(n.held).toBe(true);
    expect(n.visible("major")).toHaveLength(0);
    c.advance(60_000);
    n.tick();
    expect(n.queuedCount("major")).toBe(1);
    n.observe({ mode: "playing" });
    const v = n.visible("major")[0]!;
    expect(v.title).toBe("Find the Beacon Key on the Frozen Stair.");
    expect(v.until - c.now()).toBeGreaterThan(LANES.major.min);
  });

  it("freezes a card that was showing when a dialogue opened", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.handle([quest("wake_the_flame", "advanced", "Find the Beacon Key.")], side);
    const left = n.visible("major")[0]!.until - c.now();
    n.observe({ mode: "dialogue" });
    c.advance(30_000);
    n.tick();
    n.observe({ mode: "playing" });
    expect(n.visible("major")[0]!.until - c.now()).toBe(left);
  });

  it("replaces a queued card for the same quest instead of counting it up", () => {
    const n = new Notices(clock().now);
    n.push("major", { title: "Busy" });
    n.handle([quest("wake_the_flame", "started", "Climb the Frozen Stair."), quest("wake_the_flame", "advanced", "Find the Beacon Key.")], side);
    expect(n.queuedCount("major")).toBe(1);
    n.dismiss(n.visible("major")[0]!.id);
    expect(n.visible("major")[0]).toMatchObject({ title: "Find the Beacon Key.", count: 1 });
  });

  it("shows the briefing when play starts and lets it cover the opening quest", () => {
    const c = clock();
    const n = new Notices(c.now);
    n.observe({ mode: "title" });
    n.observe({ mode: "intro" });
    n.observe({ mode: "playing" });
    n.handle([quest("wake_the_flame", "started", "Climb the Frozen Stair.")], side);
    expect(n.visible("major")[0]!.kind).toBe("briefing");
    expect(n.queuedCount("major")).toBe(0);
    n.push("major", { title: "Wave 1" });
    c.advance(LANES.major.min + 10);
    n.tick();
    expect(n.visible("major")[0]!.kind).toBe("briefing");
    c.advance(BRIEFING_MS);
    n.tick();
    expect(n.visible("major")[0]!.title).toBe("Wave 1");
  });

  it("does not brief again when play resumes from a dialogue", () => {
    const n = new Notices(clock().now);
    n.observe({ mode: "playing" });
    n.observe({ mode: "dialogue" });
    n.observe({ mode: "playing" });
    expect(n.visible("major")).toHaveLength(0);
  });
});

function qv(p: Partial<QuestView>): QuestView {
  return { id: "q", title: "Q", state: "active", stage: 0, text: "Stage", progress: 0, goal: 1, main: false, instruction: "", target: null, ...p };
}

function st(p: Partial<SimState>): SimState {
  return { areaId: "a", quests: [], guide: null, mode: "playing", entities: [], ...p } as SimState;
}

describe("objectives", () => {
  it("prefers the instruction and falls back to the stage title", () => {
    expect(questLine(qv({ instruction: "Bring 3 Lost Pages to Pell." }))).toBe("Bring 3 Lost Pages to Pell.");
    expect(questLine(qv({ instruction: "" }))).toBe("Stage");
  });

  it("orders the main quest first", () => {
    const qs = [qv({ id: "a" }), qv({ id: "m", main: true }), qv({ id: "b", state: "done" })];
    expect(activeQuests(qs).map((q) => q.id)).toEqual(["m", "a"]);
  });

  it("marks the guide as a detour only when it differs from the main stage", () => {
    const main = qv({ id: "m", main: true, instruction: "Defeat the Rime Warden at Beacon Summit." });
    expect(nextStep(st({ quests: [main], guide: { instruction: "Defeat the Rime Warden at Beacon Summit", reason: "", target: null } }))!.detour).toBe(false);
    const d = nextStep(st({ quests: [main], guide: { instruction: "Open the chest to get the Beacon Key.", reason: "The gate needs the Beacon Key.", target: null } }))!;
    expect(d).toMatchObject({ detour: true, reason: "The gate needs the Beacon Key." });
    expect(nextStep(st({ quests: [main] }))!.instruction).toBe(main.instruction);
  });

  it("points the waypoint at the guide, else the main quest, and only in this area", () => {
    const t = { area: "a", x: 1, y: 2, label: "Pell" };
    const main = qv({ main: true, target: { ...t, label: "main" } });
    expect(waypointTarget(st({ quests: [main], guide: { instruction: "x", reason: "", target: t } }))!.label).toBe("Pell");
    expect(waypointTarget(st({ quests: [main] }))!.label).toBe("main");
    expect(waypointTarget(st({ quests: [qv({ main: true, target: { ...t, area: "b" } })] }))).toBeNull();
    expect(waypointTarget(st({ quests: [qv({ main: true })] }))).toBeNull();
  });

  it("uses the written goal, else the synopsis", () => {
    expect(goalText({ ...side, text: { ...side.text, goal: "" } })).toBe(side.meta.synopsis);
    expect(goalText({ ...side, text: { ...side.text, goal: "Relight the beacon." } })).toBe("Relight the beacon.");
    expect(goalText(side)).toBe(side.text.goal);
  });
});

describe("interact prompt", () => {
  const ent = (kind: "npc" | "object" | "pickup", ref: string) =>
    st({ entities: [{ id: 2, kind, ref, flags: Flag.Interactable } as SimState["entities"][number]] });

  it("says what will happen and to what", () => {
    expect(interactTarget(ent("npc", "old_tamsin"), side)!.phrase).toBe("Talk to Old Tamsin");
    expect(interactTarget(ent("object", "chest"), side)!.phrase).toBe("Open chest");
    expect(interactTarget(ent("object", "torch"), side)!.phrase).toBe("Light torch");
    expect(interactTarget(ent("object", "campfire"), side)!.phrase).toBe("Rest at the campfire");
    expect(interactTarget(ent("object", "summit_gate"), side)!.phrase).toBe("Open Summit Gate");
  });
});
