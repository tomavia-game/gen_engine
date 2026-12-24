import type { ChecklistItem, GameSpec } from "@gen/spec";
import { GIVING_OBJECTS, scatteredItems, staticSupply } from "./supply";

type Rule = GameSpec["rules"][number];
type Item = GameSpec["items"][number];

export const READ_CHECK = "text_per_item" satisfies ChecklistItem["check"];
export const READ_RULE = "read_";
export const READ_MIN = 30;

export const promisesReading = (spec: Pick<GameSpec, "brief">): ChecklistItem | undefined => spec.brief.checklist.find((c) => c.check === READ_CHECK);

const KINDS: ReadonlySet<string> = new Set(["collectible", "quest", "note"]);
const ALIKE = [["log", "logbook", "entry", "record", "recording", "tape"], ["note", "memo", "message"], ["letter", "postcard"], ["diary", "journal", "page"], ["book", "volume", "tome"], ["report", "file"], ["scroll", "manuscript", "parchment"]];

export function singularWord(word: string): string {
  const w = word.toLowerCase().replace(/'s$/, "");
  if (/[^aeiou]ies$/.test(w) && w !== "movies") return `${w.slice(0, -3)}y`;
  return /[^su'i]s$/.test(w) ? w.slice(0, -1) : w;
}

export function namesReadable(name: string, thing: string): boolean {
  const noun = singularWord(thing.trim().split(/\s+/).pop() ?? "");
  const same = new Set([noun, ...ALIKE.filter((g) => g.includes(noun)).flat()]);
  const words = name.split(/[^A-Za-z']+/).filter(Boolean).map(singularWord);
  return words.some((w) => same.has(w));
}

export const readableItems = (spec: GameSpec, thing: string): Item[] => spec.items.filter((i) => KINDS.has(i.kind) && namesReadable(i.name, thing));

export function readableCopies(spec: GameSpec, item: string): number {
  return staticSupply(spec, item).finite;
}

export const readRuleId = (item: string, k: number): string => `${READ_RULE}${item}`.slice(0, 40) + `_${k}`;

export function readItem(spec: Pick<GameSpec, "brief">, rule: Rule): string {
  if (!promisesReading(spec) || !rule.id.startsWith(READ_RULE) || rule.do[0]?.do !== "start_dialogue" || rule.do[0].ref !== rule.id) return "";
  return rule.if.find((c) => c.test === "has_item")?.ref ?? "";
}

export const isReadRule = (spec: Pick<GameSpec, "brief">, rule: Rule): boolean => !!readItem(spec, rule);

function shown(spec: GameSpec, rule: Rule): string {
  return rule.do.map((a) => {
    if (a.do === "hint" || a.do === "toast" || a.do === "banner") return a.text;
    if (a.do !== "start_dialogue") return "";
    const d = spec.dialogues.find((x) => x.id === a.ref);
    const out: string[] = [];
    const seen = new Set<string>();
    for (let id = d?.starts.at(-1)?.node ?? ""; d && id !== "end" && !seen.has(id);) {
      seen.add(id);
      const n = d.nodes.find((x) => x.id === id);
      if (!n) break;
      out.push(n.text);
      id = n.choices[0]?.next ?? n.next;
    }
    return out.join(" ");
  }).join(" ").trim();
}

function textsOf(spec: GameSpec, item: string, copies: number): string[] {
  const holds = (r: Rule, k: number) => r.if.every((c) => c.test === "has_item" && c.ref === item && (c.op === "ge" || c.op === "is" ? k >= Math.max(1, c.n) : c.op === "eq" ? k === c.n : c.op === "gt" ? k > c.n : false));
  const rules = spec.rules.filter((r) => (r.on === "item_collected" && r.ref === item) || (r.on === "timer" && r.if.some((c) => c.test === "has_item" && c.ref === item)));
  const fired = new Set<string>();
  return Array.from({ length: copies }, (_, i) => rules.map((r) => {
    if (fired.has(r.id) || !holds(r, i + 1)) return "";
    if (r.once) fired.add(r.id);
    return shown(spec, r);
  }).join(" ").trim());
}

export interface Unread { name: string; missing: number; of: number }

const bare = (name: string, text: string) => text.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

export function readings(spec: GameSpec): { found: number; unread: Unread[] } {
  const thing = promisesReading(spec)?.ref ?? "";
  const out: Unread[] = [];
  const seen = new Set<string>();
  const missing = (name: string, texts: string[]) => {
    const none = texts.filter((t) => {
      const key = bare(name, t);
      if (key.length < READ_MIN || seen.has(key)) return true;
      seen.add(key);
      return false;
    }).length;
    if (none) out.push({ name, missing: none, of: texts.length });
  };
  let found = 0;
  for (const it of thing ? readableItems(spec, thing) : []) {
    if (spec.open && it.kind === "note") {
      found++;
      missing(it.name, [it.desc]);
      continue;
    }
    const copies = readableCopies(spec, it.id) || (spec.open && scatteredItems(spec).has(it.id) ? 1 : 0);
    if (!copies) continue;
    found += copies;
    missing(it.name, textsOf(spec, it.id, copies));
  }
  for (const o of thing ? spec.objects : []) {
    if (o.type !== "sign" || !namesReadable(o.name, thing)) continue;
    found++;
    missing(o.name, [o.text ?? ""]);
  }
  return { found, unread: out };
}

export function givenByHand(spec: GameSpec, item: string): boolean {
  const placed = spec.regions.reduce((n, r) => n + r.beats.filter((b) => b.beat === "treasure" && b.ref === item).length, 0) + spec.objects.filter((o) => o.item === item && GIVING_OBJECTS.has(o.type)).length;
  return staticSupply(spec, item).sources > placed;
}
