import { plural, type BossPattern, type EnemyArchetype, type GameSpec } from "@gen/spec";
import type { Untrue } from "./untrue";
import { several } from "./slips";
import type { KindedText } from "./text-style";

type Spec = GameSpec;
type Foe = Spec["enemies"][number];

interface Answer { habit: string; answer: string; means: RegExp }

export const ENEMY_ANSWERS: Record<EnemyArchetype, Answer> = {
  walker: { habit: "walk back and forth", answer: "Hit them when they turn around.", means: /\bturn|behind|back and forth|jump/i },
  chaser: { habit: "run straight at you", answer: "Step back and hit them as they come.", means: /\bback\b|as (?:it|they|he|she) comes?|moving|corner|one at a time/i },
  charger: { habit: "run in a straight line", answer: "Step aside and let them pass.", means: /\baside|side ?step|to (?:the|one) side|somewhere else|out of (?:the|its|their|his|her) way|dodge|roll|jump/i },
  hopper: { habit: "jump at you", answer: "Move before they land.", means: /\bland|move|back/i },
  flyer: { habit: "hang in the air and then dive", answer: "Hit them when they come down.", means: /\bdive|swoop|down|dodge|duck|low/i },
  shooter: { habit: "stay back and shoot", answer: "Keep moving sideways and get close.", means: /\bclose|mov|side|cover|behind|between|dodge/i },
  turret: { habit: "never move, and they stop between shots", answer: "Go in between two shots.", means: /\bbetween|behind|cover|gap|pause|stops?/i },
  lobber: { habit: "throw bombs at where you stand", answer: "Walk off the mark on the ground.", means: /\bmark|mov|close|off\b|still/i },
  exploder: { habit: "run at you and blow up", answer: "Shoot them early or back away when they flash.", means: /\bback|away|flash|far|early|distance|before/i },
  shielded: { habit: "block every hit from the front", answer: "Get behind them, or strike just after they swing.", means: /\bbehind|round|around|back\b|after (?:it|they|he|she) (?:swings?|attacks?|strikes?)|swing/i },
  ambusher: { habit: "hide until you are close", answer: "Step back when they jump out.", means: /\bback|hid|jump|slow/i },
  spawner: { habit: "keep sending out more", answer: "Break them first.", means: /\bfirst|nest|smash|break|destroy/i },
  splitter: { habit: "split in two when they die", answer: "Leave yourself room for the small ones.", means: /\bsplit|small|two|room/i },
  brute: { habit: "are slow and slam the ground", answer: "Step back, then hit them.", means: /\bback|slow|away|after|wait/i },
  sniper: { habit: "aim a red line before they shoot", answer: "Get off the line.", means: /\bline|aim|cover|behind|close|mov/i },
  teleporter: { habit: "appear right beside you", answer: "Keep moving.", means: /\bmov|beside|behind you|turn/i },
  swarm: { habit: "come in packs", answer: "Keep moving and swing wide.", means: /\bmov|wide|pack|corner|surround/i },
  healer: { habit: "heal the others", answer: "Take them out first.", means: /\bfirst|heal/i },
  orbiter: { habit: "circle you and shoot inward", answer: "Keep moving.", means: /\bmov|circl|close/i },
  guard: { habit: "stay near their post", answer: "Step back and they let you go.", means: /\bback|post|away|far|leave/i },
};

const PATTERN: Partial<Record<BossPattern, { named: RegExp; means: RegExp }>> = {
  charge: { named: /\bcharg|\brush/i, means: ENEMY_ANSWERS.charger.means },
  slam: { named: /\bslam|shock ?wave/i, means: /\bjump|back|away|clear|dodge|dash|over/i },
  fan: { named: /\bfan\b|\bspread/i, means: /\bbetween|mov|side|dodge/i },
  ring: { named: /\brings?\b|\bcircles? of/i, means: /\bgap|between|opening|hole/i },
  spiral: { named: /\bspiral|\bspin/i, means: /\bgap|between|mov/i },
  aimed_burst: { named: /\bvolley|\bburst/i, means: /\bmov|side|dodge/i },
  rain: { named: /\brain|\bfall(?:s|ing)?\b/i, means: /\bmark|mov|off\b/i },
  laser_sweep: { named: /\bbeam|\blaser/i, means: /\bline|jump|duck|off\b|over/i },
  leap: { named: /\bleap/i, means: /\bshadow|mov|away/i },
  shield_phase: { named: /\bshield/i, means: /\bpylon|first|guard|helper/i },
};

const FIGHT = /\b(?:step|dodge|duck|roll|side ?step|strike|aim for|wait (?:until|till|for (?:it|them|him|her) to)|hit (?:it|them|him|her)|shoot (?:it|them|him|her)|stand (?:behind|beside|still|somewhere|aside|near|next|back|close|by)|get (?:behind|around|close|under|above)|jump (?:over|on|when)|let (?:it|them|him|her) (?:hit|run|pass|charge|swing|crash)|keep moving)\b/i;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = (text: string, name: string) => [name, several(name), plural(name)].some((n) => new RegExp(`\\b${escape(n.replace(/^the /i, ""))}\\b`, "i").test(text));

export const plainTip = (e: Foe): string => `${several(e.name)} ${ENEMY_ANSWERS[e.archetype].habit}. ${ENEMY_ANSWERS[e.archetype].answer}`;

export function foeIn(spec: Spec, text: string): Foe | undefined {
  const near = spec.enemies.filter((e) => names(text, e.name));
  if (near.length) return near.sort((a, b) => b.name.length - a.name.length)[0];
  const ends = spec.enemies.map((e) => ({ e, last: e.name.split(" ").pop()! })).filter((x) => x.last.length > 3 && names(text, x.last));
  return ends.length === 1 ? ends[0]!.e : undefined;
}

const bossAnswered = (spec: Spec, b: Spec["bosses"][number], text: string): boolean => {
  const own = b.phases.flatMap((p) => p.attacks.map((a) => PATTERN[a.pattern])).filter((x) => !!x);
  const said = own.filter((x) => x.named.test(text));
  const other = Object.values(PATTERN).some((x) => x.named.test(text));
  return (said.length ? said : other ? [] : own).some((x) => x.means.test(text));
};

export function wrongAdvice(spec: Spec, lines: readonly KindedText[]): Untrue[] {
  return lines.flatMap((l): Untrue[] => {
    if (!["dialogue", "bark", "smallTalk", "call", "sign"].includes(l.kind) || !FIGHT.test(l.text)) return [];
    const foe = foeIn(spec, l.text);
    if (foe) {
      const crew = spec.npcs.find((n) => n.name === l.speaker)?.faction;
      if (crew && crew === foe.faction) return [{ path: l.path, is: `has ${l.speaker} tell the player how to beat their own people, ${several(foe.name)}.`, hint: "Leave the tip out." }];
      if (ENEMY_ANSWERS[foe.archetype].means.test(l.text)) return [];
      return [{ path: l.path, is: `gives advice that does not work. ${plainTip(foe)}`, hint: "Say that habit and that answer in this person's words, or leave it out." }];
    }
    const boss = spec.bosses.find((b) => names(l.text, b.name));
    return boss && !bossAnswered(spec, boss, l.text) ? [{ path: l.path, is: `tells the player how to fight ${boss.name}, and it does not work.`, hint: "Leave the fight out. Say what this person fears or knows." }] : [];
  });
}

export function mayWarn(spec: Spec, npc: string, foe: string): boolean {
  const who = spec.npcs.find((n) => n.id === npc);
  const enemy = spec.enemies.find((e) => e.id === foe);
  if (!who || !enemy || (who.faction && who.faction === enemy.faction)) return false;
  const home = spec.regions.find((r) => r.id === who.region);
  const jobs = spec.quests.filter((q) => q.mission?.giver === npc);
  const places = new Set([who.region, ...(spec.open ? [] : home?.connections.map((c) => c.to) ?? []), ...jobs.flatMap((q) => q.stages.flatMap((s) => [s.objective.ref, s.objective.to]))]);
  const met = spec.regions.some((r) => (places.has(r.id) || r.landmarks.some((l) => places.has(l.id))) && r.enemies.some((e) => e.enemy === foe));
  return met || JSON.stringify(jobs.map((q) => q.stages)).includes(`"${foe}"`);
}
