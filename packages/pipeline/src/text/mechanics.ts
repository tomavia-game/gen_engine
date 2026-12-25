import { inPlace, splitSentences, writtenTextStyle, type BuiltWorld, type GameSpec, type Issue } from "@gen/spec";
import { collectText, mechanicMessage, mechanicPromiseHits, namedEntities, namesPhrase, plainTextIssues, startsWithVerb, type MechanicHit, type MechanicKind } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { clip } from "../util/text";
import { honestItemText } from "./templates";
import { getText, limits, setText } from "./keys";
import { questSummary } from "./final";
import { finalBoss } from "../stages/finalboss";

type Spec = GameSpec;

export const MECHANIC_KINDS: readonly MechanicKind[] = ["gift", "source", "kill", "ability", "guard", "enemy", "effect", "buy", "set", "dead", "absent", "carrier", "gate"];

export const MECHANIC_REPAIR_ON: readonly MechanicKind[] = ["buy", "ability", "kill", "set", "dead", "absent", "carrier", "gate", "enemy"];

export const MECHANIC_REPAIR: { kinds: ReadonlySet<MechanicKind> } = { kinds: new Set<MechanicKind>(MECHANIC_REPAIR_ON) };

export function shippedWorld(spec: Spec): BuiltWorld | undefined {
  if (spec.open) return undefined;
  try {
    return buildWorld(spec, spec.meta.seed);
  } catch {
    return undefined;
  }
}

export function loseLead(spec: Spec): string {
  const boss = finalBoss(spec);
  const region = spec.regions.find((r) => !!boss && r.boss === boss) ?? [...spec.regions].reverse().find((r) => !!r.boss);
  return region ? `You fell ${inPlace(region.name)}.` : "You fell.";
}

const tidy = (s: string) => s.replace(/\s+([.!?,;])/g, "$1").replace(/\s{2,}/g, " ").replace(/,\s*\./g, ".").trim();
const endStop = (s: string) => (/[.!?]["”]?$/.test(s) ? s : `${s}.`);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ORDER = /^(?:go|head|find|talk|meet|bring|take|get|reach|climb|sprint|run|drive|follow|use|press|hold|hide|sneak|keep|protect|stay|avoid|watch|escape|return|enter|open|search|deliver|wait|look|cross|walk|steal|lose|shake|chase|wreck|defeat|kill|guard|defend|collect|gather|craft|build|buy|sell|pick|grab|save|free|rescue|stop|hit|smash|break|light|fill|feed|tame|plant|catch|cook|ride|jump|dash|dodge|duck|slip|leave|swim|dive|shoot|fight|ask|show|give|speak|visit|board|ring|pull|push|turn|check|mind|beware|don['’]t|do not|never)\b/i;
const ESCORT = /\b(?:alive|escort|don['’]t let|do not let|never let|keep (?:\w+ )?(?:safe|away|close))\b/i;

export function instructive(spec: Spec, text: string): boolean {
  if (!text.trim()) return false;
  if (ESCORT.test(text)) return true;
  const clauses = text.split(/[.;:!?,]|\b(?:and|then|but|or|so)\b/i).map((c) => c.trim().replace(/^(?:if|when|once|after|before|while|until|now|first|next|just|please|you must|you need to|you can)\s+/i, "")).filter(Boolean);
  if (clauses.some((c) => startsWithVerb(c, true) || ORDER.test(c))) return true;
  const places = [...spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]), ...spec.npcs.map((n) => n.name)].filter((n) => n.trim().length >= 3);
  return places.some((p) => namesPhrase(text, p));
}

const LEANS = /\b(?:they|them|their)\b|^\w+ past (?:between|when|while|as)\b/i;

function bannerName(spec: Spec, path: string, sentence: string): string {
  const m = /^regions\[(\d+)\]\.intro$/.exec(path);
  const name = m ? `${spec.regions[Number(m[1])]!.name}:` : "";
  return name && sentence.startsWith(`${name} `) ? name : "";
}

function alsoAbout(spec: Spec, sentence: string, enemy: string): boolean {
  if (namesPhrase(sentence.split(/\s+/).slice(0, enemy.trim().split(/\s+/).length + 1).join(" "), enemy)) return false;
  return namedEntities(spec).some((e) => ["item", "npc", "object"].includes(e.kind) && e.name.trim().length >= 3 && namesPhrase(sentence, e.name));
}

export interface MechanicAction {
  kind: MechanicKind;
  path: string;
  sentence: string;
  certain: boolean;
  action: "replace" | "cut" | "drop" | "keep" | "none";
  detail: string;
}

const MANNER: ReadonlySet<string> = new Set(["text.sign", "text.rhythm", "text.repeats", "text.even", "text.retold", "text.restates", "text.joined", "text.reasons", "text.recites", "text.same_shape", "text.paperwork"]);

function issuesAt(spec: Spec, path: string): string[] {
  const s = collectText(spec).find((x) => x.path === path);
  const out: string[] = [];
  if (s?.required && !s.text.trim()) out.push("text.empty");
  if (s && s.text.length > s.max) out.push("text.too_long");
  for (const i of plainTextIssues(spec)) if (!MANNER.has(i.code) && (i.path === path || path.startsWith(`${i.path}.`))) out.push(i.code);
  return out;
}

const required = (spec: Spec, path: string) => !!collectText(spec).find((x) => x.path === path)?.required;

function residual(sentence: string, h: MechanicHit): string {
  const claim = (h.clause ?? h.claim ?? sentence).trim();
  if (claim === sentence.trim()) return "";
  return sentence.replace(new RegExp(esc(claim), "i"), " ").replace(/^[\s,.;:!?]+|[\s,;:]+$/g, "").trim();
}

export function repairMechanicPromises(
  spec: Spec,
  fallback: (spec: Spec, path: string) => string,
  world: BuiltWorld | null | undefined = shippedWorld(spec),
  kinds: ReadonlySet<MechanicKind> = MECHANIC_REPAIR.kinds,
): { rewrites: string[]; actions: MechanicAction[] } {
  const rewrites: string[] = [];
  const actions: MechanicAction[] = [];
  const max = limits(spec);
  const refused = new Set<string>();
  const key = (h: { path: string; sentence: string }) => `${h.path}\u0000${h.sentence}`;
  for (let round = 0; round < 2; round++) {
    const all = mechanicPromiseHits(spec, world ?? undefined);
    if (round === 0) for (const h of all) if (!h.certain || !kinds.has(h.kind)) actions.push({ kind: h.kind, path: h.path, sentence: h.sentence, certain: h.certain, action: "none", detail: h.certain ? "detector not switched on" : "not certain" });
    const hits = all.filter((h) => h.certain && kinds.has(h.kind) && !refused.has(key(h)));
    if (!hits.length) break;
    const byPath = new Map<string, MechanicHit[]>();
    for (const h of hits) byPath.set(h.path, [...(byPath.get(h.path) ?? []), h]);
    for (const [path, hs] of byPath) {
      const cur = getText(spec, path);
      if (cur === undefined) continue;
      const parts = splitSentences(cur);
      const hitOf = (s: string) => hs.find((x) => x.sentence === s);
      const isQuestDesc = /^quests\[\d+\]\.desc$/.test(path);
      const steady = isQuestDesc || parts.some((s) => !hitOf(s) && instructive(spec, s));
      const kept: string[] = [];
      const local: MechanicAction[] = [];
      const lines: string[] = [];
      let dropped = false;
      let firstDropped = false;
      let after: MechanicHit | null = null;
      for (const [k, s] of parts.entries()) {
        const h = hitOf(s);
        if (!h) {
          if (after && /^(?:it|they|this|these)\b/i.test(s) && !instructive(spec, s)) {
            lines.push(`${path}: dropped "${s}" with the sentence before it`);
            continue;
          }
          if (after?.kind === "enemy" && LEANS.test(s) && !namedEntities(spec).some((e) => e.name.trim().length >= 3 && namesPhrase(s, e.name))) {
            lines.push(`${path}: dropped "${s}" with the sentence before it`);
            continue;
          }
          kept.push(after ? s.replace(/^(?:then|and|but|so|also),?\s+(\w)/i, (_m, c: string) => c.toUpperCase()) : s);
          after = null;
          continue;
        }
        const why = mechanicMessage(h).message.replace(/^"[^"]*" /, "").replace(/\.$/, "");
        const act = (action: MechanicAction["action"], detail: string) => local.push({ kind: h.kind, path, sentence: s, certain: true, action, detail });
        if (h.replace) {
          const already = [...kept, ...parts.filter((p) => !hitOf(p))].some((o) => o.trim() === h.replace);
          if (already) { act("drop", `the text already says "${h.replace}"`); lines.push(`${path}: dropped "${s}" (${why}; the text already says "${h.replace}")`); dropped = true; after = null; if (k === 0) firstDropped = true; continue; }
          kept.push(h.replace);
          act("replace", h.replace);
          lines.push(`${path}: "${s}" -> "${h.replace}" (${why})`);
          after = null;
          continue;
        }
        if (h.clause) {
          const cut = endStop(tidy(s.replace(h.clause, "")));
          if (/[a-z]{3}/i.test(cut.replace(/[.!?]$/, "")) && cut.split(/\s+/).length >= 2) {
            kept.push(cut);
            act("cut", h.clause.trim());
            lines.push(`${path}: "${s}" -> "${cut}" (${why})`);
            after = null;
            continue;
          }
        }
        const banner = h.kind === "enemy" && k === 0 ? bannerName(spec, path, s) : "";
        if (h.kind === "enemy" && !banner && alsoAbout(spec, s, h.claim ?? "")) {
          kept.push(s);
          act("keep", "the sentence also tells of something the game has");
          refused.add(key(h));
          after = null;
          continue;
        }
        if (banner) {
          kept.push(banner);
          act("cut", s.slice(banner.length).trim());
          lines.push(`${path}: "${s}" -> "${banner}" (${why})`);
          after = h;
          continue;
        }
        if (!steady && h.kind !== "absent" && instructive(spec, residual(s, h))) {
          kept.push(s);
          act("keep", "the only instruction in the text");
          refused.add(key(h));
          after = null;
          continue;
        }
        act("drop", "");
        lines.push(`${path}: dropped "${s}" (${why})`);
        dropped = true;
        after = h;
        if (k === 0) firstDropped = true;
      }
      let text = kept.join(" ").trim().replace(/:$/, "");
      if (dropped && isQuestDesc && !writtenTextStyle(spec) && (firstDropped || text.length < 40)) {
        const quest = spec.quests[Number(/\d+/.exec(path)![0])]!;
        const room = (max.get(path) ?? 200) - (text ? text.length + 1 : 0);
        const lead = room >= 40 ? questSummary(spec, quest, room) : "";
        text = lead && !text.startsWith(lead) ? `${lead}${text ? ` ${text}` : ""}` : text || questSummary(spec, quest);
      } else if (dropped && path === "lose.text") {
        const lead = loseLead(spec);
        text = text.startsWith(lead) ? text : `${lead}${text ? ` ${text}` : ""}`;
      }
      const im = /^items\[(\d+)\]\.desc$/.exec(path);
      if (!text && dropped && im && spec.items[Number(im[1])]) text = honestItemText(spec, spec.items[Number(im[1])]!);
      if (!text && required(spec, path)) {
        text = fallback(spec, path);
        if (!text) {
          for (const a of local) if (a.action !== "keep") (a.action = "keep"), (a.detail = "a required text would be left empty");
          for (const h of hs) refused.add(key(h));
          actions.push(...local);
          continue;
        }
      }
      text = clip(text, max.get(path) ?? 240);
      if (text === cur) { actions.push(...local); continue; }
      const was = new Set(issuesAt(spec, path));
      setText(spec, path, text);
      const fresh = issuesAt(spec, path).filter((c) => !was.has(c));
      if (fresh.length) {
        setText(spec, path, cur);
        for (const a of local) if (a.action !== "keep") (a.action = "keep"), (a.detail = `taken back: the change raised ${fresh.join(", ")}`);
        for (const h of hs) refused.add(key(h));
        actions.push(...local);
        continue;
      }
      actions.push(...local);
      rewrites.push(...lines);
    }
  }
  return { rewrites, actions };
}

export function keepMechanicPromises(spec: Spec, fallback: (spec: Spec, path: string) => string, world: BuiltWorld | undefined = shippedWorld(spec), kinds: ReadonlySet<MechanicKind> = MECHANIC_REPAIR.kinds): string[] {
  return repairMechanicPromises(spec, fallback, world, kinds).rewrites;
}

export function mechanicLeft(spec: Spec, world: BuiltWorld | undefined = shippedWorld(spec)): Issue[] {
  return mechanicPromiseHits(spec, world).map((h) => {
    const m = mechanicMessage(h);
    return { code: "text.promise_unkept", severity: "warn", path: h.path, message: m.message, hint: m.hint };
  });
}
