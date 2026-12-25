import { describe, expect, it } from "vitest";
import { beyondRhythm, repeatedPhrases, retoldLines, tooEven, overusedName, overusedTitle, restatesName, rhythmOf, signsIn, SIGN_MEANS, SIGNS, type Sign } from "./signs";

const NAMES = ["Rosa Delgado", "Baron Vane", "Vane", "Sam Tully", "Trestle Key", "Ledger", "Strongbox", "Hank"];
const signs = (text: string) => signsIn(text, { names: NAMES, spoken: true }).map((h) => h.sign);

const BAD: Record<Sign, string[]> = {
  clipped: ["Mabel knows his books. She wants out.", "I've got the key. Come talk.", "Wrong camp. It'll cost you blood."],
  splice: ["Free Sam Tully, you get the Trestle Key.", "Skip a checkpoint, no pay.", "Scratch the van, you pay for it.", "Miss him, lose the letter."],
  dropped: ["Coach carries a strongbox down that road.", "Stable's yours if you want it.", "I told you already. Horse still isn't here."],
  verbless: ["Another drifter against the whole railroad."],
  contrast: ["It's not a robbery, it's a delivery.", "This isn't about the money. It's about the farm.", "He's not just a baker.", "I want the letter, not excuses.", "No maps, no lights, just the river.", "The bill's settled. Vane's not."],
  triad: ["All I have left is a drifter, a stolen horse and a bridge.", "He took our tools, seeds and lanterns."],
  tacked: ["The bridge comes down at noon, cutting off the whole valley.", "She sold the mill, leaving the town without bread."],
  significance: ["That lamp is a testament to my father.", "Finding it would be a turning point for us.", "After tonight nothing will be the same."],
  copula: ["This shed serves as my office.", "The harbour boasts four cranes."],
  vocabulary: ["The market is vibrant on Sundays.", "This underscores how late we are."],
  stock: ["The city remembers what you did.", "An ancient evil lives under the mill.", "Some debts never die."],
  quip: ["Rules are rules, and mine are on the door.", "The horses have noticed.", "Clever. I would have used the window.", "You break it, you buy it."],
  setup: ["Here's the thing: I sold it.", "The catch? It only runs on Tuesdays."],
  feeling: ["You feel a chill near the well.", "The air hangs heavy in there."],
  must: ["Make sure you bring the rope.", "Remember to feed the goats."],
  screen: ["The marker on your map shows the way.", "Click the door."],
  label: ["Step 1 is the mill.", "Missing Goats: Find them all."],
  address: ["Greetings, I run the ferry.", "Come in, traveler.", "Well, look who crawled out of the river.", "You're still alive? Good."],
  dash: ["I sold it — all of it."],
  exclaim: ["Run! Go! Now!"],
  confides: ["I am angry with you, two of my men are dead.", "The van is coming and I'm shaking.", "I'm scared of him now."],
  plea: ["I'm begging you to turn back.", "After everything I did for you?", "You sold my road and I trusted you!", "Please, don't make me kill the only man who ever ate at my table."],
  mood: [],
  hollow: ["Needless to say, I was cross.", "At the end of the day it is only a boat."],
};

const GOOD = [
  "I've been here since six and nobody has bought a single loaf.",
  "My brother borrowed the van on Tuesday and I haven't seen either of them since.",
  "The bridge has been shut since the flood, so everyone goes round by the quarry.",
  "If you find the key, could you leave it with Mrs Osei at number nine?",
  "He pays forty dollars a crate, which is more than the job is worth, if you ask me.",
  "I think the dog is still in there. I heard it barking last night.",
  "Thanks. I'll tell my mother you came by.",
  "Yes, I sold him the boat. He paid in cash and he didn't ask for a receipt.",
  "You're back early. Did they let you in?",
  "I don't sell to the police, and I'd rather you didn't tell them I said so.",
  "Bring me the letter and I'll pay you for it.",
  "Keep the lamp lit while you're down there, because the bats don't like it.",
  "The harbour office is the green building next to the ice house.",
  "It's not far.",
  "I'm not sure he's coming.",
  "No, I haven't seen her.",
  "The well is dry, and it has been since August.",
  "This is my grandmother's shop. She had a stall here before the war.",
  "I was going to fix the roof, but the ladder is at my cousin's.",
  "We open at seven. If you want fresh bread, that's when to come.",
  "The generator needs two fuses and I have one of them here.",
  "She said she would be back by evening, and it's nearly midnight.",
  "The kids found a tunnel under the school and nobody has told their parents.",
  "Hold the rope and don't let go until I'm across.",
  "Turn left at the mill, then keep going until you can smell the pigs.",
  "I counted eleven of them on the roof, and I'm fairly sure one has a rifle.",
  "There are apples, bread and some cheese in the cupboard if you're hungry.",
  "He isn't a bad man, but he owes everybody money.",
  "Take the money and go home.",
  "Get in the van, and please don't touch the radio.",
  "Horses hate that road.",
  "Do you have a permit for that?",
  "It took me three weeks to build this wall and your lot knocked it down in an afternoon!",
  "Nothing's wrong with the engine. It just hasn't got any petrol in it.",
  "I'll be at the pier until about nine; after that, try my sister's.",
  "Doors open at eight and close at midnight.",
  "Lamp oil is two coins a jar this week.",
  "The library stands on the hill behind the church.",
  "Is that blood on your sleeve, or is it paint?",
];

describe("signs of machine writing", () => {
  it("explains every sign in the same table", () => expect(Object.keys(SIGN_MEANS).sort()).toEqual([...SIGNS].sort()));

  for (const sign of SIGNS) it(`finds ${sign}`, () => { for (const line of BAD[sign]) expect(signs(line), line).toContain(sign); });

  for (const line of GOOD) it(`leaves alone: ${line}`, () => expect(signsIn(line, { spoken: true })).toEqual([]));

  it("does not read a name of the game as a sign", () => {
    expect(signsIn("Ask at the Ancient Mariner, it's the pub by the pier.", { names: ["Ancient Mariner"] })).toEqual([]);
  });

  it.each(["The dark is hungry tonight.", "Something waits in the cold.", "The words reach it.", "The lamp roars awake.", "Another window in the village goes dark.", "Every letter delivered. Every lantern lit."])("%s sets a mood", (text) => {
    expect(signsIn(text, { spoken: false }).map((h) => h.sign)).toContain("mood");
  });

  it.each(["The mill gate is open.", "Get off the painted line", "Do not park on the ice. They tow.", "Looters will be shot by the baker.", "Slide down a wall, then jump to kick away from it.", "Stay off the road when something is coming.", "Every judge scores every item. Every score is kept with the mean and the spread."])("%s sets none", (text) => {
    expect(signsIn(text, { spoken: false }).map((h) => h.sign)).not.toContain("mood");
  });

  it.each(["Never mind me. Has anybody fed the dog?", "I'm afraid the bridge is out.", "I kept his letter for years. I could not face his family.", "The bulls only run straight. Stand somewhere else.", "I slept until noon. That has not happened since the fire.", "You are late again."])("leaves %s alone", (text) => expect(signs(text)).toEqual([]));

  it("allows a dropped article in text nobody speaks", () => {
    expect(signsIn("Gate is locked", { spoken: false })).toEqual([]);
  });
});

describe("rhythm over a whole game", () => {
  const plain = GOOD.slice(0, 20);
  const stings = Array.from({ length: 10 }, (_, i) => `My brother took the van to market number ${i}. He never pays.`);
  it("lets a few short closers through", () => expect(beyondRhythm([...plain, ...stings.slice(0, 3)])).toEqual([]));
  it("returns the lines past the share", () => {
    const over = beyondRhythm([...plain, ...stings]);
    expect(over.length).toBeGreaterThan(2);
    expect(over.every((i) => i >= plain.length)).toBe(true);
  });
  it("says nothing about a handful of lines", () => expect(beyondRhythm(stings.slice(0, 5))).toEqual([]));
  it("counts closers and all-short lines apart", () => expect(rhythmOf(["I took the van out to the coast on Sunday. It died."])).toEqual({ lines: 1, stings: [0], choppy: [] }));
});

describe("names, titles and labels", () => {
  it.each(["Rook", "Captain Voss", "Mabel Hatch", "Old Pip", "Elara", "Baron Vane"])("knows %s", (n) => expect(overusedName(n)).not.toBe(""));
  it.each(["Ngozi Eze", "Deputy Halvorsen", "Mrs Osei", "Tomasz", "Stone Bridge Charlie", "Yusuf"])("allows %s", (n) => expect(overusedName(n)).toBe(""));
  it.each(["The Last Ferry", "Roof of Your Own", "Who Holds the Ledger", "A Wrench for a Friend", "Old Debts", "Embers Below", "Nora Needs a Boat", "Her Tools Are Out in the Quarry", "The Harbour Wants You", "Make the Judge Choose", "Choose Who Can Keep the House"])("knows the shape of %s", (t) => expect(overusedTitle(t)).not.toBe(""));
  it.each(["The Goat on Platform Two", "Six Crates of Lemons", "Dora's Fuse Box", "Night Bus to Kessel", "Borrow the Fire Engine", "Get Nora Out", "Burn the Wagons", "The Man Who Has the Key"])("allows %s", (t) => expect(overusedTitle(t)).toBe(""));
  it("spots a description that only repeats the name", () => {
    expect(restatesName("Iron Pick", "An iron pick.")).toBe(true);
    expect(restatesName("Fishing Rod", "Used for fishing.")).toBe(true);
    expect(restatesName("Iron Pick", "Breaks ore that a wooden pick can't.")).toBe(false);
  });
});

describe("a whole game's lines", () => {
  const pair = (n: number) => `I had the boat out on day ${n} until dark. My brother says he never saw it come back in.`;
  const one = (n: number) => `The ferry was late again on day ${n} because of the fog.`;

  it("flags the surplus when nearly every line is two sentences, and leaves a mixed game alone", () => {
    const even = Array.from({ length: 20 }, (_, i) => pair(i));
    expect(tooEven(even)).toHaveLength(8);
    expect(tooEven(even.map((l, i) => (i % 2 ? one(i) : l)))).toEqual([]);
    expect(tooEven(even.slice(0, 6))).toEqual([]);
    expect(tooEven(even.map((_, i) => one(i)))).toHaveLength(5);
  });

  it("finds a phrase that has got into many mouths, but not a name", () => {
    const lines = Array.from({ length: 20 }, (_, i) => (i < 5 ? `I'd rather you left the ledger where it was on day ${i}.` : `Hank Moss Junior came by at ${i} and asked for the keys.`));
    expect(repeatedPhrases(lines.slice(0, 5), []).map((r) => r.phrase)).toContain("i'd rather you");
    expect(repeatedPhrases(lines, ["Hank Moss Junior"]).map((r) => r.phrase)).not.toContain("hank moss junior");
  });

  it("finds a fact told a second time, and lets two people talk about the same thing", () => {
    const lines = ["They charged me for a dry crate and brought one with a split lid.", "I paid for a dry crate, and the carrier brought one with a split lid.", "The carrier still owes my brother for the wagon he bent in March."];
    expect(retoldLines(lines, [])).toEqual([1]);
    const hint = ["Vane's men cut my gunner's pay at the yards in June.", "Vane cut my gunner's pay."];
    expect(retoldLines(hint, ["Vane"], "likely")).toEqual([1]);
    expect(retoldLines(["The Rail Ledger is under my till.", "I want the Rail Ledger before the hearing."], ["Rail Ledger"])).toEqual([]);
  });
});
