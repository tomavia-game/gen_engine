/**
 * Creating visuals with text models: eight briefs for art the engine draws in code, each answered as
 * one SVG through the pipeline's router (role mid, one JSON request with schema { svg }), then checked
 * and rendered in code. Claude, GPT and SubQ models answer the same request.
 */
import { CostMeter } from "@gen/pipeline";
import { timeProfile } from "@gen/pipeline/providers/router";
import { S } from "@gen/pipeline/schema/builder";
import type { Suite } from "../../suite";
import { replyCheck } from "../match/reply";
import { METRICS } from "./metrics";
import { BOX, BRIEFS, briefPalette, VECTOR_SYSTEM, vectorUser, type VectorBrief } from "./briefs";
import { measureSvg } from "./measure";

const LABEL = "vector";
export const vectorSchema = () => S.obj({ svg: S.str("one complete SVG document") });

/** The fake model of a dry run: a disc and a ring in the brief's first two colours. */
export function drySvg(b: VectorBrief): string {
  const [a = "#000000", c = "#ffffff"] = briefPalette(b);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}"><circle cx="64" cy="64" r="40" fill="${a}"/><circle cx="64" cy="64" r="20" fill="none" stroke="${c}" stroke-width="6"/></svg>`;
}

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

export const suite: Suite = {
  id: "vector",
  title: "Creating visuals with text models",
  about: "Eight small pieces of art the engine draws in code today (a crop stage, a held tool, a bed, a padlock beacon, a wreck marker, a minimap icon, a HUD emblem, a tree), each asked for as one SVG in a 128 pixel box with a small palette, then checked, rendered and measured in code.",
  subjectKind: "text",
  defaultReps: 3,
  seeds: [],
  items: BRIEFS.map((b) => ({ id: b.id, label: b.label, input: [VECTOR_SYSTEM, vectorUser(b), JSON.stringify(vectorSchema().json)].join("\n") })),
  metrics: METRICS,
  limits: [
    "Eight briefs with three repetitions each by default: a small sample of one kind of drawing.",
    "Validity, size and complexity are measured in code; complexity counts detail, not whether the drawing is good. How well it reads and fits the brief are judged columns.",
    "One request per brief with no repair round: the product would not get a second try either.",
  ],
  concurrency: () => 3,
  async run(ctx, item, rep) {
    const brief = BRIEFS.find((b) => b.id === item.id)!;
    const palette = briefPalette(brief);
    const meter = new CostMeter();
    const models = ctx.models(meter, { json: () => ({ svg: drySvg(brief) }) });
    const schema = vectorSchema().json;
    const t0 = ctx.now();
    let reply: { svg?: unknown } | undefined;
    let error: string | undefined;
    try {
      reply = await models.json<{ svg?: unknown }>({
        role: "mid", label: LABEL, system: VECTOR_SYSTEM, user: vectorUser(brief), schema, schemaName: "vector_svg",
        effort: "low", maxTokens: 12_000, timeoutMs: Math.round(120_000 * timeProfile(ctx.env).callScale),
      });
    } catch (err) {
      error = String((err as Error)?.message ?? err).slice(0, 400);
    }
    const genSeconds = r4((ctx.now() - t0) / 1000);
    const usd = meter.usd;
    const common = { genSeconds, dollars: Math.round(usd * 1e6) / 1e6 };
    const zero = { parses: 0, valid: 0, renders: 0, validRenders: 0, schemaValid: 0 };
    if (error || !reply) return { ok: false, usd, metrics: { ...common, ...zero }, error: `model failed: ${error ?? "no reply"}` };
    const check = replyCheck(meter, LABEL, reply, schema);
    if (typeof reply.svg !== "string" || !reply.svg.trim()) return { ok: false, usd, metrics: { ...common, ...zero }, error: "the reply has no svg text" };
    const svg = reply.svg;
    await ctx.saveRaw(`${item.id}-${rep}.svg`, svg);
    const m = await measureSvg(svg, palette);
    const sample = m.sample ? [await ctx.saveSample(`${item.id}-${rep}.webp`, m.sample)] : [];
    const ok = m.metrics.validRenders === 1;
    return {
      ok, usd,
      metrics: { ...common, ...m.metrics, schemaValid: check.schemaValid },
      ...(sample.length ? { samples: sample } : {}),
      excerpt: svg.length > 600 ? `${svg.slice(0, 600)}…` : svg,
      ...(ok ? {} : { error: `invalid SVG: ${m.problems.slice(0, 4).join("; ")}`.slice(0, 500) }),
    };
  },
};
