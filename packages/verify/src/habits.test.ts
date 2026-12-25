import { describe, expect, it } from "vitest";
import { cannotSpeak, foeKind } from "./foes";
import { joinedThoughts, splitThoughts, opensWithMyself, paperTalk, reasonTails, repeatsSelf, sharedFrames, teachesFight } from "./habits";

const people = [
  "They took my son from the bridge last night.", "Are you the one who fired at the police?", "Stay away from the river.", "Our captain sold us for a boat.",
  "Did anybody else get out?", "You left her there!", "My sister drives for them now.", "The dead came through the shop window.", "Give me the gun.", "We buried two people this morning.",
  "Nobody told us you were coming.", "You look like your father.",
];

describe("habits of a whole game", () => {
  it("leaves lines alone that people would say", () => {
    expect(reasonTails(people)).toEqual([]);
    expect(paperTalk(people)).toEqual([]);
    expect(opensWithMyself(people)).toEqual([]);
    expect(sharedFrames(people.map((text, i) => ({ text, speaker: `p${i % 4}` })))).toEqual([]);
  });

  it("finds the lines past the share that carry their reason", () => {
    const more = ["We left because the road was closed.", "The gate is shut, so we climbed.", "He ran because he was scared.", "The lamp broke, so we waited."];
    expect(reasonTails([...people, ...more])).toEqual([14, 15]);
  });

  it("finds talk about papers, and lets a name of the game through", () => {
    const more = ["The deed has my name on it.", "Your receipt was signed on Monday.", "The Deed Runner is back."];
    expect(paperTalk([...people, ...more], ["Deed Runner"])).toEqual([13]);
  });

  it("counts facts with a second thought hung on them, over one line in ten", () => {
    const more = ["Olga is waiting, and your debt dies with Kerr.", "You burned my barn, and I built it myself.", "Kerr is not finished, and neither are you.", "They let me go, but nobody told my sister."];
    expect(joinedThoughts([...people, ...more], ["Olga", "Kerr"])).toEqual([14, 15]);
    expect(joinedThoughts(["Take the tea, and drink it now.", "Steal me the boat, and I'll pay for your trouble.", "You're broke and I'm not.", "He has a wife and a son."])).toEqual([]);
  });

  it("makes two sentences of two thoughts, and leaves a condition whole", () => {
    expect(splitThoughts("Olga is waiting, and your debt dies with Kerr.", ["Olga", "Kerr"])).toBe("Olga is waiting. Your debt dies with Kerr.");
    for (const line of ["If you lose, and he finds out, we are finished.", "Bring me the boat, and I'll pay you.", "Take the tea, and drink it now."]) expect(splitThoughts(line)).toBe(line);
  });

  it("finds one opening in several mouths", () => {
    const more = ["I'd like my boat back.", "I'd like you to leave.", "I'd like to see him hang."].map((text, i) => ({ text, speaker: `p${i}` }));
    expect(sharedFrames([...people.map((text) => ({ text, speaker: "x" })), ...more])).toEqual([{ line: 14, frame: "i'd like" }]);
  });

  it("finds a person saying the same thing twice", () => {
    const said = [{ text: "They took my son from the bridge.", speaker: "Ana" }, { text: "Your son was taken from the bridge?", speaker: "Bo" }, { text: "My son is gone from the bridge.", speaker: "Ana" }];
    expect(repeatsSelf(said)).toEqual([2]);
  });

  it("tells a threat from a lesson", () => {
    expect(teachesFight("Step back before my swing lands.")).toBe(true);
    expect(teachesFight("I fed this town for ten years, and it sent you to kill me.")).toBe(false);
  });
});

describe("what a boss is", () => {
  it("knows an innocent from a foe", () => {
    expect(foeKind({ name: "Button", title: "the runaway carthorse" })).toBe("innocent");
    expect(foeKind({ name: "Button", looks: "a frightened brown horse with a broken harness" })).toBe("innocent");
    expect(foeKind({ name: "The Undead Horse" })).toBe("foe");
    expect(foeKind({ name: "The Two O'Clock Train" })).toBe("machine");
    expect(foeKind({ name: "Cornelius Vane", title: "Land Baron", looks: "a man on a black horse" })).toBe("foe");
  });

  it("lets no bear or engine talk, unless the player is an animal too", () => {
    const world = (tags: string) => ({ npcs: [], player: { name: "Ines", look: { tags } } }) as unknown as Parameters<typeof cannotSpeak>[0];
    expect(cannotSpeak(world("polar researcher in a red coat"), { id: "b", name: "Night Bear" })).toBe(true);
    expect(cannotSpeak(world("hermit crab knight"), { id: "b", name: "Tangle Eel" })).toBe(false);
    expect(cannotSpeak(world("a guard"), { id: "b", name: "The Rail Engine" })).toBe(true);
    expect(cannotSpeak(world("a guard"), { id: "b", name: "Cornelius Vane" })).toBe(false);
  });
});
