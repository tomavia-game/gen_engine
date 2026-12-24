import type { GameSpec } from "@gen/spec";
import { givenByHand, isReadRule, namesReadable, promisesReading, readItem, readRuleId, readableCopies, readableItems } from "@gen/verify";
import { dropReadings, isReading, readingIssue } from "../text/readings";

type Rule = GameSpec["rules"][number];

export interface ReadingOut { item: string; texts: string[] }

export function readableKinds(items: GameSpec["items"], thing: string, fix: (msg: string) => void): void {
  for (const it of items) {
    if (it.kind !== "collectible" || !namesReadable(it.name, thing)) continue;
    it.kind = "quest";
    fix(`item ${it.id}: something to read lies only where it is placed; kind quest`);
  }
}

const label = (name: string, k: number, copies: number) => (copies > 1 ? `${name} ${k}: ` : `${name}: `);
const LABELLED = (name: string) => new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: \\d+)?: `);

export function placeReadings(spec: GameSpec, readings: readonly ReadingOut[], fix: (msg: string) => void): void {
  const thing = promisesReading(spec)?.ref;
  if (!thing) return;
  const kept: string[] = [];
  for (const it of readableItems(spec, thing)) {
    const copies = readableCopies(spec, it.id);
    const given = (readings.find((r) => r.item === it.id)?.texts ?? []).map((t) => t.replace(/\s+/g, " ").trim());
    const texts: string[] = [];
    given.forEach((t, i) => {
      const why = texts.length >= copies ? "there are no more copies" : readingIssue(t, kept);
      if (why) return fix(`text ${i + 1} of ${it.id} left out: ${why}`);
      texts.push(t);
      kept.push(t);
    });
    if (texts.length < copies) fix(`item ${it.id}: ${copies - texts.length} of ${copies} copies have no text to read`);
    const on = givenByHand(spec, it.id) ? { on: "timer" as const, ref: "", n: 1 } : { on: "item_collected" as const, ref: it.id, n: 0 };
    texts.forEach((text, i) => {
      const id = readRuleId(it.id, i + 1);
      if (spec.rules.some((r) => r.id === id) || spec.dialogues.some((d) => d.id === id)) return fix(`text ${i + 1} of ${it.id} left out: the id ${id} is taken`);
      spec.rules.push({ id, ...on, if: [{ test: "has_item", ref: it.id, op: "ge", n: i + 1 }], do: [{ do: "start_dialogue", ref: id, n: 0, at: "", text: "" }], once: true } as Rule);
      spec.dialogues.push({ id, starts: [{ node: "text", if: [] }], nodes: [{ id: "text", who: "narrator", text: `${label(it.name, i + 1, copies)}${text}`, emote: "neutral", next: "end", choices: [], do: [] }] });
    });
  }
}

export function readingTexts(spec: GameSpec): ReadingOut[] {
  const out = new Map<string, string[]>();
  for (const r of spec.rules) {
    const item = readItem(spec, r);
    const text = item && spec.dialogues.find((d) => d.id === r.id)?.nodes[0]?.text;
    if (item && text) out.set(item, [...(out.get(item) ?? []), text.replace(LABELLED(spec.items.find((i) => i.id === item)?.name ?? ""), "")]);
  }
  return [...out].map(([item, texts]) => ({ item, texts }));
}

export function settleReadings(spec: GameSpec, log: (msg: string) => void): void {
  const last = (id: string) => {
    const r = spec.rules.find((x) => x.id === id)!;
    const item = readItem(spec, r);
    return !spec.items.some((i) => i.id === item) || (r.if.find((c) => c.test === "has_item")?.n ?? 1) > readableCopies(spec, item);
  };
  for (const id of dropReadings(spec, last)) log(`reading ${id}: its copy was cut; removed`);
  spec.rules = spec.rules.filter((r) => !isReadRule(spec, r) || isReading(spec, r.id) && spec.dialogues.some((d) => d.id === r.id));
}
