import type { Action, Dialogue, GameSpec, Rule } from "@gen/spec";

type ChoiceSpec = { dialogues: Dialogue[]; rules: Rule[]; quests: GameSpec["quests"]; npcs: GameSpec["npcs"]; objects?: GameSpec["objects"] };

function flagsSet(s: unknown): Set<string> {
  const out = new Set<string>();
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    if (o.do === "set_flag" && typeof o.ref === "string") out.add(o.ref);
    for (const v of Object.values(o)) walk(v);
  };
  walk(s);
  return out;
}

const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

export function settleChoiceEffects(s: ChoiceSpec, fix: (m: string) => void): void {
  linkChoiceFlags(s, fix);
  dropDoubleGifts(s, fix);
}

function linkChoiceFlags(s: ChoiceSpec, fix: (m: string) => void): void {
  const set = flagsSet(s);
  const options = s.dialogues.flatMap((d) => d.nodes
    .filter((n) => n.choices.length >= 2 && n.choices.some((c) => c.do.some((a) => a.do === "set_flag")))
    .flatMap((n) => n.choices.map((c) => ({ d, n, c }))));
  if (!options.length) return;
  const read = new Set<string>();
  for (const r of s.rules) for (const c of r.if) if (c.test === "flag" && c.op === "is" && !set.has(c.ref) && /^chose_/.test(c.ref)) read.add(c.ref);
  for (const flag of read) {
    const want = words(flag.replace(/^chose_/, ""));
    if (!want.length) continue;
    const hits = options.filter((o) => { const w = new Set(words(o.c.text)); return want.every((x) => w.has(x)); });
    if (hits.length !== 1) continue;
    const { d, n, c } = hits[0]!;
    c.do.push({ do: "set_flag", ref: flag, n: 0, at: "", text: "" } as Action);
    fix(`dialogue ${d.id} (${n.id}): the option "${c.text}" also sets ${flag}, which rule${s.rules.filter((r) => r.if.some((x) => x.test === "flag" && x.ref === flag)).length > 1 ? "s" : ""} ${s.rules.filter((r) => r.if.some((x) => x.test === "flag" && x.ref === flag)).map((r) => r.id).join(", ")} read and nothing set (issue #40)`);
  }
}

function dropDoubleGifts(s: ChoiceSpec, fix: (m: string) => void): void {
  for (const d of s.dialogues) for (const n of d.nodes) for (const c of n.choices) {
    const flags = new Set(c.do.filter((a) => a.do === "set_flag").map((a) => a.ref));
    if (!flags.size) continue;
    const ruled = s.rules.filter((r) => r.on === "flag_set" && flags.has(r.ref) && !r.if.length);
    const before = c.do.length;
    c.do = c.do.filter((a) => !(a.do === "give_item" && ruled.some((r) => r.do.some((x) => x.do === "give_item" && x.ref === a.ref))));
    if (c.do.length < before) fix(`dialogue ${d.id} (${n.id}): the option "${c.text}" no longer hands over what rule ${ruled.map((r) => r.id).join(", ")} gives on its flag, so it is given once (issue #40)`);
  }
}
