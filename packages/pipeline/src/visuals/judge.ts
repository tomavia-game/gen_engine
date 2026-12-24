/**
 * The judge of kind for a generated base sprite (stream B; docs/PIPELINE.md, "The visual plan").
 *
 * A library pick is judged by ONE judge of kind: the picker's (assets/kind.ts `kindOf`, `fitsKind`,
 * `mismatchReason`), which visuals/kind.ts `wrongKindBy` asks first. A generated image has no name, tags or
 * roles, so nothing used to judge whether the image model drew what was asked. This file gives it the words:
 *
 *   1. the small vision model (the role the visual check uses) describes the picture in the picker's own
 *      vocabulary, schema-constrained (`spriteLookSchema`: how many figures, a body class, a species from
 *      figure.ts, a sex and an age, a kind of object from kind.ts, which limbs it shows). It is NOT told what
 *      the slot asked for, so it cannot agree to please; nothing it says is free text, and nothing reaches the player.
 *   2. that description becomes an asset as the library would catalogue it (`seenAsset`), and the same judge
 *      the plan uses on library picks (`wrongKindBy`, the picker first) says whether it is the kind the slot asks for;
 *   3. two rules the picker has no use for on library art, because library art is catalogued by what it is:
 *      an object (a pot, a bottle, a sword) drawn with arms or legs its look does not name, and an empty
 *      picture or several things where the slot is one body.
 *
 * One call per generated image, run as each image arrives (images stay concurrent). Its cost is metered like any
 * call; `JUDGE_HOLD_USD` is held with the picture's from the moment the image is taken (resolve.ts `takeHold`), so
 * the dollar cap never leaves a made picture without room for its judge.
 *
 * A picture is judged when the judge can run. When it cannot (too little time, the call failed or timed out, or its
 * answer does not fit the schema; no room under the cap only for a caller that did not hold its cost) the image is
 * KEPT if the mechanical checks passed (imageCheck.ts `checkBaseSprite`) and the record says "not judged" with the
 * reason class (`JudgeSkip`; `unjudgedLine` reports them per job). Why keep it: the slot only reaches the image
 * model because the plan already found its
 * library pick wrong, poor or missing, so dropping a paid image for want of a second opinion leaves a known-bad
 * pick in place and wastes the money; the image model was asked for exactly the slot's look, and the mechanical
 * checks have already refused an empty picture, an opaque backdrop and two figures for one.
 */
import { errorClass, errorReason } from "../providers/router";
import type { Asset, GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import type { SlotNeed } from "../assets/slots";
import { S, validate, type Infer } from "../schema/builder";
import { SPECIES_KINDS, WILD, figureOf } from "../assets/figure";
import { PEOPLE_KINDS, THING_KINDS, kindOf, peopleWord, thingWord } from "../assets/kind";
import { kindContext, wrongKindBy } from "./kind";

/** The most one judge call can cost (a small model reading one sprite, about 3,000 tokens in and 300 out), held while it runs. */
export const JUDGE_HOLD_USD = 0.002;

export const spriteLookSchema = () =>
  S.obj({
    figures: S.en(["one", "several", "none"], "how many separate things the picture shows"),
    body: S.en(["person", "animal", "monster", "machine", "spirit", "plant", "object", "vehicle"], "what the main thing is"),
    species: S.en([...SPECIES_KINDS, "none"], "for an animal, monster, machine or spirit: which; none for a person or an object"),
    sex: S.en(["woman", "man", "unclear"], "for a person: woman or man; unclear otherwise"),
    age: S.en(["child", "adult", "unclear"], "for a person: child or adult"),
    object: S.en([...THING_KINDS, "other", "none"], "the kind of object it is, or the object a creature's body is made as (a living teapot: pot); none for a person or an animal. Never what it holds"),
    limbs: S.en(["none", "arms", "legs", "arms and legs"], "the arms or legs the thing itself has"),
    trade: S.en([...PEOPLE_KINDS, "none"], "for a person: police (a police uniform or badge), criminal (a gangster or thug), or none"),
  });
export type SpriteLook = Infer<ReturnType<typeof spriteLookSchema>>;

export const SPRITE_JUDGE_SYSTEM = `You catalogue game sprites. Describe only what the picture shows, in the fixed vocabulary of the schema: how many separate things there are, what the main thing is, its species or kind of object, and which limbs it has. Do not guess what it was meant to be. If it is a person, say woman, man or unclear, child or adult, and whether they look like police or a criminal. Object is what the thing is, not what it holds.`;

/** The words a library entry for this picture would carry (name, tags, roles), so the picker can judge it like any asset. */
export function seenAsset(look: SpriteLook, need: Pick<SlotNeed, "key" | "kind">): Asset {
  const name: string[] = [];
  const tags: string[] = [];
  const roles: string[] = [];
  const sp = look.species !== "none" ? look.species : undefined;
  if (look.body === "person") (name.push("person"), roles.push("humanoid"));
  else if (look.body === "animal") (name.push(sp ?? "animal"), roles.push("animal", "creature"));
  else if (look.body === "monster") (name.push(sp ?? "monster"), roles.push("creature"));
  else if (look.body === "machine") (name.push(sp ?? "machine"), roles.push("construct"));
  else if (look.body === "spirit") (name.push(sp ?? "spirit"), roles.push("spirit"));
  else if (look.body === "plant") name.push(sp ?? "plant");
  else if (look.body === "vehicle") (name.push("vehicle"), roles.push("vehicle"));
  const thing = thingWord(look.object);
  if (thing) name.push(thing);
  const trade = look.body === "person" ? peopleWord(look.trade) : undefined;
  if (trade) (name.splice(name.indexOf("person"), 1, trade), roles.push(look.trade === "police" ? "police" : "criminal"));
  if (look.body === "person" && look.sex !== "unclear") name.push(look.sex);
  if (look.body === "person" && look.age !== "unclear") tags.push(look.age);
  if (look.limbs !== "none") tags.push(...look.limbs.split(" and "));
  const words = name.length ? name : ["thing"];
  return {
    id: `seen:${need.key}`, name: words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" "), kind: need.kind as Asset["kind"], desc: "",
    tags, roles, biomes: [], hue: 0, tiles: 1, file: "", w: 0, h: 0, frames: {}, source: { model: "judge", sheet: "", batch: "" },
  } as unknown as Asset;
}

/** Limb words a look may name ("a walking teapot on stubby legs"): then limbs are asked for. */
const LIMB_WORDS = /\b(arms?|legs?|legged|hands?|feet|foot|limbs?|walking|claws?|paws?|tentacles?)\b/i;
/** Look words of things that come as several (a swarm of bees, a pair of boots, a pile of coins). */
const MANY_WORDS = /\b(swarm|flock|pack|pair|pile|stack|heap|herd|horde|group|cluster|bunch|cloud of|coins|several|twins?)\b/i;

/** Whether one figure is what the slot asks for (a person, an enemy, a boss, an animal), not several pieces. */
export const oneBody = (need: Pick<SlotNeed, "key" | "text">): boolean =>
  ["player", "npc", "boss", "enemy", "ped", "creature"].includes(need.key.split(":")[0]!) && !MANY_WORDS.test(need.text);

/** The judge's verdict on a description: a reason in the judge's words, or undefined when it is the kind asked for. */
export function judgeLook(spec: GameSpec, need: SlotNeed, look: SpriteLook): string | undefined {
  if (look.figures === "none") return "the picture shows nothing";
  if (look.figures === "several" && oneBody(need)) return "the picture shows several things where the slot is one figure";
  const name = need.key.startsWith("item:") ? spec.items.find((i) => `item:${i.id}` === need.key)?.name ?? "" : need.key.startsWith("weapon:") ? spec.weapons.find((w) => `weapon:${w.id}` === need.key)?.name ?? "" : "";
  const seen = seenAsset(look, need);
  // The description named no body and no kind of object the vocabulary has (object "other"): the judge has seen
  // something it has no word for, which is no evidence that it is the wrong kind (round C: a heart-shaped shell
  // was thrown away as "a shell drawn by Thing"). Only the limb rule below still speaks.
  const unnamed = seen.name === "Thing" || (["animal", "monster"].includes(look.body) && WILD.has(figureOf(need.text).species ?? ""));
  const wrong = unnamed ? undefined : wrongKindBy(need, seen, kindContext(spec), name);
  // Law, setting and one look read catalogue roles and tags a description does not carry: only the kind counts here.
  if (wrong && (wrong.by === "picker" || wrong.by === "lexicon")) return wrong.why;
  // An object (the picker reads a kind of thing and no body) drawn with arms or legs its look does not name: the
  // legless inkpot that grew hands and walking legs.
  const k = kindOf(need);
  if (k && k.groups.length && !k.figure?.species && look.limbs !== "none" && !LIMB_WORDS.test(need.text)) return `${k.label} drawn with ${look.limbs} it does not have`;
  return undefined;
}

/** Why the judge could not run on a picture, by class, for the operator's end-of-job line (`unjudgedLine`). */
export type JudgeSkip = "error" | "timeout" | "schema" | "no_budget" | "no_time";

export type JudgeVerdict = { ok: true; judged: "passed" } | { ok: true; judged: "not_judged"; why: string; cause: JudgeSkip } | { ok: false; rejected: string };

/**
 * Judge one generated sprite (the processed file). `room` says whether the dollar cap has room for the call;
 * with `held` the caller already holds the judge's cost (AssetJob.takeImage holds it with the picture's), so the
 * call is not held twice.
 */
export async function judgeSprite(run: Run, spec: GameSpec, need: SlotNeed, file: Uint8Array, room: () => boolean, opts: { held?: boolean } = {}): Promise<JudgeVerdict> {
  if (!opts.held && !room()) return { ok: true, judged: "not_judged", why: "the dollar cap left no room for the judge's call", cause: "no_budget" };
  if (!run.deadline.has(15_000)) return { ok: true, judged: "not_judged", why: "too little time left for the judge's call", cause: "no_time" };
  const { imageType } = await import("./stateImages");
  const mediaType = imageType(file);
  if (!mediaType) return { ok: true, judged: "not_judged", why: "the sprite file is no image the judge can read", cause: "error" };
  const release = opts.held ? () => {} : run.meter.reserve(JUDGE_HOLD_USD);
  let look: SpriteLook;
  try {
    look = await run.models.vision<SpriteLook>({
      role: "small", label: `judge:${need.key}`, system: SPRITE_JUDGE_SYSTEM, user: "Describe this sprite.",
      images: [{ mediaType, base64: Buffer.from(file).toString("base64") }], schema: spriteLookSchema().json, schemaName: "sprite_look",
      effort: "low", maxTokens: 400, timeoutMs: run.deadline.callTimeout(20_000), noRetry: true,
    });
  } catch (err) {
    const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError" || /timed out/i.test(err.message));
    // What failed, as the provider put it (router.ts `errorReason`: status, error type, a scrubbed first line; never
    // a key, the prompt or the picture), so the log line and the job's record tell a refusal from a rate limit (#242).
    const r = errorReason(err);
    const said = [errorClass(err), ...(r.status !== undefined && !errorClass(err).includes(String(r.status)) ? [`status ${r.status}`] : []), ...(r.type ? [r.type] : [])].join(", ");
    return { ok: true, judged: "not_judged", why: `the judge's call failed (${said}${r.reason ? `: ${r.reason}` : ""})`, cause: timeout ? "timeout" : "error" };
  } finally {
    release();
  }
  if (validate(look, spriteLookSchema().json).length) return { ok: true, judged: "not_judged", why: "the judge's answer did not fit its vocabulary", cause: "schema" };
  const why = judgeLook(spec, need, look);
  return why ? { ok: false, rejected: `rejected by the judge of kind: ${why}` } : { ok: true, judged: "passed" };
}

const SKIP_WORDS: Record<JudgeSkip, string> = { error: "error", timeout: "timeout", schema: "schema", no_budget: "no budget", no_time: "no time" };

/**
 * The operator's line when a job kept pictures the judge could not run on: the count and each reason class once,
 * with its count. Undefined when every made picture was judged. An outage of the vision model shows as a run of
 * these lines in the worker's log.
 */
export function unjudgedLine(causes: readonly JudgeSkip[]): string | undefined {
  if (!causes.length) return undefined;
  const n = new Map<JudgeSkip, number>();
  for (const c of causes) n.set(c, (n.get(c) ?? 0) + 1);
  return `[judge] ${causes.length} generated ${causes.length === 1 ? "picture" : "pictures"} kept on the measured checks alone, not judged: ${[...n].map(([c, k]) => `${SKIP_WORDS[c]} ${k}`).join(", ")}`;
}
