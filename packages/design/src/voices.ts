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
    hint: "People explain things in ordinary words, the way a neighbour would.",
    register: "People tell you what they know the way a neighbour would tell you where the spare key is. They are helpful enough, and busy with something of their own.",
    rules: [
      "They notice practical things: what is broken, who has the key, when the shop shuts.",
      "They explain a thing once, in order, and join it up with because, so and but.",
      "They say what they are unsure of when they are unsure.",
    ],
    never: ["a turn of phrase", "a remark on the mood", "a list of orders"],
    lines: {
      giver: "The pump is still in the boat shed, as far as I know. I'll pay you when it's here, because I've paid for it once already.",
      shop: "Have a look round. I'm only shut between one and two.",
      passerby: "The ferry was late yesterday as well.",
      foe: "This is a private dock, and I've asked you people to leave twice.",
    },
  },
  clipped: {
    voice: "clipped",
    label: "Brisk",
    hint: "Busy people who get to the point and get back to work.",
    register: "Everybody is in the middle of something and has about ten seconds for you. They say the important thing first and leave out the chat, but they still talk in whole sentences.",
    rules: [
      "They notice times, numbers and what is about to go wrong.",
      "The first sentence has the fact in it. A second one is only there if you need it to do the job.",
      "Whole sentences with the little words left in. Brisk people still say \"the\".",
    ],
    never: ["radio talk", "a sentence with no verb", "two tiny sentences in a row", "a tough remark"],
    lines: {
      giver: "I need the pump from the boat shed before the tide turns at four.",
      shop: "I've got rope and fuel today, and the engine is sold.",
      passerby: "Mind the cable, they're testing it in a minute.",
      foe: "I've got two hundred people to get off this dock and you're in the way.",
    },
  },
  dry: {
    voice: "dry",
    label: "Dry",
    hint: "People who play trouble down, as if it were a problem with the drains.",
    register: "People here play things down. They describe a disaster the way you would describe a problem with the drains, with the details in the right order. The humour comes from what happened and never from a clever remark about it.",
    rules: [
      "They describe the big event itself in small exact terms: what was damaged, what it cost, who has to write it up.",
      "They tell it straight and do not point out that it is funny.",
      "Most of their lines are not funny at all.",
    ],
    never: ["a wisecrack or a one-liner", "sarcasm at the player", "things or animals that have opinions"],
    lines: {
      giver: "The boat shed burned down on Thursday, and the pump was the only thing we'd insured. I'd like to know if it's still in there.",
      shop: "The rope is good. I'd be careful with the lamp, because the last one went up while I was showing it to somebody.",
      passerby: "They've moved the harbour patrol to nights, so now it's my wife who has to listen to them.",
      foe: "I've filled in a form about you already, so I'd rather you came quietly.",
    },
  },
  warm: {
    voice: "warm",
    label: "Warm",
    hint: "Neighbours who ask after each other and know each other's business.",
    register: "People here know each other. They think about who needs a thing before they think about the thing. Strangers and opponents do not share the warmth: they talk like people who want to be left alone.",
    rules: [
      "They notice other people: who has been ill, who hasn't eaten, who is waiting at home.",
      "They ask instead of ordering when they want something, which is seldom. Most of what they say is news about somebody. They say thank you once.",
      "They use first names for people the player could meet.",
    ],
    never: ["a pet name such as dear, love or child", "advice about feelings", "thanks piled on thanks"],
    lines: {
      giver: "Could you fetch the pump out of the boat shed? Marta has been carrying water up from the river since Monday, and she won't ask anybody herself.",
      shop: "Take the rope now and pay me on Friday, if that's easier.",
      passerby: "Marta has had to shut the school, so mine are at my sister's until the water's back.",
      foe: "You've been in my shed twice this week, and I know what you took.",
    },
  },
  gruff: {
    voice: "gruff",
    label: "Gruff",
    hint: "Working people who talk about cost, blame and how it ought to be done.",
    register: "Working people who have done this for twenty years and are behind today. They grumble, in full, and they always know what a thing cost and whose fault it was.",
    rules: [
      "They notice bad work, money and who was supposed to have done it already.",
      "When they complain, it is about the matter in hand and what it has cost them, and never about something off to one side.",
      "They are fair: they say what they will pay, and they pay it.",
    ],
    never: ["a threat for its own sake", "a tough one-liner", "a sentence with words missing"],
    lines: {
      giver: "Somebody left the pump in the boat shed with the water still in it, so now it's probably cracked. I'll give you thirty for it either way.",
      shop: "If you want rope, it's by the metre, and don't cut it yourself, because people always cut it crooked.",
      passerby: "They've put the mooring up to forty a week, and three boats have left already.",
      foe: "You cost me a whole crew last month, and I had to go and tell their families.",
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
  { id: "lean", label: "A few words", hint: "People say what they want and why, in a sentence or two. One line opens the game." },
  { id: "bare", label: "Almost none", hint: "People speak only when there is something to say. No intro, and signs are rare." },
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
    "It is how people in this world tend to talk, and it colours every line somebody speaks. Each person still has their own part in the story and their own way of putting things, and most of what they say is ordinary: not everybody grumbles, and nobody does it every time. Lines the game itself shows (goal, stage lines, toasts, banners, item text, endings) are plain.",
    `In this voice:\n${c.rules.map((r) => `- ${r}`).join("\n")}`,
    `Never: ${c.never.join("; ")}.`,
    ...(whole ? [] : [`This game keeps the short lines it was written with: no spoken sentence is longer than ${VOICE_SENTENCE_WORDS[style.voice]} words.`]),
    ...(whole ? [`The voice, shown on another game's people (never copy these lines, their facts or their nouns):\n- Someone with a job: "${c.lines.giver}"\n- A seller: "${c.lines.shop}"\n- A passer-by: "${c.lines.passerby}"\n- An enemy: "${c.lines.foe}"`] : []),
    `# Room for text in this game\nThese are ceilings, so that a line fits the screen. Being well under is fine. Never drop small words or chop a sentence in two to get under one: say a smaller thing instead, or leave the line out.\n${limitLines(style).map((x) => `- ${x}`).join("\n")}`,
  ].join("\n\n");
}
