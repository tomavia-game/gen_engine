import { ENDING_TALLY, type Cond, type Ending, type GameSpec, type Shape, type TallyId } from "@gen/spec";
import type { Concept } from "../../idea/concept";
import type { IdeaParts } from "../../idea/parts";
import { clip, slug, uniqueSlug } from "../../util/text";
import type { Ctx } from "../logic";
import type { Fix, IdeaWorld } from "./types";

type Raw = NonNullable<IdeaParts["endings"]>[number];

export interface EndingFacts {
  shape?: Shape | undefined;
  power: boolean;
  scars: readonly string[];
  memory: readonly string[];
}

export function tallyMoves(tally: string, f: EndingFacts, w: Pick<IdeaWorld, "npcs" | "regions">): boolean {
  if (tally === "clues" || tally === "right") return f.shape?.kind === "case";
  if (tally === "built") return f.shape?.kind === "hold";
  if (tally === "saved" || tally === "lost") return f.shape?.kind === "clock";
  if (tally === "alarms") return f.shape?.kind === "heist";
  if (tally === "powers") return f.power;
  if (tally === "helped" || tally === "harmed") return f.memory.length > 0;
  if (tally === "secrets") return w.regions.some((r) => r.beats.some((b) => b.beat === "secret"));
  return Object.hasOwn(ENDING_TALLY, tally);
}

function condition(e: Raw, f: EndingFacts, w: IdeaWorld, ctx: Ctx): Cond | null {
  const not = e.side === "few";
  if (e.when === "choice") {
    const flag = slug(e.ref, "");
    const known = [...ctx.flagsSet].find((x) => x === flag) ?? [...ctx.flagsSet].find((x) => !!flag && (x.includes(flag) || flag.includes(x)));
    return known ? { test: "flag", ref: known, op: "is", n: 0 } : null;
  }
  if (e.when === "scarred") {
    const id = ctx.t.scar.resolve(e.ref);
    return f.scars.includes(id) ? { test: "scarred", ref: id, op: not ? "not" : "is", n: 0 } : null;
  }
  if (e.when === "liked_by" || e.when === "hated_by") {
    const npc = ctx.t.npc.resolve(e.ref);
    return f.memory.includes(npc) ? { test: "regard", ref: npc, op: e.when === "liked_by" ? "ge" : "le", n: e.when === "liked_by" ? 1 : -1 } : null;
  }
  if (!tallyMoves(e.when, f, w)) return null;
  return { test: "tally", ref: e.when, ...ENDING_TALLY[e.when as TallyId][not ? "few" : "many"] };
}

function fromConcept(c: Concept): Raw[] {
  return c.endings.map((e) => ({ title: e.title, tone: e.tone, text: e.what, when: e.when as Raw["when"], side: e.side, ref: "" }));
}

export function endingsOf(c: Concept, parts: IdeaParts, f: EndingFacts, w: IdeaWorld, ctx: Ctx, fix: Fix): GameSpec["endings"] {
  const raw = (parts.endings ?? []).length > 1 ? parts.endings! : fromConcept(c);
  if (raw.length < 2) return undefined;
  const used = new Set<string>();
  const seen = new Set<string>();
  const out: Ending[] = [];
  const plain = raw.find((e) => e.when === "otherwise") ?? raw[raw.length - 1]!;
  for (const e of raw) {
    if (e === plain || out.length >= 4 || !e.title || !e.text) continue;
    const cond = condition(e, f, w, ctx) ?? (!seen.has("deaths") ? { test: "tally" as const, ref: "deaths", ...ENDING_TALLY.deaths.few } : null);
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
