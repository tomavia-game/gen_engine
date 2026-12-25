import { describe, expect, it } from "vitest";
import { TEXT_RULES, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { isFiller, plainTextIssues, plainTip, staticCheck, wrongAdvice, textKinds, ENEMY_ANSWERS } from "@gen/verify";
import { visitsTo } from "@gen/verify/dynamic/visits";
import { closeCards, keepQuiet, needsCard, openCards, plainCard } from "./cards";
import { problemsOf, rowsOf } from "./editor";
import { answersFor } from "./phases";
import { EVERY_VISIT, momentOf } from "./moment";
import { engineHints, neverShown, oneTelling, sayWhatIsShown, trackerWords } from "./shown";
import { enforcePlainText } from "./templates";
import { plainestTrue } from "./truth";
import { allStandIns, isStandIn, settleVisits, slotOf } from "./visits";
import { settleWhole } from "./whole";
import { written } from "./written.testkit";

const SEED = 7;
type Talk = GameSpec["dialogues"][number];

const whole = (name: string): GameSpec => {
  const s = written(parseSpec(FIXTURES[name]!));
  s.meta.text!.rules = TEXT_RULES;
  return s;
};
const town = () => whole("top_lanternfox");
const city = () => whole("open_saltmarrow");
const line = (id: string, who: string, text: string, more: Partial<Talk["nodes"][number]> = {}): Talk["nodes"][number] => ({ id, who, text, emote: "neutral", next: "end", choices: [], do: [], ...more });
const act = (what: string, ref: string) => ({ do: what, ref, n: 1, at: "", text: "" }) as Talk["nodes"][number]["do"][number];
const answer = (text: string, more: Partial<Talk["nodes"][number]["choices"][number]> = {}) => ({ text, next: "end", if: [], do: [], ...more }) as Talk["nodes"][number]["choices"][number];

function talk(s: GameSpec, npc: string, nodes: Talk["nodes"]): Talk {
  const who = s.npcs.find((n) => n.id === npc)!;
  who.dialogue = `${npc}_said`;
  s.dialogues = s.dialogues.filter((d) => d.id !== who.dialogue);
  s.dialogues.push({ id: who.dialogue, starts: [{ node: nodes[0]!.id, if: [] }], nodes });
  return s.dialogues.at(-1)!;
}

describe("one person, more than one visit", () => {
  it("a talk that hands something over plays once in the running game", () => {
    const s = town();
    const npc = "postmaster_ode";
    talk(s, npc, [line("hello", npc, "Take this bun.", { do: [act("give_item", s.items.find((i) => i.kind === "heal")!.id)] })]);
    const world = buildWorld(s, SEED);
    const twice = [["Take this bun."], ["Take this bun."]];
    expect(visitsTo(s, world, SEED, npc, [0, 0]).map((v) => v.lines)).toEqual(twice);
    settleVisits(s);
    const again = visitsTo(parseSpec(s), world, SEED, npc, [0, 0, 0]).map((v) => v.lines);
    expect(again[0]).toEqual(["Take this bun."]);
    expect(again[1]).toHaveLength(1);
    expect(again[1]).not.toEqual(again[0]);
    expect(again[2]).toEqual(again[1]);
  });

  it("a choice already made is not offered again, and every answer gets a reply", () => {
    const s = town();
    const npc = "postmaster_ode";
    talk(s, npc, [line("ask", npc, "Shall I keep the lamp or give it to Sedge?", { choices: [answer("Keep it.", { do: [act("set_flag", "kept_lamp")] }), answer("Give it to Sedge.", { do: [act("set_flag", "gave_lamp")] })] })]);
    settleVisits(s);
    const world = buildWorld(s, SEED);
    for (const pick of [0, 1]) {
      const [first, second] = visitsTo(parseSpec(s), world, SEED, npc, [pick, pick]);
      expect(first!.lines).toHaveLength(2);
      expect(second!.lines).toHaveLength(1);
      expect(second!.lines[0]).not.toContain("Shall I keep");
    }
  });

  it("somebody the player must bring something to never has nothing to say", () => {
    const s = town();
    const npc = "baker_fen";
    s.npcs.find((n) => n.id === npc)!.dialogue = "";
    s.npcs.find((n) => n.id === npc)!.shop = [];
    const world = buildWorld(s, SEED);
    expect(visitsTo(s, world, SEED, npc, [0])[0]!.toasts.join(" ")).toContain("has nothing to say");
    settleVisits(s);
    const [heard] = visitsTo(parseSpec(s), world, SEED, npc, [0]);
    expect(heard!.lines).toHaveLength(1);
    expect(heard!.toasts.join(" ")).not.toContain("has nothing to say");
  });

  it("somebody who is escorted has a line for that job and one for every other visit", () => {
    const s = city();
    const job = s.quests.find((q) => q.mission)!;
    const npc = s.npcs[0]!;
    talk(s, npc.id, [line("hello", npc.id, "They took my boat.")]);
    job.stages[0]!.objective = { ...job.stages[0]!.objective, type: "escort", ref: npc.id };
    settleVisits(s);
    const d = s.dialogues.find((x) => x.id === npc.dialogue)!;
    expect(d.starts.map((x) => slotOf(x.node))).toEqual(["visit", ""]);
    expect(d.starts[0]!.if).toMatchObject([{ test: "quest", ref: job.id, op: "active" }]);
  });

  it("settles once and leaves a game under the older rules alone", () => {
    for (const s of [town(), city()]) {
      settleVisits(s);
      const once = structuredClone(s);
      settleVisits(s);
      expect(s).toEqual(once);
    }
    const old = written(parseSpec(FIXTURES.top_lanternfox!));
    const before = structuredClone(old);
    settleVisits(old);
    openCards(old);
    closeCards(old);
    expect(old).toEqual(before);
  });

  it("breaks no rule of the game's shape and asks the writer for every line it opened", () => {
    for (const s of [town(), city()]) {
      const before = staticCheck(s).issues.filter((i) => i.severity === "error").map((i) => i.code + i.path);
      settleVisits(s);
      expect(staticCheck(s).issues.filter((i) => i.severity === "error").map((i) => i.code + i.path)).toEqual(before);
      const asked = problemsOf(s);
      s.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => { if (slotOf(n.id)) expect(asked.has(`dialogues[${di}].nodes[${ni}].text`)).toBe(true); }));
    }
  });
});

describe("a line nobody wrote", () => {
  it("is plain enough to pass every check, and keeps to its visit in the finished game", () => {
    for (const text of allStandIns()) {
      const s = city();
      const d = talk(s, s.npcs[0]!.id, [line("hello", s.npcs[0]!.id, text)]);
      expect(isFiller(text), text).toBe(false);
      expect(plainTextIssues(s).filter((i) => i.path === `dialogues[${s.dialogues.indexOf(d)}].nodes[0].text`), text).toEqual([]);
    }
    for (const s of [town(), city()]) {
      settleVisits(s);
      const opened = s.dialogues.flatMap((d) => d.nodes.filter((n) => slotOf(n.id))).map((n) => n.text);
      enforcePlainText(s);
      expect(s.dialogues.flatMap((d) => d.nodes.filter((n) => slotOf(n.id))).map((n) => n.text)).toEqual(opened);
      expect(opened.every(isStandIn)).toBe(true);
    }
  });
});

describe("what the writer is told", () => {
  it("a default line is heard on every visit, with that person's jobs", () => {
    const s = city();
    const job = s.quests.find((q) => q.mission?.giver)!;
    const npc = s.npcs.find((n) => n.id === job.mission!.giver)!;
    const d = talk(s, npc.id, [line("hello", npc.id, "They took my boat.")]);
    const where = momentOf(s, `dialogues[${s.dialogues.indexOf(d)}].nodes[0].text`);
    expect(where).toContain(EVERY_VISIT);
    expect(where).toMatch(/gives job \d/);
    expect(where).toContain("on the job's card");
  });

  it("a line before a choice names what is chosen", () => {
    const s = city();
    const npc = s.npcs[0]!;
    const d = talk(s, npc.id, [line("ask", npc.id, "Well?", { choices: [answer("Keep it."), answer("Burn it.")] })]);
    expect(momentOf(s, `dialogues[${s.dialogues.indexOf(d)}].nodes[0].text`)).toContain(`"Keep it." or "Burn it.", so it names what is being chosen and asks`);
  });

  it("when a job ends, the step just done is done", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.mission);
    s.quests[qi]!.rewards = [{ ...act("call", s.npcs[0]!.id), text: "That's done." }];
    expect(momentOf(s, `quests[${qi}].rewards[0].text`)).toMatch(/is finished, and everything in it is done/);
  });
});

describe("a job's card", () => {
  it("is asked for on every main job with a giver, and an unwritten one is never shown", () => {
    const s = city();
    for (const q of s.quests) q.desc = "";
    openCards(s);
    const cards = s.quests.filter((q) => q.desc);
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((q) => needsCard(s, q) && q.desc === plainCard(s, q))).toBe(true);
    expect(cards.every((q) => problemsOf(s).has(`quests[${s.quests.indexOf(q)}].desc`))).toBe(true);
    enforcePlainText(s);
    expect(s.quests.every((q) => !q.desc)).toBe(true);
  });

  it("does not make the law watch a car it did not watch before", () => {
    const base = city();
    base.open!.wanted = { ...base.open!.wanted!, faction: base.factions![0]!.id };
    const q = base.quests.find((x) => x.mission)!;
    q.desc = "";
    q.stages[0]!.objective.type = "steal";
    q.stages[0]!.text = "Take the car";
    const now = structuredClone(base);
    now.quests.find((x) => x.id === q.id)!.desc = "The police took this car from Rosa's brother.";
    keepQuiet(base, now);
    expect(now.quests.find((x) => x.id === q.id)!.desc).toBe("");
  });
});

describe("what the player really sees", () => {
  it("the title screen does not say one thing twice", () => {
    const s = town();
    s.meta.tagline = "The Rime Warden put out the valley's beacon.";
    s.meta.synopsis = "The Rime Warden put out the beacon in the valley. Old Tamsin kept it lit for forty years.";
    expect(oneTelling(s)).toBe("Old Tamsin kept it lit for forty years.");
    expect(problemsOf(s).get("meta.synopsis")!.join(" ")).toContain("right above it");
  });

  it("the story's endings stand for the win text nobody sees", () => {
    const s = city();
    expect(s.open!.story!.endings.length).toBeGreaterThan(0);
    s.win.text = "Something else happened.";
    expect(neverShown(s).has("win.text")).toBe(true);
    sayWhatIsShown(s);
    expect(s.open!.story!.endings.map((e) => e.text)).toContain(s.win.text);
    expect(rowsOf(s).some((r) => r.line.path === "win.text")).toBe(false);
  });

  it("a stage that names another place gets the tracker's words", () => {
    const s = town();
    const q = s.quests[0]!;
    const stage = q.stages.find((x) => x.objective.type === "deliver")!;
    const elsewhere = s.regions.at(-1)!.name;
    const right = trackerWords(s, q, stage);
    stage.text = `Take the letter to ${elsewhere}`;
    expect(trackerWords(s, q, stage)).not.toBe("");
    expect(trackerWords(s, q, stage)).not.toContain(elsewhere);
    expect(right).toBe("");
    const to = s.npcs.find((n) => n.id === stage.objective.to)!;
    stage.text = `Take the letter to ${to.name} in ${s.regions.find((r) => r.id === to.region)!.name}`;
    expect(trackerWords(s, q, stage)).toBe("");
  });

  it("hints the engine can settle are the engine's", () => {
    const s = town();
    s.text.hints = [{ about: "interact", text: "Press it near a lamp to light it." }];
    engineHints(s);
    expect(s.text.hints[0]!.text).toBe("Talk to people, read signs and open chests.");
  });
});

describe("advice about a fight", () => {
  it("comes true against the enemy it names, or is replaced by the engine's own", () => {
    const s = city();
    const foe = s.enemies[0]!;
    foe.archetype = "charger";
    foe.faction = "";
    const npc = s.npcs[0]!;
    const d = talk(s, npc.id, [line("tip", npc.id, `${plainTip(foe).split(".")[0]}. Stand still and hit it.`)]);
    const path = `dialogues[${s.dialogues.indexOf(d)}].nodes[0].text`;
    const wrong = () => wrongAdvice(s, textKinds(s)).filter((u) => u.path === path);
    expect(wrong()).toHaveLength(1);
    d.nodes[0]!.text = plainTip(foe);
    expect(wrong()).toEqual([]);
  });

  it("the engine's own tip passes the check for every enemy it knows", () => {
    const s = city();
    for (const archetype of Object.keys(ENEMY_ANSWERS) as (keyof typeof ENEMY_ANSWERS)[]) {
      expect(ENEMY_ANSWERS[archetype].means.test(ENEMY_ANSWERS[archetype].answer), archetype).toBe(true);
      s.enemies[0]!.archetype = archetype;
      const d = talk(s, s.npcs[0]!.id, [line("tip", s.npcs[0]!.id, plainTip(s.enemies[0]!))]);
      expect(plainTextIssues(s).filter((i) => i.path === `dialogues[${s.dialogues.indexOf(d)}].nodes[0].text`), archetype).toEqual([]);
    }
  });

  it("a shield banner is the engine's even when the written one tells the player to break it", () => {
    const s = town();
    const boss = s.bosses[0]!;
    boss.phases[1]!.attacks = [{ ...boss.phases[1]!.attacks[0]!, pattern: "shield_phase", minion: s.enemies[0]!.id }];
    s.rules.push({ id: "shield_up", on: "boss_phase", ref: boss.id, n: 2, if: [], do: [{ ...act("banner", ""), text: "Break the guards' shields" }], once: true });
    settleWhole(s);
    const banner = s.rules.at(-1)!.do[0]!.text;
    expect(banner).toMatch(/^Defeat the .+ to drop the shield$/);
    expect(answersFor(s).find((a) => a.before === banner)?.text).toBe(banner);
  });
});

describe("the plainest true line", () => {
  it("never asks for a job in a line heard on every visit", () => {
    const s = city();
    const giver = s.npcs.find((n) => s.quests.some((q) => q.mission?.giver === n.id))!;
    const d = talk(s, giver.id, [line("hello", giver.id, "Will you get my boat back?")]);
    const plain = plainestTrue(s, `dialogues[${s.dialogues.indexOf(d)}].nodes[0].text`)!;
    expect(plain).toMatch(/^(?:What do you want|Do we have|Is there something you want)/);
  });
});
