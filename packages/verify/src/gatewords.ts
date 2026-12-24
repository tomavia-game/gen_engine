import { placeInSentence, plural, splitSentences, type GameSpec, type Gate, type Item } from "@gen/spec";
import { sourceLine, type MechanicHit } from "./mechanics";
import { nameForms } from "./promises";
import { readableText } from "./text";
import { flagUses } from "./dialogue";
import { forEachActionList } from "./view";

type Spec = GameSpec;
interface Subject { name: string; gates: Gate[]; region: boolean }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (s: string) => s.trim().replace(/^the\s+/i, "");
const oneOf = (list: readonly string[]) => `(?:${[...new Set(list.map(bare))].sort((a, b) => b.length - a.length).map(esc).join("|")})(?![A-Za-z'’])`;
const OPENABLE: ReadonlySet<string> = new Set(["door", "chest", "portal"]);
const CARRIED: ReadonlySet<string> = new Set(["key", "quest", "collectible", "note"]);
const PLAIN_GATE: ReadonlySet<string> = new Set(["key", "items", "ability"]);
const NAMING = 12;
const GATE_WORD = "(?:gates?|doors?|gateway|doorway|locks?|vault|portal|way (?:in|into|to|out)\\b)";
const NEEDS = "(?:needs?|requires?|opens? (?:only )?(?:with|for)|unlocks? with|opens? (?:only )?(?:when|once|if) you (?:have|hold|bring|carry|find)|(?:is|stays) (?:locked|shut|closed) (?:without|until you (?:have|find|bring|hold)))";
const HAVE = "(?:bring|show|get|find|buy|need|use|take|carry|collect|earn)";

const subjectsOf = (spec: Spec): Subject[] => [
  ...spec.regions.map((r) => ({
    name: r.name, region: true,
    gates: [...spec.regions.flatMap((x) => x.connections.filter((c) => c.to === r.id && c.gate).map((c) => c.gate!))],
  })),
  ...spec.objects.filter((o) => OPENABLE.has(o.type)).map((o) => ({ name: o.name, region: false, gates: o.gate ? [o.gate] : [] })),
].filter((s) => bare(s.name).length >= 3);

const gateTakes = (g: Gate, it: Item) => ((g.kind === "key" || g.kind === "items") && g.ref === it.id) || (g.kind === "ability" && it.kind === "ability" && g.ref === it.ref);

const allGates = (spec: Spec): Gate[] => [...spec.objects.flatMap((o) => (o.gate ? [o.gate] : [])), ...spec.regions.flatMap((r) => r.connections.flatMap((c) => (c.gate ? [c.gate] : [])))];

function builtDoorsTake(spec: Spec): (it: Item) => boolean {
  const beats = spec.regions.flatMap((r) => r.beats.filter((b) => b.beat === "key_door"));
  const named = new Set(beats.map((b) => b.ref));
  const free = beats.some((b) => !spec.objects.find((o) => o.id === b.ref)?.gate && !spec.items.some((i) => i.id === b.ref));
  return (it) => named.has(it.id) || (free && (it.kind === "key" || it.kind === "quest"));
}

/** Whether a gate, door, quest, condition or rule of the game asks for an item. */
export function itemOpensOrCounts(spec: Spec): (it: Item) => boolean {
  const gates = allGates(spec);
  const refs = new Set<string>(spec.quests.flatMap((q) => q.stages.flatMap((s) => [s.objective.ref, s.objective.to])));
  const conds = [...spec.rules.flatMap((r) => r.if), ...spec.dialogues.flatMap((d) => [...d.starts.flatMap((s) => s.if), ...d.nodes.flatMap((n) => n.choices.flatMap((c) => c.if))])];
  for (const c of conds) if (c.test === "has_item") refs.add(c.ref);
  for (const r of spec.rules) if (r.on === "item_collected") refs.add(r.ref);
  forEachActionList(spec, (list) => { for (const a of list) if (a.do === "take_item") refs.add(a.ref); });
  const readFlags = new Set(flagUses(spec).reads.map((r) => r.flag));
  for (const o of spec.objects) if (o.item && o.flag && readFlags.has(o.flag)) refs.add(o.item);
  const behaviours = JSON.stringify(spec.behaviors);
  const door = builtDoorsTake(spec);
  return (it) => refs.has(it.id) || door(it) || gates.some((g) => gateTakes(g, it)) || behaviours.includes(`"${it.id}"`);
}

function truth(spec: Spec, s: Subject): string {
  const kinds = [...new Map(s.gates.map((g) => [`${g.kind}:${g.ref}:${g.n}`, g])).values()];
  const g = kinds[0];
  const it = spec.items.find((i) => i.id === g?.ref);
  if (!kinds.length && s.region) return `The way to ${placeInSentence(s.name)} is open.`;
  if (kinds.length !== 1 || !g || !it) return "";
  const n = g.kind === "items" ? Math.max(1, g.n) : g.kind === "key" ? 1 : 0;
  if (!n) return "";
  const subject = s.region ? placeInSentence(s.name) : /['’]s\b|^the\s/i.test(s.name) ? s.name : `The ${s.name}`;
  return `${subject.charAt(0).toUpperCase()}${subject.slice(1)} needs ${n > 1 ? `${n} ${plural(bare(it.name))}` : /['’]s\b/.test(it.name) ? it.name : `the ${bare(it.name)}`}.`;
}

export function gateHits(spec: Spec): MechanicHit[] {
  if (spec.open) return [];
  const items = spec.items.filter((i) => bare(i.name).length >= 3 && i.kind !== "currency" && i.id !== spec.progression.currency);
  if (!items.length) return [];
  const counts = itemOpensOrCounts(spec);
  const doors = builtDoorsTake(spec);
  const everyGate = allGates(spec);
  const door = (it: Item) => doors(it) || everyGate.some((g) => gateTakes(g, it));
  const subjects = subjectsOf(spec);
  const I = `(?:the |a |an |all |your |my |his |her |\\d+ (?:of the )?)*${oneOf(items.flatMap((i) => nameForms(i.name)))}`;
  const LIST = `(?<list>${I}(?:(?:,| and|, and) ${I})*)`;
  const named = (list: string) => items.filter((i) => new RegExp(`(?<![A-Za-z])${oneOf(nameForms(i.name))}`, "i").test(list));
  const S = subjects.length ? `(?:the )?(?<subject>${oneOf(subjects.map((s) => s.name))})` : "";
  const bySubject = S ? [
    new RegExp(`(?<![A-Za-z])${S}(?: (?:gate|door|entrance))? (?:also |still |only )?${NEEDS} ${LIST}`, "i"),
    new RegExp(`\\b${HAVE} ${LIST} to (?:open|unlock|enter|pass|get (?:in|into|past|through)) ${S}`, "i"),
    new RegExp(`(?<![A-Za-z])${LIST} (?:opens?|unlocks?) ${S}`, "i"),
  ] : [];
  const byWord = [
    new RegExp(`(?<![A-Za-z])${LIST}(?: [^.;:!?]{0,40}?(?:,| and))? (?<open>(?:opens?|unlocks?) (?:the |a |an )?(?:[A-Za-z'’]+ ){0,3}?${GATE_WORD})`, "i"),
    new RegExp(`\\b${HAVE} ${LIST} to (?<open>(?:open|unlock|pass|get through) (?:the |a |an )?(?:[A-Za-z'’]+ ){0,3}?${GATE_WORD})`, "i"),
  ];
  const out: MechanicHit[] = [];
  for (const s of readableText(spec)) {
    const own = /^items\[(\d+)\]\.desc$/.exec(s.path);
    const self = own ? spec.items[Number(own[1])] : undefined;
    for (const sent of splitSentences(s.text)) {
      if (/\?["”’)]*\s*$/.test(sent) || /\b(?:not|never|no|without)\b|n['’]t\b/i.test(sent)) continue;
      const hit = bySubjectHit(sent) ?? byWordHit(sent, self);
      if (!hit) continue;
      const { replace, ...rest } = hit;
      const line = self ? (splitSentences(s.text).length === 1 ? sourceLine(spec, self.id) : "") : replace;
      out.push({ kind: "gate", certain: true, path: s.path, text: s.text, sentence: sent, ...rest, ...(line ? { replace: line } : {}) });
    }
  }
  return out;

  function bySubjectHit(sent: string): Pick<MechanicHit, "why" | "claim" | "replace"> | null {
    for (const re of bySubject) {
      const m = re.exec(sent);
      if (!m) continue;
      const said = bare(m.groups!.subject!).toLowerCase();
      const same = subjects.filter((x) => bare(x.name).toLowerCase() === said);
      const gates = same.flatMap((x) => x.gates);
      const plain = gates.length > 0 && gates.every((g) => PLAIN_GATE.has(g.kind));
      const wrong = named(m.groups!.list!).filter((it) => !gates.some((g) => gateTakes(g, it)) && (plain ? !door(it) : !counts(it)));
      if (!wrong.length) continue;
      const line = truth(spec, { ...same[0]!, gates });
      const whole = sent.trim().replace(/[.!]+$/, "").length - m[0].trim().length <= NAMING;
      return { claim: m[0].trim(), why: `says ${wrong.map((i) => i.name).join(" and ")} opens ${same[0]!.name}, but ${gates.length ? "that way asks for something else" : "nothing shuts it"}`, ...(line && whole ? { replace: line } : {}) };
    }
    return null;
  }

  function byWordHit(sent: string, self: Item | undefined): Pick<MechanicHit, "why" | "claim" | "clause" | "replace"> | null {
    const why = (it: Item) => `says ${it.name} opens a way, but no gate, door or quest asks for it`;
    for (const re of byWord) {
      const m = re.exec(sent);
      const wrong = m ? named(m.groups!.list!) : [];
      if (!m || !wrong.length || !wrong.every((i) => CARRIED.has(i.kind) && !counts(i))) continue;
      const tail = new RegExp(`,? and ${esc(m.groups!.open!)}(?=[.!]*$)`, "i").exec(sent);
      return { claim: m[0].trim(), why: why(wrong[0]!), ...(tail ? { clause: tail[0] } : {}) };
    }
    if (!self || !CARRIED.has(self.kind) || counts(self)) return null;
    const m = new RegExp(`^(?:it )?(?:opens?|unlocks?) (?:the |a |an )?(?:[A-Za-z'’]+ ){0,3}?${GATE_WORD}`, "i").exec(sent.trim());
    return m ? { claim: sent, why: why(self) } : null;
  }
}
