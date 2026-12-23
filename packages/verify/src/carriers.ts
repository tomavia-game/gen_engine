import { inPlace, placeInSentence, plural, runCount, splitSentences, type BuiltWorld, type GameSpec, type Item } from "@gen/spec";
import { sourceLine, sourcesOf, type MechanicHit } from "./mechanics";
import { askedCounts, nameForms } from "./promises";
import { scatteredItems } from "./supply";
import { readableText } from "./text";
import { forEachActionList } from "./view";

type Spec = GameSpec;
interface Foe { id: string; name: string; boss: boolean }

const FAR = 24;
const FIGHT = "(?:beat|defeat|kill|slay|take down|fight)";
const LEAD = "(?:the |a |an |its |their |each |every |all (?:the )?|any )?";
const TAKES = "(?:get|take|win|earn|claim|collect|grab)";
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (s: string) => s.trim().replace(/^the\s+/i, "");
const oneOf = (forms: readonly string[]) => `(?:${[...new Set(forms.map(bare))].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![A-Za-z'’])`;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function foesOf(spec: Spec): (Foe & { one: string[]; many: string[] })[] {
  const foes: Foe[] = [...spec.enemies.map((e) => ({ id: e.id, name: e.name, boss: false })), ...spec.bosses.map((b) => ({ id: b.id, name: b.name, boss: true }))].filter((f) => f.name.trim().length >= 3);
  const others = [...spec.npcs, ...spec.items, ...spec.objects, ...spec.regions, ...spec.regions.flatMap((r) => r.landmarks)].map((x) => x.name);
  return foes.map((f) => {
    const words = f.name.trim().split(/\s+/);
    const last = words[words.length - 1]!;
    const own = words.length > 1 && last.length >= 5 && ![...foes.filter((x) => x !== f).map((x) => x.name), ...others].some((n) => new RegExp(`\\b${esc(last)}`, "i").test(n));
    return { ...f, one: [f.name, ...(own ? [last] : [])], many: [plural(f.name), ...(own ? [plural(last)] : [])] };
  });
}

function comesAnyway(spec: Spec, foe: string): boolean {
  if (spec.regions.some((r) => r.waves && r.enemies.some((e) => e.enemy === foe))) return true;
  if (spec.enemies.some((e) => e.minion === foe) || spec.bosses.some((b) => b.phases.some((p) => p.attacks.some((a) => a.minion === foe)))) return true;
  if (JSON.stringify(spec.behaviors).includes(`"${foe}"`)) return true;
  let spawned = false;
  forEachActionList(spec, (arr) => { if ((arr as { do: string; ref: string }[]).some((a) => a.do === "spawn_enemy" && a.ref === foe)) spawned = true; });
  return spawned;
}

function givesIt(spec: Spec, foe: Foe, item: string): boolean {
  const src = sourcesOf(spec, item);
  if (src.some((s) => s.who === foe.id) || src.some((s) => s.kind === "reward" || s.kind === "world" || s.kind === "craft")) return true;
  const drops = (id: string) => [...spec.enemies, ...spec.bosses].find((x) => x.id === id)?.drops.some((d) => d.item === item && d.chance > 0) ?? false;
  if (drops(foe.id) || drops(spec.enemies.find((e) => e.id === foe.id)?.minion ?? "")) return true;
  return spec.rules.some((r) => (r.on === "enemy_defeated" || r.on === "boss_defeated") && (!r.ref || r.ref === foe.id) && r.do.some((a) => a.do === "give_item" || a.do === "spawn_item" || a.do === "reveal"));
}

interface Truth { place: string; region: string; at: string; n: number; what: string; line: string }

function truthOf(spec: Spec, item: Item): Truth | null {
  const src = sourcesOf(spec, item.id).filter((s) => !s.soft);
  const found = src.filter((s) => s.kind === "chest");
  const rest = src.filter((s) => s.kind !== "chest" && !(s.kind === "drop" && spec.enemies.some((e) => e.id === s.who)));
  const regions = new Set(found.map((s) => spec.regions.find((r) => s.where.includes(r.id))?.id));
  const need = Math.max(1, ...askedCounts(spec, item.id));
  if (!rest.length && found.length >= need && regions.size === 1) {
    const region = spec.regions.find((r) => regions.has(r.id));
    if (!region) return null;
    const chests = spec.objects.filter((o) => o.item === item.id).every((o) => o.type === "chest");
    const name = bare(item.name);
    return {
      place: inPlace(region.name), region: region.name, n: need, at: chests ? (need > 1 ? "in chests" : "in a chest") : "",
      what: need > 1 ? `${found.length === need ? "the " : ""}${need} ${plural(name)}` : /['’]s\b/.test(name) ? name : `the ${name}`, line: "",
    };
  }
  const line = src.length === 1 ? sourceLine(spec, item.id) : "";
  return line && !/^You start/.test(line) ? { place: "", region: "", at: "", n: need, what: "", line: line.replace(/\bit\b/, /['’]s\b/.test(item.name) ? item.name : `the ${bare(item.name)}`) } : null;
}

const places = (world: BuiltWorld, foe: string) => Object.values(world.areas).flatMap((a) => a.spawns.filter((s) => (s.kind === "enemy" || s.kind === "boss") && s.ref === foe).map((s) => ({ area: a.id, region: a.regionId, x: s.x, y: s.y })));

function guards(world: BuiltWorld, foe: string, item: string): boolean {
  const at = places(world, foe);
  return Object.values(world.areas).some((a) => a.spawns.some((s) => (s.props?.item === item || (s.kind === "pickup" && s.ref === item)) && at.some((p) => p.area === a.id && Math.hypot(p.x - s.x, p.y - s.y) <= FAR)));
}

function itemHits(spec: Spec, world: BuiltWorld | undefined): MechanicHit[] {
  const out: MechanicHit[] = [];
  const foes = foesOf(spec);
  const scattered = scatteredItems(spec);
  const items = spec.items.filter((i) => i.kind !== "currency" && i.id !== spec.progression.currency && i.name.trim().length >= 3 && !scattered.has(i.id));
  for (const s of readableText(spec)) {
    const own = /^items\[(\d+)\]\.desc$/.exec(s.path);
    for (const sent of splitSentences(s.text)) {
      if (/\?["”’)]*\s*$/.test(sent) || /\b(?:not|never|no|without)\b|n['’]t\b/i.test(sent)) continue;
      const hit = readOne(spec, world, s, sent, foes, own ? items.filter((i) => i === spec.items[Number(own[1])]) : items, !!own);
      if (hit) out.push(hit);
    }
  }
  return out;
}

function readOne(spec: Spec, world: BuiltWorld | undefined, s: { path: string; text: string }, sent: string, foes: ReturnType<typeof foesOf>, items: Item[], own: boolean): MechanicHit | null {
  for (const f of foes) {
    const F = `${LEAD}(?<foe>${oneOf([...f.one, ...f.many])})`;
    if (!new RegExp(F, "i").test(sent)) continue;
    for (const it of items) {
      const I = `(?:the |a |an |its |their |one )?(?:(?<n>\\d+) )?(?:${oneOf(nameForms(it.name))}${own ? "|(?:it|them)\\b" : ""})`;
      const forms: { re: string; kind: "carry" | "for" | "and" | "from" }[] = [
        { kind: "carry", re: `${F} (?:each |all )?(?:carry|carries|holds|has|have|drops?|dropped) ${I}` },
        { kind: "for", re: `\\b${FIGHT} ${F}(?: (?:for|to ${TAKES}) )${I}` },
        { kind: "and", re: `\\b${FIGHT} ${F} and ${TAKES} ${I}` },
        { kind: "from", re: `\\b${TAKES} ${I} from ${F}` },
      ];
      for (const form of forms) {
        const m = new RegExp(form.re, "i").exec(sent);
        if (!m) continue;
        const said = m.groups!.foe!;
        const all = /\b(?:each|every|all)\b/i.test(m[0].slice(0, m[0].indexOf(said) + said.length)) || oneOfIs(f.many, said);
        const quoted = m.groups!.n ? Number(m.groups!.n) : 0;
        const why = falseBecause(spec, world, f, it, form.kind, all, quoted, own);
        if (!why) continue;
        const truth = truthOf(spec, it);
        const replace = truth ? mend(sent, m, form.kind, truth, own) : "";
        return { kind: "carrier", certain: !!replace, path: s.path, text: s.text, sentence: sent, claim: m[0], why, ...(replace ? { replace } : {}) };
      }
    }
  }
  return null;
}

const oneOfIs = (forms: readonly string[], said: string) => forms.some((x) => bare(x).toLowerCase() === said.toLowerCase());

function falseBecause(spec: Spec, world: BuiltWorld | undefined, f: Foe, it: Item, kind: "carry" | "for" | "and" | "from", all: boolean, quoted: number, own: boolean): string {
  if (spec.open || !sourcesOf(spec, it.id).some((x) => !x.soft)) return "";
  const played = runCount(spec) === 1 ? world : undefined;
  if (!givesIt(spec, f, it.id)) {
    if (own) return "";
    if (kind === "carry" || kind === "from") return `says ${f.name} has ${it.name}, but ${f.name} never drops it`;
    if (kind === "and" || f.boss || !played || guards(played, f.id, it.id)) return "";
    if (sourcesOf(spec, it.id).some((x) => x.kind !== "chest" && !x.soft)) return "";
    return `says beating ${f.name} gives ${it.name}, but it never drops it and none stands near where it lies`;
  }
  if (!played || f.boss || comesAnyway(spec, f.id) || !sourcesOf(spec, it.id).some((x) => x.kind === "chest")) return "";
  if (!spec.enemies.find((e) => e.id === f.id)?.drops.some((d) => d.item === it.id)) return "";
  const k = places(played, f.id).length;
  const need = Math.max(1, ...askedCounts(spec, it.id));
  if (k >= need || !(all ? k <= 1 : quoted > k)) return "";
  return `says ${plural(f.name)} have the ${need} ${plural(it.name)} the game asks for, but the world holds ${k} ${k === 1 ? f.name : plural(f.name)}`;
}

function mend(sent: string, m: RegExpExecArray, kind: "carry" | "for" | "and" | "from", t: Truth, own: boolean): string {
  const head = sent.slice(0, m.index);
  const tail = sent.slice(m.index + m[0].length);
  const starts = /^\s*$|[:;,]\s*$|\b(?:and|then)\s+$/i.test(head);
  const whole = !head.trim() && /^\s*[.!]?["”]?$/.test(tail);
  if (t.line) return whole ? t.line : "";
  if (!starts) return "";
  const here = new RegExp(`\\b${esc(bare(t.region))}\\b`, "i").test(head) || new RegExp(`^ (?:of|in|on|at) (?:the )?${esc(bare(t.region))}\\b`, "i").test(tail);
  const where = [t.at, here ? "" : t.place].filter(Boolean).join(" ");
  const cap = (x: string) => (/^[a-z]/.test(m[0]) ? x : upper(x));
  if (kind === "from") {
    if (!t.at) return "";
    const cut = m[0].replace(/ from .*$/i, "");
    return `${head}${cut} from the ${t.n > 1 ? "chests" : "chest"}${here ? "" : ` ${t.place}`}${tail}`;
  }
  if (own && /\b(?:it|them)$/i.test(m[0])) return whole ? `Find ${t.n > 1 ? "them" : "it"} ${where}.` : "";
  if (!/^\s*(?:[.,;!]|and\b|then\b|$)/i.test(tail)) return "";
  if (kind === "carry") return `${head}${cap(`${t.what} ${t.n > 1 ? "are" : "is"} ${where}`)}${tail}`;
  return `${head}${cap(`find ${t.what}${where ? ` ${where}` : ""}`)}${tail}`;
}

function placeHits(spec: Spec, world: BuiltWorld | undefined): MechanicHit[] {
  const out: MechanicHit[] = [];
  if (spec.open || !world || runCount(spec) > 1) return out;
  const marks = spec.regions.flatMap((r) => r.landmarks.map((l) => ({ id: l.id, name: l.name }))).filter((l) => l.name.trim().length >= 3);
  const foes = foesOf(spec).filter((f) => !f.boss && !comesAnyway(spec, f.id));
  for (const s of readableText(spec)) for (const sent of splitSentences(s.text)) {
    if (/\?["”’)]*\s*$/.test(sent) || /\b(?:not|never|without)\b|n['’]t\b/i.test(sent)) continue;
    for (const f of foes) {
      const F = oneOf([...f.one, ...f.many]);
      const at = places(world, f.id);
      if (!at.length) continue;
      const l = marks.flatMap((x) => {
        const L = `(?:the )?${oneOf([x.name])}`;
        const a = new RegExp(`\\b${FIGHT} (?:\\d+ )?${LEAD}${F}(?<cut> (?:at|in|on|by|near) ${L})`, "i").exec(sent);
        const b = a ?? new RegExp(`${L}(?: (?:in|on|at) [^,.;]{3,40}?)?(?<cut>,? (?:and|then|and then) ${FIGHT} (?:its ${F}|the ${F} there))(?=[.,;!]|$)`, "i").exec(sent);
        return b ? [{ x, m: b }] : [];
      })[0];
      if (!l) continue;
      const spots = Object.values(world.areas).filter((a) => a.anchors[l.x.id]).map((a) => ({ area: a.id, ...a.anchors[l.x.id]! }));
      if (!spots.length || spots.some((p) => at.some((e) => e.area === p.area && Math.hypot(e.x - p.x, e.y - p.y) <= FAR))) continue;
      out.push({ kind: "carrier", certain: true, path: s.path, text: s.text, sentence: sent, claim: l.m[0], why: `sends the player to fight ${f.name} at ${placeInSentence(l.x.name)}, but none stands there`, clause: l.m.groups!.cut! });
      break;
    }
  }
  return out;
}

export function carrierHits(spec: Spec, world?: BuiltWorld): MechanicHit[] {
  return spec.open ? [] : [...itemHits(spec, world), ...placeHits(spec, world)];
}
