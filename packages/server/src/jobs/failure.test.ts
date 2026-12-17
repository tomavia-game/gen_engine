import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { classifyFailure, creatorReason, fitReason, isPaceStop, PACE_STOP_CODE, UNPROVEN_MESSAGE } from "./failure";
import { PublishError } from "../publish";

const named = (name: string, message = "secret prompt text and sk-key", extra: Record<string, unknown> = {}) => Object.assign(new Error(message), { name }, extra);

describe("classifyFailure", () => {
  it("names the stage, the class and the seconds, and never copies a message", () => {
    const f = classifyFailure(named("TimeoutError"), "skeleton", 1_000, 584_000);
    expect(f).toEqual({ stage: "skeleton", kind: "timeout", error: "TimeoutError", seconds: 583 });
    expect(JSON.stringify(f)).not.toContain("secret");
  });

  it("an unproven game carries its blocking issue codes, most frequent first", () => {
    const err = named("PipelineError", "We could not make this one work.", { detail: { issues: ["playtest.stuck quests[2]: the bot got stuck at Tick Street", "softlock regions[1]: no way back", "playtest.stuck quests[3]: stuck again", "ref.missing npcs[0].dialogue: none"] } });
    const f = classifyFailure(err, "repair", 0, 90_000);
    expect(f).toMatchObject({ stage: "repair", kind: "unproven", codes: ["playtest.stuck", "ref.missing"], seconds: 90 });
    expect(JSON.stringify(f)).not.toContain("Tick Street");
  });

  it("classifies refusals, model failures with a status, storage and the rest", () => {
    expect(classifyFailure(named("RefusalError"), "brief", 0, 0).kind).toBe("refused");
    expect(classifyFailure(named("PipelineError", "This idea can't be made into a game here."), "brief", 0, 0).kind).toBe("refused");
    expect(classifyFailure(named("PipelineError", "The game designer ran out of time. Please try again."), "skeleton", 0, 0).kind).toBe("timeout");
    expect(classifyFailure(named("APIError", "x", { status: 529 }), "fill", 0, 0)).toMatchObject({ kind: "model", status: 529 });
    expect(classifyFailure(named("SchemaRejectedError"), "fill", 0, 0).kind).toBe("model");
    expect(classifyFailure(new PublishError("contended", "x"), "publish", 0, 0).kind).toBe("storage");
    expect(classifyFailure(new TypeError("x is undefined"), "assets", 0, 0)).toMatchObject({ kind: "internal", error: "TypeError" });
    expect(classifyFailure("a string", "assets", 0, 0)).toMatchObject({ kind: "internal", error: "Error" });
    expect(classifyFailure(named("weird name; DROP"), "assets", 0, 0).error).toBe("Error");
    // A class name the server does not know is not copied, even a harmless-looking one.
    expect(classifyFailure(named("TheCreatorsPromptAsAClassName"), "assets", 0, 0).error).toBe("Error");
  });

  it("passes on the engine's own sentence for a failure it can explain, and nothing else", () => {
    const reason = "We could not make the jumps and climbs in Pendulum Hall playable, so we stopped instead of giving you a single Clock Face. Try again, or ask for a shorter or easier game.";
    const err = named("PipelineError", "x", { detail: { code: "structure.core_lost", reason: `${reason}\n`, issues: ["structure.core_lost regions: the core was lost"] } });
    expect(creatorReason(err)).toBe(reason);
    expect(classifyFailure(err, "repair", 0, 0)).toMatchObject({ kind: "unproven", codes: ["structure.core_lost"] });
    // An unknown code, another error class, a missing or tiny reason: the general sentence stands.
    expect(creatorReason(named("PipelineError", "x", { detail: { code: "something.else", reason } }))).toBeUndefined();
    expect(creatorReason(named("TypeError", "x", { detail: { code: "structure.core_lost", reason } }))).toBeUndefined();
    expect(creatorReason(named("PipelineError", "x", { detail: { code: "structure.core_lost", reason: "no" } }))).toBeUndefined();
    expect(creatorReason(named("PipelineError", "x", { detail: { code: "structure.core_lost", reason: "y".repeat(900) } }))!.length).toBe(400);
  });

  it("a reason too long for the line keeps whole sentences and the advice; it is never cut mid-sentence (issue #278)", () => {
    // What the creator of lagoon-cup read in round D ended "...a game that cannot Try again, or ask for a smaller world".
    const first = 'We could not make "The Lagoon Cup" (its step "Race from Cup Buoy to Sandbar Light, 6 rings" can never be done), "Crane Row Run" (the test player could not finish "Drive the Swift Gull to Crane Row") and "Copper Dash" (the test player could not find the way to Clocktower Steps) playable, so we stopped instead of publishing a game that cannot be finished.';
    const told = creatorReason(named("PipelineError", "x", { detail: { code: "open.unproven", reason: first } }))!;
    expect(told.length).toBeLessThanOrEqual(400);
    expect(told).not.toMatch(/cannot Try again/);
    expect(told.endsWith(" Try again, or ask for a smaller world or a shorter story.")).toBe(true);
    // Two sentences of which only the first fits: the first is kept whole.
    const a = `We could not make "Crane Row Run" playable: the test player could not finish its drive. ${"The harbour was too wide for the test player to cross in the time the mission gives. ".repeat(6)}`.trim();
    expect(fitReason(a, 200)).toBe('We could not make "Crane Row Run" playable: the test player could not finish its drive. The harbour was too wide for the test player to cross in the time the mission gives.');
    expect(fitReason("Short and whole.", 200)).toBe("Short and whole.");
  });

  it("a job stopped because the writing model is too slow is told in the stop's own words (issue #267)", () => {
    const reason = "The writing model is running too slowly right now to finish a game in time, so we stopped before spending more. Please try again later, or switch off SubQ Savant to use the usual models.";
    const err = named("PipelineError", reason, { detail: { code: PACE_STOP_CODE, reason } });
    expect(isPaceStop(err)).toBe(true);
    expect(creatorReason(err)).toBe(reason);
    // Out of time, not a crash: the study's job was classed "internal" and showed "Something went wrong".
    expect(classifyFailure(err, "brief", 0, 91_000)).toEqual({ stage: "brief", kind: "timeout", error: "PipelineError", seconds: 91 });
    expect(isPaceStop(named("PipelineError", reason))).toBe(false);
    expect(isPaceStop(named("Error", reason, { detail: { code: PACE_STOP_CODE } }))).toBe(false);
  });

  it("passes on the open-world ladder's sentence too: which missions the test player could not finish", () => {
    const reason = 'We could not make "The Night Ferry" playable: the test player could not find the way to Gull Pier, so we stopped instead of publishing a game that cannot be finished.';
    // The shape the open-world ladder throws (pipeline stages/repair.ts): a line per unproven mission, then the blocking issues.
    const err = named("PipelineError", reason, {
      detail: { code: "open.unproven", reason, issues: ["unproven mission q_ferry", "playtest.open_mission_route quests[2].stages[1]: no way found"] },
    });
    // What to try is added, since the open-world sentence stops at what could not be made (issue #171).
    expect(creatorReason(err)).toBe(`${reason} Try again, or ask for a smaller world or a shorter story.`);
    // A long sentence is cut, the advice never is; a sentence that already says what to try is left as it is.
    const long = creatorReason(named("PipelineError", "x", { detail: { code: "open.unproven", reason: `We could not make ${"a very long mission title ".repeat(30)}playable.` } }))!;
    expect(long.length).toBeLessThanOrEqual(400);
    // One sentence longer than the room: its words up to the room, then "...", never half a word (#278).
    expect(long).toMatch(/ [a-z]+\.\.\. Try again, or ask for a smaller world or a shorter story\.$/);
    const kept = long.slice(0, long.indexOf("..."));
    expect(`We could not make ${"a very long mission title ".repeat(30)}playable.`.startsWith(`${kept} `)).toBe(true);
    expect(creatorReason(named("PipelineError", "x", { detail: { code: "open.unproven", reason: `${reason} Try a smaller map.` } }))).toBe(`${reason} Try a smaller map.`);
    // The job's failure names codes only: the mission's id on the first line is not a code and is not copied.
    const failure = classifyFailure(err, "repair", 0, 0);
    expect(failure).toMatchObject({ kind: "unproven", codes: ["playtest.open_mission_route"] });
    expect(JSON.stringify(failure)).not.toContain("q_ferry");
  });
});

describe("a stored failed job of the study, read again (issue #171)", () => {
  // Round B's sky-shepherd: an open world that could not be proved, told only "Something went wrong".
  const stored = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14-b/data/sky-shepherd/job.json", import.meta.url), "utf8"));
  const job = (stored.job ?? stored) as { error: string; failure: { kind: string; codes: string[]; told?: boolean } };

  it("is what the issue says: an unproven open world with the general sentence and no reason told", () => {
    expect(job.failure).toMatchObject({ kind: "unproven" });
    expect(job.failure.told).toBeUndefined();
    expect(job.error).toMatch(/^Something went wrong/);
  });

  it("the same failure today: the open-world ladder's error carries its sentence, and the creator reads it with what to try", () => {
    const reason = 'We could not make "The Last Island" playable: the test player could not find the way to Storm Peak, so we stopped instead of publishing a game that cannot be finished.';
    const err = Object.assign(new Error(reason), { name: "PipelineError", detail: { code: "open.unproven", reason, issues: job.failure.codes.map((c) => `${c} quests[0]: x`) } });
    expect(classifyFailure(err, "assets", 0, 0)).toMatchObject({ kind: "unproven", codes: [...job.failure.codes].sort() });
    const told = creatorReason(err)!;
    expect(told.startsWith(reason)).toBe(true);
    expect(told).toMatch(/Try again, or ask for a smaller world or a shorter story\.$/);
    expect(told).not.toMatch(/Something went wrong/);
  });

  it("and an unproven failure with no sentence of the engine's own still says so and what to try", () => {
    expect(UNPROVEN_MESSAGE).toMatch(/^We could not make this game playable/);
    expect(UNPROVEN_MESSAGE).toMatch(/Try again, or ask for a shorter or simpler game\.$/);
    expect(UNPROVEN_MESSAGE).not.toMatch(/Something went wrong|average player|people/);
  });
});

