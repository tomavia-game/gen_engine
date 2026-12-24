import { TEXT_LIMITS, VOICE_SENTENCE_WORDS, type TextDensity, type TextKind, type TextStyle, type TextVoice } from "@gen/spec";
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
    hint: "People speak in ordinary words and say one thing at a time.",
    register: "People say what they know in ordinary words, the way you would tell a neighbour where the keys are.",
    rules: [
      "Whole short sentences, contractions allowed.",
      "One fact a line. The fact is something the speaker knows and the screen does not show.",
      "No jokes and no attitude. The line is over when the fact is out.",
    ],
    never: ["a turn of phrase", "a comment on the weather or the mood", "an order followed by its reason followed by a remark"],
    lines: {
      giver: "The pump's at the boat shed. I pay when it's on my dock.",
      shop: "Rope's cheap. The engine isn't.",
      passerby: "Ferry's late again.",
      foe: "The dock is mine. Go home.",
    },
  },
  clipped: {
    voice: "clipped",
    label: "Clipped",
    hint: "People use as few words as they can, as if they were talking on a radio.",
    register: "Radio traffic. The speaker is busy and the channel is bad, so only the words that carry weight get sent.",
    rules: [
      "Fragments. Drop the subject and the article when the line still reads.",
      "No sentence over six words. One or two sentences.",
      "Nouns and numbers first: what, where, how many.",
      "An adjective only when it separates two things (the red van, not the fast red van).",
    ],
    never: ["please, thanks or a greeting", "a full sentence with a subordinate clause", "a callsign or radio jargon such as over, copy or roger"],
    lines: {
      giver: "Pump. Boat shed. Bring it.",
      shop: "Rope, fuel. Cash only.",
      passerby: "Patrol. North pier.",
      foe: "Wrong dock. Turn around.",
    },
  },
  dry: {
    voice: "dry",
    label: "Dry",
    hint: "People stay calm and a little sarcastic about everything, including danger.",
    register: "Deadpan. The speaker reports trouble as a minor inconvenience and lets the gap between the words and the facts do the work.",
    rules: [
      "Understate. A disaster is a nuisance, a killer is a difficult man.",
      "One dry remark in a line at most, and it carries the fact with it.",
      "Flat full stops. The speaker never raises their voice.",
      "Never explain the joke or mark it with a second remark.",
    ],
    never: ["an exclamation mark", "a pun", "a wink at the player or at the game being a game"],
    lines: {
      giver: "The boat shed has a pump it doesn't deserve. Correct that.",
      shop: "Everything here floats. The prices are the dangerous part.",
      passerby: "The harbour patrol is in a mood again.",
      foe: "You've come a long way to be disappointed.",
    },
  },
  warm: {
    voice: "warm",
    label: "Warm",
    hint: "People are friendly and use first names.",
    register: "Neighbourly. The speaker knows the player's character by first name and talks about people before things.",
    rules: [
      "First names for other people; the player's own name once in a conversation at most.",
      "Contractions. Offers rather than orders: I'd, could you, there's.",
      "People before things: who needs it, who made it, who is waiting.",
      "A plain fact from daily life is welcome when it is short (soup, rent, a bad knee).",
    ],
    never: ["a pet name such as dear, friend, love or child", "gushing or thanks piled on thanks", "advice about feelings"],
    lines: {
      giver: "There's a pump in the boat shed nobody's using. Bring it round?",
      shop: "Take the rope. You can owe me.",
      passerby: "Marta's been asking after you.",
      foe: "I liked you, Tam. That's the shame of it.",
    },
  },
  gruff: {
    voice: "gruff",
    label: "Gruff",
    hint: "People are blunt and mostly talk about money and trouble.",
    register: "Trade talk from someone who has done this job for twenty years and is behind on it. Blunt, and always about price or consequence.",
    rules: [
      "Short declaratives of nine words or fewer.",
      "Name the price, the pay or what happens if it goes wrong.",
      "One concrete complaint at most (the axle, the rent, the last courier).",
      "Verbs do the work: haul, pay, fix, lose, owe.",
    ],
    never: ["a pleasantry or a thank you", "a threat with no price in it", "a speech: two sentences is long"],
    lines: {
      giver: "Pump's in the boat shed. Not ours yet. Fix that.",
      shop: "Coin first. Then you can look.",
      passerby: "Patrol costs this dock a net a week.",
      foe: "You cost me a crew. I collect.",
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
  return { voice, density: a.narrative === "light" ? "bare" : "lean" };
}

export const WORDS_OPTIONS: readonly { id: Exclude<TextDensity, "full">; label: string; hint: string }[] = [
  { id: "lean", label: "A few words", hint: "People speak in short lines, there is one line at the start, and important events get a message." },
  { id: "bare", label: "Almost none", hint: "Only names, prices and the next step. There is no introduction and passers-by stay quiet." },
];

const KIND_LABEL: Record<TextKind, string> = {
  goal: "goal", tagline: "tagline", synopsis: "synopsis", intro: "intro line", questTitle: "quest or mission title", questDesc: "quest description",
  stage: "stage line", dialogue: "dialogue line", choice: "dialogue choice", bark: "bark", smallTalk: "passer-by line", banner: "banner",
  toast: "toast", sign: "sign", item: "item text", boss: "boss line", ending: "win or lose text", note: "found note", call: "call",
  actTitle: "act title", actIntro: "act intro",
};

export function limitLines(density: Exclude<TextDensity, "full">): string[] {
  const l = TEXT_LIMITS[density];
  const out: string[] = [];
  for (const k of Object.keys(l.byKind) as TextKind[]) {
    const v = l.byKind[k];
    if (!v.words) out.push(`${KIND_LABEL[k]}: leave it empty`);
    else out.push(`${KIND_LABEL[k]}: at most ${v.words} words${v.sentences > 1 ? ` in at most ${v.sentences} sentences` : v.words > 6 ? ", one sentence" : ""}`);
  }
  out.push(l.introLines ? `intro: ${l.introLines} line, no more` : "intro: no lines");
  out.push(`a conversation: at most ${l.turns} ${l.turns === 1 ? "line" : "lines"} from the character before the player can leave`);
  out.push(`names in one spoken line: at most ${l.anchors}`);
  return out;
}

export function voiceBlock(style: TextStyle): string {
  if (style.density === "full") return "";
  const c = VOICE_CARDS[style.voice];
  return [
    `# This game's voice: ${c.label}`,
    c.register,
    `Every line a character speaks (dialogue, barks, calls, boss lines, passers-by) is in this voice. Lines the game itself shows (goal, stage lines, toasts, banners, item text, endings) stay plain.`,
    `Rules of the voice:\n${c.rules.map((r) => `- ${r}`).join("\n")}`,
    `Never in this voice: ${c.never.join("; ")}.`,
    `No spoken sentence is longer than ${VOICE_SENTENCE_WORDS[style.voice]} words.`,
    `The register, shown on another game's people (never copy these lines or their nouns):\n- Someone with a job: "${c.lines.giver}"\n- A seller: "${c.lines.shop}"\n- A passer-by: "${c.lines.passerby}"\n- An enemy: "${c.lines.foe}"`,
    `# Length limits for this game (${style.density})\nThe tracker and the marker already tell the player what to do and where. These are ceilings, not targets, and shorter is better:\n${limitLines(style.density).map((x) => `- ${x}`).join("\n")}`,
  ].join("\n\n");
}
