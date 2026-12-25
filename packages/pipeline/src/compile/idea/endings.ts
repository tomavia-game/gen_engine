import { ENDING_TALLY, SHAPE_FLAG, caseOf, type Cond, type Ending, type GameSpec, type TallyId } from "@gen/spec";
import type { Concept } from "../../idea/concept";
import type { IdeaParts } from "../../idea/parts";
import { clip, slug, uniqueSlug } from "../../util/text";
import type { Ctx } from "../logic";
import { tallyMoves, type Counted, type Deciders } from "./moves";
import type { Fix } from "./types";

type Raw = NonNullable<IdeaParts["endings"]>[number];

const FELT = 1;

export function condition(e: Pick<Raw, "when" | "side" | "ref">, w: Counted, d: Deciders, ctx: Ctx): Cond | null {
  const not = e.side === "few";
  if (e.when === "choice" || e.when === "flag") {
    const flag = slug(e.ref, "");
    return flag ? { test: "flag", ref: flag, op: "is", n: 0 } : null;
  }
  if (e.when === "scarred") {
    const id = ctx.t.scar.resolve(e.ref);
    return d.scars.has(id) ? { test: "scarred", ref: id, op: not ? "not" : "is", n: 0 } : null;
  }
  if (e.when === "liked_by" || e.when === "hated_by") {
    const npc = ctx.t.npc.resolve(e.ref);
    const liked = e.when === "liked_by";
    return d.memory.has(npc) ? { test: "regard", ref: npc, op: liked ? "ge" : "le", n: liked ? FELT : -FELT } : null;
  }
  if (e.when === "otherwise" || !tallyMoves(e.when, w, d)) return null;
  return { test: "tally", ref: e.when, ...ENDING_TALLY[e.when as TallyId][not ? "few" : "many"] };
}

function fromConcept(c: Concept): Raw[] {
  return c.endings.map((e) => ({ title: e.title, tone: e.tone, text: e.what, when: e.when as Raw["when"], side: e.side, ref: "" }));
}

export function endingsOf(c: Concept, parts: IdeaParts, w: Counted, d: Deciders, ctx: Ctx, fix: Fix): GameSpec["endings"] {
  const raw = (parts.endings ?? []).length > 1 ? parts.endings! : fromConcept(c);
  if (raw.length < 2) return undefined;
  const used = new Set<string>();
  const seen = new Set<string>();
  const out: Ending[] = [];
  const plain = raw.find((e) => e.when === "otherwise") ?? raw[raw.length - 1]!;
  for (const e of raw) {
    if (e === plain || out.length >= 4 || !e.title || !e.text) continue;
    const cond = condition(e, w, d, ctx) ?? (!seen.has("deaths") ? { test: "tally" as const, ref: "deaths", ...ENDING_TALLY.deaths.few } : null);
    const key = cond ? `${cond.test}:${cond.ref}:${cond.op}` : "";
    if (!cond || seen.has(key)) {
      fix(`endings: nothing in the game decides "${e.title}"; left out`);
      continue;
    }
    if (cond.ref === "deaths" && e.when !== "deaths") {
      fix(`endings: "${e.title}" counted ${e.when}, which this game does not have; it now asks for few falls`);
      seen.add("deaths");
    }
    seen.add(key);
    out.push({ id: uniqueSlug(slug(e.title, `ending_${out.length + 1}`), used), title: clip(e.title, 50), text: clip(e.text, 240), if: [cond], tone: e.tone });
  }
  if (!out.length) return undefined;
  out.push({ id: uniqueSlug(slug(plain.title, "ending"), used), title: clip(plain.title || "The End", 50), text: clip(plain.text, 240), if: [], tone: plain.tone });
  return out;
}

export const readsVerdict = (e: Ending) => e.if.some((x) => (x.test === "flag" && /^case_(?:right|named_)/.test(x.ref)) || (x.test === "tally" && x.ref === "right"));
const verdict = (): Cond => ({ test: "flag", ref: SHAPE_FLAG.caseRight, op: "is", n: 0 });

export function judgeCase(spec: Pick<GameSpec, "shape" | "npcs" | "endings">, fix: Fix): void {
  const mystery = caseOf(spec);
  if (!mystery || spec.endings?.some(readsVerdict)) return;
  const who = spec.npcs.find((n) => n.id === mystery.culprit)?.name ?? "";
  if ((spec.endings?.length ?? 0) < 2) {
    spec.endings = [
      { id: "right_name", title: "The Right Name", text: clip(`You named ${who}, and it was true.`, 240), if: [verdict()], tone: "bright" },
      { id: "wrong_name", title: "The Wrong Name", text: clip(`You named somebody who did nothing. ${who} is still free.`, 240), if: [], tone: "dark" },
    ];
    return fix("endings: a case is judged by the name the player gives; one ending for the right name and one for a wrong one");
  }
  const judged = spec.endings!.slice(0, -1);
  const right = judged.find((e) => e.tone === "bright") ?? judged[0]!;
  right.if = [verdict()];
  fix(`endings: "${right.title}" now asks whether the player named the right person`);
}
