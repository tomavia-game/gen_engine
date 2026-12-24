import { VOICE_SENTENCE_WORDS, limitsOf, wholeSentences, TEXT_RULES, type TextDensity, type TextKind, type TextStyle, type TextVoice } from "@gen/spec";
import type { GenreId } from "./genre_ids";

export interface VoiceCard {
  voice: TextVoice;
  label: string;
  hint: string;
  register: string;
  rules: readonly string[];
  never: readonly string[];
  lines: { giver: string; shop: string; passerby: string; foe: string };
}

export const VOICE_CARDS: Record<TextVoice, VoiceCard> = {
  plain: {
    voice: "plain",
    label: "Plain",
    hint: "People say what they mean.",
    register: "People here say what they mean, to your face. When something is wrong they tell you, and when they want something they ask.",
    rules: [
      "They talk about people first: who is hurt, who did it, who might help.",
      "They say the hard part first.",
      "A question is as common as a statement.",
    ],
    never: ["a turn of phrase", "a remark on the mood", "a list of orders"],
    lines: {
      giver: "Two of my divers are still down there. Will you go?",
      shop: "You can have the rope for nothing if you bring her back.",
      passerby: "Is it true he's coming here?",
      foe: "You should have stayed on the boat.",
    },
  },
  clipped: {
    voice: "clipped",
    label: "Brisk",
    hint: "People in danger who have no time for you.",
    register: "Everybody is in the middle of the worst day of their life. They say the one thing that matters, and they still talk in whole sentences.",
    rules: [
      "They talk about what is coming and how long you have.",
      "One sentence is normal, and a second one is an exception.",
      "Whole sentences with the little words left in.",
    ],
    never: ["radio talk", "a sentence with no verb", "two tiny sentences in a row", "a tough remark"],
    lines: {
      giver: "They're through the first door and my crew is behind the second.",
      shop: "Take the shotgun, I can't lift it any more.",
      passerby: "Have you seen a little girl in a yellow coat?",
      foe: "I gave you a chance to leave.",
    },
  },
  dry: {
    voice: "dry",
    label: "Dry",
    hint: "People who stay calm about terrible things.",
    register: "People here stay calm when they should not. They tell you something terrible as if it were ordinary, and that is where any humour comes from.",
    rules: [
      "The event is terrible and the telling is level.",
      "They never point out that it is funny, and they never play it down with a clever phrase.",
      "Most of their lines are simply serious.",
    ],
    never: ["a wisecrack or a one-liner", "understatement by negation", "sarcasm at the player", "things or animals that have opinions"],
    lines: {
      giver: "My husband went in to talk to it. That was Tuesday.",
      shop: "The last man who bought that sword brought it back himself, which I respected.",
      passerby: "It took the priest first.",
      foe: "I have buried nine of you this year.",
    },
  },
  warm: {
    voice: "warm",
    label: "Warm",
    hint: "People who look after each other.",
    register: "People here look after each other and notice when somebody is missing. They let the player in quickly. Opponents do not share the warmth.",
    rules: [
      "They talk about each other: who is ill, who is missing, who is in love.",
      "They ask instead of ordering, and they say thank you once.",
      "They are brave for other people before themselves.",
    ],
    never: ["a pet name such as dear, love or child", "advice about feelings", "thanks piled on thanks"],
    lines: {
      giver: "Nadia hasn't slept since the boat went out. Could you look for him?",
      shop: "You're soaked! Sit down before you buy anything.",
      passerby: "I think she likes you, you know.",
      foe: "I was happy here before all of you came.",
    },
  },
  gruff: {
    voice: "gruff",
    label: "Gruff",
    hint: "Hard people who care more than they admit.",
    register: "Hard people in a hard place. They blame, bargain and refuse, and they care more than they admit. Under every line is somebody they are trying to keep alive.",
    rules: [
      "They talk about loyalty: who ran, who stayed, who sold them out.",
      "They say what they want from you before they say anything kind.",
      "They respect the player only after something has been done.",
    ],
    never: ["a threat for its own sake", "a tough one-liner", "a sentence with words missing"],
    lines: {
      giver: "You ran last time. Why would I get in a car with you?",
      shop: "I'll sell you a gun, but I won't tell you it's a good idea.",
      passerby: "He shot old Nabil in front of the whole market.",
      foe: "I raised you, and you came here to rob me.",
    },
  },
};

const STRONG_MOOD: Record<string, TextVoice> = { cozy: "warm", playful: "dry", spooky: "dry", bittersweet: "warm" };
const BY_GENRE: Partial<Record<GenreId, TextVoice>> = {
  city_sandbox: "gruff", dungeon_crawler: "gruff",
  run_and_gun: "clipped", twin_stick_shooter: "clipped", survivor_arena: "clipped", boss_rush: "clipped", roguelite_chambers: "clipped", precision_platformer: "clipped",
  cozy_exploration: "warm", stealth_puzzle: "dry",
};
const BY_MOOD: Record<string, TextVoice> = { intense: "clipped", retro_scifi: "clipped", mysterious: "dry" };

export function pickTextStyle(a: { genre: string; mood: string; narrative: string }): TextStyle {
  const voice = STRONG_MOOD[a.mood] ?? BY_GENRE[a.genre as GenreId] ?? BY_MOOD[a.mood] ?? "plain";
  return { voice, density: a.narrative === "light" ? "bare" : "lean", rules: TEXT_RULES };
}

export const WORDS_OPTIONS: readonly { id: Exclude<TextDensity, "full">; label: string; hint: string }[] = [
  { id: "lean", label: "A few words", hint: "People say what they want in a sentence or two. One line opens the game." },
  { id: "bare", label: "Almost none", hint: "People speak only when it matters. The game has no opening line and very few signs." },
];

const KIND_LABEL: Record<TextKind, string> = {
  goal: "goal", tagline: "tagline", synopsis: "synopsis", intro: "intro line", questTitle: "quest or mission title", questDesc: "quest description",
  stage: "stage line", dialogue: "dialogue line", choice: "dialogue choice", bark: "bark", smallTalk: "passer-by line", banner: "banner",
  toast: "toast", sign: "sign", item: "item text", boss: "boss line", ending: "win or lose text", note: "found note", call: "call",
  actTitle: "act title", actIntro: "act intro",
};

export function limitLines(style: TextStyle): string[] {
  const l = limitsOf(style);
  if (!l) return [];
  const out: string[] = [];
  for (const k of Object.keys(l.byKind) as TextKind[]) {
    const v = l.byKind[k];
    if (!v.words) out.push(`${KIND_LABEL[k]}: leave it empty`);
    else out.push(`${KIND_LABEL[k]}: at most ${v.words} words${v.sentences > 1 ? ` in at most ${v.sentences} sentences` : v.words > 10 ? ", one sentence" : ""}`);
  }
  out.push(l.introLines ? `intro: ${l.introLines} line, no more` : "intro: no lines");
  out.push(`a conversation: at most ${l.turns} ${l.turns === 1 ? "line" : "lines"} from the character before the player can answer or leave`);
  out.push(`names of the game in one spoken line: at most ${l.anchors}`);
  return out;
}

export function voiceBlock(style: TextStyle): string {
  if (style.density === "full") return "";
  const c = VOICE_CARDS[style.voice];
  const whole = wholeSentences(style);
  return [
    `# This game's voice: ${c.label}`,
    c.register,
    whole ? "It is the mood of the place and not a way of speaking: each person's own card decides how they talk, and two people never sound alike. Lines the game itself shows (goal, stage lines, toasts, banners, item text, endings) are plain."
      : "It is how people in this world tend to talk, and it colours every line somebody speaks. Lines the game itself shows (goal, stage lines, toasts, banners, item text, endings) are plain.",
    `In this voice:\n${c.rules.map((r) => `- ${r}`).join("\n")}`,
    `Never: ${c.never.join("; ")}.`,
    ...(whole ? [] : [`This game keeps the short lines it was written with: no spoken sentence is longer than ${VOICE_SENTENCE_WORDS[style.voice]} words.`]),
    ...(whole ? [`The voice, shown on another game's people (never copy these lines, their facts or their nouns):\n- Someone with a job: "${c.lines.giver}"\n- A seller: "${c.lines.shop}"\n- A passer-by: "${c.lines.passerby}"\n- An enemy: "${c.lines.foe}"`] : []),
    `# Room for text in this game\nThese are ceilings, so that a line fits the screen. Most lines are well under. Never drop small words or chop a sentence in two to get under one: say a smaller thing instead, or leave the line out.\n${limitLines(style).map((x) => `- ${x}`).join("\n")}`,
  ].join("\n\n");
}
