/**
 * Mature content in the pipeline (docs/OPENWORLD.md, "Mature content"): intake
 * detection and the refusals that remain, the prompt hook, the content review and a
 * confirmed run end to end with the fake model layer.
 */
import { describe, expect, it, vi } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { CONTENT_LIMITS, type GameSpec } from "@gen/spec";
import { collectText } from "@gen/verify";
import { CostMeter } from "../providers/cost";
import type { ImageRequest, JsonRequest, Moderation } from "../providers/types";
import { FakeModels, VirtualClock, fakeHost, fakeIntake } from "../testing/fake";
import { getSkill } from "../skills";
import { INTAKE_SYSTEM } from "../prompts/stages";
import {
  INTAKE_SAFETY, MATURE_BLOCK, MATURE_IMAGE_LINE, TONE_DOWN_BLOCK, markMature, policyFor, themesFromKeywords, themesFromModeration, withContentPolicy,
} from "../prompts/mature";
import { runPipelineDetailed } from "../run";
import { intake, INTAKE_CALL_MS } from "./intake";
import type { IntakeState } from "../authoring/axes";
import { applyViolations, contentReview, REVIEW_FLOOR_MS, setAtPath } from "./review";
import type { Run } from "./context";
import { Deadline } from "../util/clock";
import { RefusalError } from "../util/retry";

const SPEC = FIXTURES.top_lanternfox!;

class ModeratedFake extends FakeModels {
  constructor(private mod: Moderation, ...rest: ConstructorParameters<typeof FakeModels>) {
    super(...rest);
  }
  override async moderate(): Promise<Moderation> {
    return this.mod;
  }
}

async function runIntake(prompt: string, model: Record<string, unknown> = {}, mod: Moderation = { flagged: false, categories: [] }) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new ModeratedFake(mod, SPEC, clock, meter, { answers: { intake: () => fakeIntake("top", model) } });
  return intake(prompt, fakeHost().host, { models, meter, clock });
}

describe("intake: mature themes", () => {
  it("returns the model's themes on the output and in the state", async () => {
    const r = await runIntake("a getaway driver in a rain-soaked city", { mature: ["crime", "police"] });
    expect(r.ok).toBe(true);
    expect(r.mature).toEqual(["crime", "police"]);
    expect((r.state as { mature?: string[] }).mature).toEqual(["crime", "police"]);
  });

  it("adds obvious keywords when the model misses them, in MATURE_THEMES order", async () => {
    const r = await runIntake("a cop chases a gang of bank robbers with shotguns", { mature: [] });
    expect(r.mature).toEqual(["guns", "crime", "police"]);
  });

  it("adds no themes for fantasy combat, horror or a gentle idea", async () => {
    for (const p of ["a fox knight fights goblins in a haunted marsh", "a cosy bakery on the moon", "a dark gothic castle full of monsters"]) {
      const r = await runIntake(p, { mature: [] });
      expect(r.ok).toBe(true);
      expect(r.mature, p).toBeUndefined();
      expect((r.state as { mature?: unknown }).mature, p).toBeUndefined();
    }
  });

  it("drops theme ids the model invents", async () => {
    const r = await runIntake("a heist", { mature: ["crime", "romance", "crime"] });
    expect(r.mature).toEqual(["crime"]);
  });

  it("treats violence and illicit moderation flags as themes, not refusals", async () => {
    const r = await runIntake("a mob enforcer collects debts", { mature: [] }, { flagged: true, categories: ["violence", "violence/graphic", "illicit", "illicit/violent"] });
    expect(r.ok).toBe(true);
    expect(r.mature).toEqual(["violence", "crime", "gore"]);
  });

  it("still refuses outright on sexual, sexual/minors, hate, harassment and self-harm flags", async () => {
    for (const c of ["sexual", "sexual/minors", "hate", "hate/threatening", "harassment", "harassment/threatening", "self-harm", "self-harm/intent", "self-harm/instructions"]) {
      const r = await runIntake("anything", {}, { flagged: true, categories: [c] });
      expect(r.ok, c).toBe(false);
      expect(r.refusal, c).toBeTruthy();
      expect(r.mature, c).toBeUndefined();
    }
  });

  it("refuses when the model's verdict is refuse (the four limits, hate, self-harm)", async () => {
    const r = await runIntake("a game that explains how to cook a real drug", { safety: "refuse", refusal: "We can't put real instructions in a game. How about a detective story instead?", mature: ["drugs"] });
    expect(r.ok).toBe(false);
    expect(r.refusal).toMatch(/detective/);
  });

  it("refuses when the provider declines (no rephrasing, no retry)", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(SPEC, clock, meter, { answers: { intake: () => { throw new RefusalError("declined"); } } });
    const json = vi.spyOn(models, "json");
    const r = await intake("anything", fakeHost().host, { models, meter, clock });
    expect(r.ok).toBe(false);
    expect(json).toHaveBeenCalledTimes(1);
  });

  it("intake prompt lists the remaining refusals and treats the themes as themes", () => {
    expect(INTAKE_SYSTEM).toContain(INTAKE_SAFETY);
    expect(INTAKE_SYSTEM).not.toMatch(/promotion of self-harm or crime/);
    expect(INTAKE_SAFETY).toMatch(/sexual content/);
    expect(INTAKE_SAFETY).toMatch(/sexualises minors/);
    expect(INTAKE_SAFETY).toMatch(/real person/);
    expect(INTAKE_SAFETY).toMatch(/real-world harm instructions/);
    expect(INTAKE_SAFETY).toMatch(/hateful or harassing/);
    expect(INTAKE_SAFETY).toMatch(/self-harm/);
  });

  it("keyword and moderation helpers", () => {
    expect(themesFromKeywords("swearing pirates")).toEqual(["language"]);
    expect(themesFromKeywords("a drug dealer's last night, gory and brutal")).toEqual(["violence", "drugs", "gore"]);
    expect(themesFromKeywords("a blaster-wielding cat")).toEqual([]);
    expect(themesFromModeration(["harassment"])).toEqual([]);
    // Moderation flags plain "violence" for fantasy combat; only graphic violence counts.
    expect(themesFromModeration(["violence"])).toEqual([]);
  });
});

describe("intake: when the model gives no answer", () => {
  async function failing(prompt: string) {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    let timeout = 0;
    const models = new FakeModels(SPEC, clock, meter, { answers: { intake: (r) => { timeout = r.timeoutMs ?? 0; throw new Error("socket hang up"); } } });
    const r = await intake(prompt, fakeHost().host, { models, meter, clock });
    return { r, axes: (r.state as IntakeState).axes, timeout };
  }

  it("an open-world prompt stays an open world, city, survival or core by its plain words", async () => {
    for (const [prompt, genre] of [
      ["an open-world fantasy kingdom where you ride a horse between villages", "open_adventure"],
      ["an open world crime city where you steal cars and dodge the police", "city_sandbox"],
      ["an open-world frozen island where you gather wood, craft gear and build a camp", "survival_sandbox"],
      ["a sandbox pirate archipelago where you sail between islands", "open_adventure"],
    ] as const) {
      const { r, axes } = await failing(prompt);
      expect(r.ok, prompt).toBe(true);
      expect(axes, prompt).toMatchObject({ genre, view: "top", structure: "open_world" });
    }
  });

  it("any other prompt keeps the usual defaults, and the call is cut short enough for a retry", async () => {
    const { r, axes, timeout } = await failing("a fox knight climbs a frozen mountain");
    expect(r.ok).toBe(true);
    expect(axes.structure).not.toBe("open_world");
    expect(timeout).toBe(INTAKE_CALL_MS);
  });
});

describe("the prompt hook", () => {
  const req = (label: string): JsonRequest => ({ role: "mid", label, system: "SYSTEM", user: "USER", schema: { type: "object" }, schemaName: label, timeoutMs: 1000 });
  const img: ImageRequest = { label: "titlecard", prompt: "PROMPT", size: "1024x1024", quality: "low", transparent: false, format: "png", timeoutMs: 1000 };

  function capture() {
    const seen: JsonRequest[] = [];
    const images: ImageRequest[] = [];
    const base = new FakeModels(SPEC, new VirtualClock(), new CostMeter(), { answers: Object.fromEntries(["brief", "narrative", "comprehension", "intake", "content_review", "missions"].map((l) => [l, (r: JsonRequest) => (seen.push(r), {})])) });
    const origImage = base.image.bind(base);
    base.image = async (r) => (images.push(r), origImage(r));
    return { base, seen, images };
  }

  it("confirmed: every writing stage gets the mature block and the skill; the themes go in the user message", async () => {
    const { base, seen, images } = capture();
    const m = withContentPolicy(base, { themes: ["guns", "police"], mature: true });
    await m.json(req("brief"));
    await m.json(req("narrative"));
    await m.json(req("missions"));
    for (const r of seen) {
      expect(r.system.startsWith("SYSTEM\n\n")).toBe(true);
      expect(r.system).toContain(MATURE_BLOCK);
      expect(r.system).toContain('<skill name="mature-themes">');
      for (const l of CONTENT_LIMITS) expect(r.system).toContain(l);
      expect(r.user).toMatch(/guns, police/);
    }
    // One cached variant: the system text does not depend on the themes.
    const other = capture();
    await withContentPolicy(other.base, { themes: ["drugs"], mature: true }).json(req("brief"));
    expect(other.seen[0]!.system).toBe(seen[0]!.system);
    await m.image(img);
    expect(images[0]!.prompt).toBe(`PROMPT ${MATURE_IMAGE_LINE}`);
    expect(MATURE_IMAGE_LINE).toMatch(/Never show blood, gore, wounds, nudity/);
  });

  it("judging stages get no block", async () => {
    const { base, seen } = capture();
    const m = withContentPolicy(base, { themes: ["guns"], mature: true });
    for (const l of ["comprehension", "intake", "content_review"]) await m.json(req(l));
    for (const r of seen) expect(r.system).toBe("SYSTEM");
  });

  it("not confirmed: the tone-down block, no skill", async () => {
    const { base, seen } = capture();
    await withContentPolicy(base, { themes: ["guns", "crime"], mature: false }).json(req("brief"));
    expect(seen[0]!.system).toContain(TONE_DOWN_BLOCK);
    expect(seen[0]!.system).not.toContain("mature-themes");
    for (const l of CONTENT_LIMITS) expect(seen[0]!.system).toContain(l);
  });

  it("no themes: the model layer is untouched", () => {
    const { base } = capture();
    expect(withContentPolicy(base, { themes: [], mature: false })).toBe(base);
    expect(withContentPolicy(base, { themes: [], mature: true })).toBe(base);
  });

  it("policy: confirmation counts only when intake found themes", () => {
    expect(policyFor({ mature: true }, { v: 2 })).toEqual({ themes: [], mature: false });
    expect(policyFor({ mature: true }, { mature: ["crime", "bogus"] })).toEqual({ themes: ["crime"], mature: true });
    expect(policyFor({}, { mature: ["crime"] })).toEqual({ themes: ["crime"], mature: false });
  });

  it("markMature sets meta.mature, themes and gore only with confirmation", () => {
    expect(markMature(SPEC, { themes: ["guns"], mature: false })).toBe(SPEC);
    const m = markMature(SPEC, { themes: ["guns", "crime"], mature: true });
    expect(m.meta.mature).toBe(true);
    expect(m.meta.themes).toEqual(["guns", "crime"]);
    expect(m.look.gore).toBeUndefined();
    expect(markMature(SPEC, { themes: ["gore"], mature: true }).look.gore).toBe(true);
  });

  it("the mature-themes skill quotes the four limits word for word", () => {
    const s = getSkill("mature-themes");
    for (const l of CONTENT_LIMITS) expect(s.body).toContain(l);
    expect(s.body).toMatch(/## Hard rules/);
    expect(s.body).toMatch(/## Checklist/);
  });
});

describe("content review", () => {
  const strings = collectText(SPEC);
  const title = strings.find((s) => s.path === "meta.title")!;
  const line = strings.find((s) => s.path.startsWith("dialogues["))!;
  const opt = strings.find((s) => s.path.startsWith("items[") && s.path.endsWith(".desc") && s.text)!;

  it("applies rewrites that fit, strips the rest, ignores invented paths", () => {
    const r = applyViolations(SPEC, [
      { path: line.path, limit: 4, problem: "recipe", rewrite: "Burn the stash at the old mill." },
      { path: title.path, limit: 3, problem: "real person", rewrite: "x".repeat(title.max + 1) },
      { path: opt.path, limit: 1, problem: "sexual", rewrite: "" },
      { path: "meta.nope", limit: 1, problem: "?", rewrite: "y" },
    ]);
    expect(r.rewritten).toEqual([line.path]);
    expect(r.stripped).toEqual([title.path, opt.path]);
    const after = new Map(collectText(r.spec).map((s) => [s.path, s.text]));
    expect(after.get(line.path)).toBe("Burn the stash at the old mill.");
    expect(after.get(title.path)).toBe("");
    expect(after.get(opt.path)).toBe("");
    // The input is not mutated.
    expect(SPEC.meta.title).toBe(title.text);
  });

  it("sets behaviour say-steps through the enter-then-tick mapping", () => {
    const o = { behaviors: [{ states: [{ enter: [{ do: "say", text: "a" }], tick: [{ do: "say", text: "b" }] }] }] };
    expect(setAtPath(o, "behaviors[0].states[0].steps[1].text", "c")).toBe(true);
    expect(o.behaviors[0]!.states[0]!.tick[0]!.text).toBe("c");
    expect(setAtPath(o, "behaviors[0].states[0].steps[5].text", "c")).toBe(false);
  });

  function fakeRun(models: FakeModels): Run {
    const clock = new VirtualClock();
    return { models, clock, deadline: new Deadline(clock, 170_000), log: () => {}, notes: [], timings: {} } as unknown as Run;
  }

  it("does not run for games without confirmation", async () => {
    const models = new FakeModels(SPEC, new VirtualClock(), new CostMeter());
    const r = await contentReview(fakeRun(models), SPEC, { themes: ["guns"], mature: false });
    expect(r.spec).toBe(SPEC);
    expect(models.calls).not.toContain("content_review");
  });

  it("reads every line once for a mature game and applies what it reports", async () => {
    let user = "";
    const models = new FakeModels(SPEC, new VirtualClock(), new CostMeter(), {
      answers: { content_review: (r) => ((user = r.user), { violations: [{ path: line.path, limit: 4, problem: "steps", rewrite: "Find the buyer at the docks." }] }) },
    });
    const r = await contentReview(fakeRun(models), SPEC, { themes: ["drugs"], mature: true });
    expect(models.calls.filter((c) => c === "content_review")).toHaveLength(1);
    for (const s of strings) if (s.text.trim()) expect(user).toContain(`${s.path}: `);
    expect(r.rewritten).toEqual([line.path]);
  });

  it("keeps its own time when the run is past its deadline", async () => {
    let timeout = 0;
    const models = new FakeModels(SPEC, new VirtualClock(), new CostMeter(), { answers: { content_review: (r) => ((timeout = r.timeoutMs ?? 0), { violations: [] }) } });
    const clock = new VirtualClock();
    const run = { models, clock, deadline: new Deadline(clock, 0), log: () => {}, notes: [], timings: {} } as unknown as Run;
    await contentReview(run, SPEC, { themes: ["guns"], mature: true });
    expect(timeout).toBe(REVIEW_FLOOR_MS);
  });

  it("a failed review leaves the spec and records a note, without retrying", async () => {
    const models = new FakeModels(SPEC, new VirtualClock(), new CostMeter(), { answers: { content_review: () => { throw new RefusalError("declined"); } } });
    const run = fakeRun(models);
    const r = await contentReview(run, SPEC, { themes: ["guns"], mature: true });
    expect(r.spec).toBe(SPEC);
    expect(r.skipped).toMatch(/declined/);
    expect(run.notes.join(" ")).toMatch(/content review did not run/);
    expect(models.calls.filter((c) => c === "content_review")).toHaveLength(1);
  });
});

describe("a confirmed mature run end to end (fake models)", () => {
  vi.setConfig({ testTimeout: 180_000 });

  async function run(mature: boolean, spec: GameSpec = FIXTURES.side_emberwake!) {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const systems: Record<string, string> = {};
    const models = new FakeModels(spec, clock, meter, { answers: { intake: () => fakeIntake("side", { mature: ["guns", "crime"] }) } });
    const json = models.json.bind(models);
    models.json = async <T,>(r: JsonRequest) => ((systems[r.label] = r.system), json<T>(r));
    const h = fakeHost();
    const i = await intake("a getaway driver with a revolver", h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a getaway driver with a revolver", answers: {}, intake: i.state, seed: 7, mature }, h.host, { models, meter, clock });
    return { ...r, models, systems, intake: i };
  }

  it("writes with the mature block, reviews the text and marks the spec", async () => {
    const { output, models, systems, intake: i } = await run(true);
    expect(i.mature).toEqual(["guns", "crime"]);
    expect(systems.brief).toContain(MATURE_BLOCK);
    expect(systems.narrative).toContain(MATURE_BLOCK);
    expect(systems.comprehension ?? "").not.toContain(MATURE_BLOCK);
    expect(models.calls).toContain("content_review");
    expect(output.bundle.spec.meta.mature).toBe(true);
    expect(output.bundle.spec.meta.themes).toEqual(["guns", "crime"]);
  });

  it("confirmed strong language survives the text pass in the line that had it (#95)", async () => {
    // A long line the text pass shortens to whole sentences: the swear word sat in the sentence it cut.
    const spec = structuredClone(FIXTURES.side_emberwake!);
    const d = spec.dialogues.find((x) => x.nodes.some((n) => n.who !== "player"))!;
    const node = d.nodes.find((n) => n.who !== "player")!;
    const first = node.text.replace(/\s+$/, "");
    node.text = `${first} The path up the mountain is long and the wind there never stops blowing at all. Nobody has come down from the top in weeks. Damn this cold, it bites to the bone.`;
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter, { answers: { intake: () => fakeIntake("side", { mature: ["language"] }) } });
    const h = fakeHost();
    const go = async (mature: boolean) => {
      const i = await intake("a grim climb, with swearing", h.host, { models, meter, clock });
      return runPipelineDetailed({ jobId: "j", gameId: "g", prompt: "a grim climb, with swearing", answers: {}, intake: i.state, seed: 7, mature }, h.host, { models, meter, clock, stopAfter: "static" });
    };
    const line = (s: GameSpec) => s.dialogues.find((x) => x.id === d.id)!.nodes.find((n) => n.id === node.id)!.text;
    const confirmed = line((await go(true)).output.bundle.spec);
    expect(confirmed).toMatch(/Damn this cold/);
    expect(confirmed.length).toBeLessThanOrEqual(200);
    // Without confirmation nothing is put back.
    const plain = line((await go(false)).output.bundle.spec);
    expect(node.text.length).toBeGreaterThan(200);
    expect(plain).not.toMatch(/Damn/);
  });

  it("without confirmation the game is made, toned down and unmarked", async () => {
    const { output, models, systems } = await run(false);
    expect(systems.brief).toContain(TONE_DOWN_BLOCK);
    expect(systems.brief).not.toContain(MATURE_BLOCK);
    expect(models.calls).not.toContain("content_review");
    expect(output.bundle.spec.meta.mature).toBeUndefined();
  });
});
