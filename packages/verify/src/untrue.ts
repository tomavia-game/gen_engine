import { EXPLORE, plural, splitSentences, type GameSpec, type Quest } from "@gen/spec";
import { wrongAdvice } from "./advice";
import { askedCounts } from "./promises";
import { shieldHolder, valueOf, NUMBER } from "./slips";
import { forEachActionList } from "./view";
import type { KindedText } from "./text-style";

type Spec = GameSpec;
type Npc = Spec["npcs"][number];

export interface Untrue { path: string; is: string; hint: string }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const plain = (s: string) => s.replace(/[’‘]/g, "'");
const bare = (s: string) => plain(s).replace(/^the\s+/i, "");
const head = (name: string) => name.trim().split(/\s+/).pop()!.toLowerCase();
const anyOf = (words: readonly string[]) => words.map(esc).join("|");

function placesOf(spec: Spec, npc: Npc): string[] {
  const marks = spec.regions.flatMap((r) => r.landmarks);
  const at = marks.find((l) => l.id === npc.at);
  if (!at) return [];
  const last = head(at.name);
  return [bare(at.name), ...(marks.filter((l) => head(l.name) === last).length === 1 && last.length > 3 ? [last] : [])];
}

const SENDS = "(?:meet me|find me|see me|wait for me|come(?: and see me| over)?|get(?: over)?|go|ride|drive|head|hurry|run)";

function alreadyThere(spec: Spec, l: KindedText, npc: Npc): Untrue | null {
  const names = placesOf(spec, npc);
  if (!names.length || l.kind === "call") return null;
  const place = `(?:the |my )?(?:${anyOf(names)})\\b`;
  const text = plain(l.text);
  const spot = names[0]!;
  if (new RegExp(`\\b${SENDS} (?:up |down |out )?(?:at|to|by|in) ${place}`, "i").test(text)) return { path: l.path, is: `sends the player to ${spot}, where ${npc.name} is standing while saying it.`, hint: "They are already there together. Say what the player has to do next, or what this person wants." };
  if (new RegExp(`\\b(?:me|us) (?:\\w+ )?(?:out of|from|away from) ${place}`, "i").test(text)) return { path: l.path, is: `says they were taken from ${spot}, and they are standing in it.`, hint: "Say something that is true of a person who is standing there now." };
  return null;
}

const TITLES = /^(?:sheriff|captain|baron|baroness|doctor|judge|mayor|king|queen|general|professor|marshal|constable|sergeant|colonel|major|lord|lady|duke|duchess|prince|princess|bishop)$/i;

function speaksAsAnother(spec: Spec, l: KindedText): Untrue | null {
  const title = l.speaker?.split(/\s+/)[0] ?? "";
  if (!TITLES.test(title) || l.kind === "note") return null;
  const others = [...spec.npcs, ...spec.bosses].some((n) => n.name !== l.speaker && n.name.split(/\s+/)[0] === title);
  const names = [...spec.enemies, ...spec.regions, ...spec.regions.flatMap((r) => r.landmarks), ...(spec.factions ?? []), ...spec.items].map((x) => x.name).filter((n) => n.includes(title));
  const text = names.reduce((t, n) => t.split(n).join(""), l.text);
  if (others || !new RegExp(`\\b[Tt]he ${esc(title)}\\b(?!['’]s \\w+ (?:men|deput))`).test(text)) return null;
  return { path: l.path, is: `has ${l.speaker} speak of "the ${title}" as if that were somebody else.`, hint: "The speaker is that person. Say \"me\" or \"I\"." };
}

const DEEDS: Record<string, string> = {
  destroy: "burn(?:ed|t)|destroyed|smashed|wrecked|blew up|broke",
  defeat: "killed|beat|shot|finished|put down",
  steal: "stole|took",
};

function heardEarly(spec: Spec): Set<string> {
  const out = new Set<string>();
  spec.dialogues.forEach((d, di) => {
    for (const s of d.starts) {
      if (s.if.some((c) => !(c.test === "flag" && c.op === "not") && !(c.test === "quest" && c.op === "not"))) continue;
      const seen = new Set<string>();
      for (let n = d.nodes.find((x) => x.id === s.node); n && !seen.has(n.id); n = n.choices.length ? undefined : d.nodes.find((x) => x.id === n!.next)) {
        seen.add(n.id);
        out.add(`dialogues[${di}].nodes[${d.nodes.indexOf(n)}].text`);
      }
    }
  });
  spec.npcs.forEach((n, i) => (n.barks ?? []).forEach((b, j) => { if (!b.if.length) out.add(`npcs[${i}].barks[${j}].text`); }));
  return out;
}

const COUNTED = (n: number) => ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] ?? String(n);

function tellsResult(spec: Spec, l: KindedText): Untrue | null {
  const text = plain(l.text);
  for (const q of spec.quests) for (const s of q.stages) {
    const verbs = DEEDS[s.objective.type];
    if (!verbs || s.objective.to === spec.npcs.find((n) => n.name === l.speaker)?.id) continue;
    const thing = [...(spec.vehicles ?? []), ...spec.enemies, ...spec.bosses, ...spec.objects].find((x) => x.id === s.objective.ref || x.id.startsWith(`${s.objective.ref}_`))?.name;
    if (!thing) continue;
    const word = `(?:\\w+ )?${esc(head(thing).replace(/s$/, ""))}(?:e?s)?`;
    const n = Math.max(1, s.objective.n);
    const done = new RegExp(`\\byou(?:'ve| have)? (?:already |just )?(?:${verbs}) (?:(?:the|my|our|his|her|their|those|that|all|${COUNTED(n)}|${n}) ){0,2}${word}\\b`, "i").test(text);
    const gone = s.objective.type === "destroy" && new RegExp(`\\b${word} (?:is|are|were|was|have been|has been) (?:all )?(?:gone|burned|burnt|ash|ashes|destroyed|wrecked|smashed)\\b`, "i").test(text);
    const tally = n > 1 && splitSentences(text).some((x) => new RegExp(`^(?:${COUNTED(n)}|${n}|all ${COUNTED(n)}) (?:of (?:my|our|his) )?${word}[.!]$`, "i").test(x));
    if (done || gone || tally) return { path: l.path, is: `speaks as if "${q.title}" were done, and it can be heard before that job.`, hint: "Say what this person thinks or wants while nothing has happened yet." };
  }
  return null;
}

const HANDS_OVER: ReadonlySet<string> = new Set(["collect", "deliver", "steal", "gather", "craft", "escort", "chase", "discover", "buy", "tail"]);
const FETCH = /\b(?:collect|fetch|get|bring) (?:it|them)\b(?! (?:off|away|out|over with|done))/i;

const givenBy = (spec: Spec, npc: Npc): Quest[] => spec.quests.filter((q) => q.mission?.giver === npc.id);

function asksForNothing(spec: Spec, l: KindedText, npc: Npc): Untrue | null {
  const jobs = givenBy(spec, npc);
  const fetched = spec.quests.flatMap((q) => q.stages.filter((s) => HANDS_OVER.has(s.objective.type)).map((s) => spec.items.find((i) => i.id === s.objective.ref)?.name ?? "")).filter(Boolean);
  if (fetched.some((n) => new RegExp(`\\b${esc(head(n))}\\b`, "i").test(l.text))) return null;
  if (!jobs.length || !FETCH.test(plain(l.text)) || jobs.some((q) => q.stages.some((s) => HANDS_OVER.has(s.objective.type)))) return null;
  return { path: l.path, is: `asks the player to fetch something, and none of ${npc.name}'s jobs has anything to fetch.`, hint: "Ask for what the job really is; its steps are in the facts." };
}

const PURSE = /\b(?:money|coins?|silver|gold|cash|pay|wages|change)\b/i;
const TAKES = /\b(?:take|have) (?:a|an|this|my) (?:(\w+) )?([a-z]{3,})\b/gi;
const IDIOMS = /^(?:few|bit|and|look|seat|breath|rest|care|moment|minute|while|turn|walk|chance|guess|bite|break|word|drink|good|nap|hint|heart|job|number)$/i;

function handsOverOther(spec: Spec, l: KindedText): Untrue | null {
  const m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\]\.text$/.exec(l.path);
  const node = m ? spec.dialogues[Number(m[1])]?.nodes[Number(m[2])] : undefined;
  const given = (node?.do ?? []).filter((a) => a.do === "give_item").map((a) => spec.items.find((i) => i.id === a.ref)).filter((i) => !!i);
  if (!given.length) return null;
  for (const t of plain(l.text).matchAll(TAKES)) {
    const said = t[2]!;
    if (IDIOMS.test(said) || IDIOMS.test(t[1] ?? "") || given.some((i) => `${i.name} ${i.kind} ${i.look.tags}`.toLowerCase().includes(said.toLowerCase()) || (i.kind === "currency" && PURSE.test(said)))) continue;
    if (given.every((i) => i.kind === "currency")) return { path: l.path, is: `hands over a ${said}, and what the player gets is ${given.map((i) => `${i.name}, which is money`).join(" and ")}.`, hint: "Name what is really handed over, or do not mention it." };
  }
  return null;
}

export const hiddenCount = (spec: Spec): number => (spec.open?.explore?.collectible ? EXPLORE.collectibles[spec.open.explore.secrets] ?? 0 : 0);

function wrongAboutItems(spec: Spec): Untrue[] {
  const out: Untrue[] = [];
  spec.items.forEach((it, i) => {
    if (!it.desc || it.kind === "note") return;
    const path = `items[${i}].desc`;
    const text = plain(it.desc);
    const asked = Math.max(0, ...askedCounts(spec, it.id));
    const hidden = it.id === spec.open?.explore?.collectible ? hiddenCount(spec) : 0;
    const said = hidden ? new RegExp(`\\b(${NUMBER})(?: of them| ${esc(it.name)})?(?: (?:are|lie|were))? (?:hidden|scattered|buried|lost)\\b`, "i").exec(text)?.[1] : undefined;
    if (said && valueOf(said) !== hidden) out.push({ path, is: `says ${said.toLowerCase()} are hidden, and the world hides ${hidden}.`, hint: "Leave the number out." });
    else if (hidden && asked && asked < hidden && /\b(?:them all|all of them|every (?:last )?one|all the)\b/i.test(text)) out.push({ path, is: `asks for all of them, and the job asks for ${asked} of the ${hidden}.`, hint: `Say ${asked}, or leave it out.` });
    const to = /\bbring (?:it|them|these|those|this)(?: all| back| both)* to ([^.!?]+)/i.exec(text)?.[1];
    if (to && !JSON.stringify([spec.dialogues, spec.rules, spec.objects.map((o) => o.gate)]).includes(`"${it.id}"`) && !spec.quests.some((q) => q.stages.some((s) => s.objective.type === "deliver" && s.objective.ref === it.id))) out.push({ path, is: `tells the player to bring it to ${to.trim()}, and nothing in the game takes it there.`, hint: "Say what it is or what it does, or leave the description empty." });
    const gun = it.kind === "weapon" ? spec.weapons.find((w) => w.id === it.ref) : undefined;
    if (gun && gun.element !== "arcane") for (const e of spec.enemies.filter((x) => x.archetype === "shielded")) {
      const named = new RegExp(`\\b(?:${esc(e.name)}|${esc(plural(e.name))})\\b`, "i").test(text);
      const right = /\bblocks?\b|\bstops?\b|\bbehind\b|\bback of\b|\bafter (?:it|they) swings?\b/i.test(text);
      if (named && !right) out.push({ path, is: `says it is good against ${e.name}, and their front stops every shot.`, hint: "Say how it fires, or leave the description empty." });
    }
  });
  return out;
}

const SMALL_WORDS = new Set("the and her his its their with for from that this then into onto over again is are was were has have had not you your they them she him who out off all one own".split(" "));
const contentWords = (text: string) => new Set(plain(text).toLowerCase().match(/[a-z']{3,}/g)?.map((w) => w.replace(/'s$/, "")).filter((w) => !SMALL_WORDS.has(w)) ?? []);
const SHARED_ENDING = 0.6;

function losesLikeWinning(spec: Spec): Untrue[] {
  const won: string[] = [spec.win.text];
  const lost: { path: string; text: string }[] = [{ path: "lose.text", text: spec.lose.text }];
  forEachActionList(spec, (list, path) => (list as { do: string; text?: string }[]).forEach((a, i) => {
    if (a.do === "win") won.push(a.text ?? "");
    if (a.do === "lose") lost.push({ path: `${path}[${i}].text`, text: a.text ?? "" });
  }));
  return lost.flatMap(({ path, text }) => {
    const mine = contentWords(text);
    const like = won.filter((w) => w.trim()).some((w) => { const other = contentWords(w); const both = [...mine].filter((x) => other.has(x)).length; return both >= 3 && both / Math.min(mine.size, other.size) >= SHARED_ENDING; });
    return like ? [{ path, is: "tells the losing player what the winning player is told.", hint: "The player has lost. Say what went wrong, in one plain sentence." }] : [];
  });
}

const NOT_THE_END = /\bnever (?:got|get|gets|woke|wake|came|come|stood|rose|left)\b|\bfor good\b|\b(?:you|he|she|they) (?:died|are dead|is dead)\b|\bis over\b/i;

function losesForGood(spec: Spec): Untrue[] {
  const text = plain(spec.lose.text);
  const path = "lose.text";
  if (spec.lose.death === "respawn" && NOT_THE_END.test(text)) return [{ path, is: "says it is all over, and the player gets up and tries again.", hint: "Say where they went down and who still stands." }];
  if (!spec.bosses.length) return [];
  const helpers = [...spec.enemies.map((e) => head(e.name).replace(/s$/, "")), "guard", "men"].map(esc).join("|");
  return new RegExp(`\\b(?:${helpers})s? (?:\\w+ )?(?:put|knocked|shot|beat|brought|cut|threw|dragged|got|caught|took) you\\b`, "i").test(text)
    ? [{ path, is: "says who beat the player, and it also shows when somebody else did.", hint: "Leave out who did it. Say where the player went down and who still stands." }] : [];
}

export function untrueLines(spec: Spec, lines: readonly KindedText[]): Untrue[] {
  const early = heardEarly(spec);
  const said = lines.filter((l) => l.spoken && l.speaker && l.kind !== "choice").flatMap((l) => {
    const npc = spec.npcs.find((n) => n.name === l.speaker);
    return [npc && alreadyThere(spec, l, npc), speaksAsAnother(spec, l), early.has(l.path) ? tellsResult(spec, l) : null, npc && early.has(l.path) ? asksForNothing(spec, l, npc) : null, handsOverOther(spec, l)].filter((x): x is Untrue => !!x).slice(0, 1);
  });
  return [...said, ...wrongAboutItems(spec), ...losesLikeWinning(spec), ...losesForGood(spec), ...wrongShield(spec), ...wrongAdvice(spec, lines)];
}

function wrongShield(spec: Spec): Untrue[] {
  return spec.rules.flatMap((r, ri) => (r.on !== "boss_phase" ? [] : r.do.flatMap((a, ai) => {
    if (a.do !== "banner" || !/\bshields?\b|\bpylons?\b/i.test(a.text)) return [];
    const holder = shieldHolder(spec, r.ref, r.n);
    const broken = holder !== "glowing pylon" && /\b(?:break|crack|smash|shatter)\b/i.test(a.text);
    if (holder && !broken && new RegExp(esc(head(holder).replace(/s$/, "")), "i").test(a.text)) return [];
    return [{ path: `rules[${ri}].do[${ai}].text`, is: holder ? `does not say what ends the shield: ${holder}, defeated.` : "speaks of a shield, and this phase has none.", hint: holder ? `Tell the player to deal with the ${holder} first.` : "Say what the player does about this phase's attacks." }];
  })));
}
