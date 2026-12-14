import { describe, expect, it } from "vitest";
import { classifyFailure, creatorReason } from "./failure";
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

  it("passes on the open-world ladder's sentence too: which missions the test player could not finish", () => {
    const reason = 'We could not make "The Night Ferry" playable: the test player could not find the way to Gull Pier, so we stopped instead of publishing a game that cannot be finished.';
    // The shape the open-world ladder throws (pipeline stages/repair.ts): a line per unproven mission, then the blocking issues.
    const err = named("PipelineError", reason, {
      detail: { code: "open.unproven", reason, issues: ["unproven mission q_ferry", "playtest.open_mission_route quests[2].stages[1]: no way found"] },
    });
    expect(creatorReason(err)).toBe(reason);
    // The job's failure names codes only: the mission's id on the first line is not a code and is not copied.
    const failure = classifyFailure(err, "repair", 0, 0);
    expect(failure).toMatchObject({ kind: "unproven", codes: ["playtest.open_mission_route"] });
    expect(JSON.stringify(failure)).not.toContain("q_ferry");
  });
});
