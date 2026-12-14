import { afterEach, describe, expect, it, vi } from "vitest";
import { REVISION_LIMITS, capChangeLines, type Job } from "@gen/spec";
import { ApiError } from "./api";
import { clearRunningRevision, getRunningRevision, saveRunningRevision } from "./creator";
import {
  charCount,
  creatorAreaShown,
  FORM_CLOSED_CODES,
  doneTitle,
  editsLeft,
  editsLeftText,
  editsTag,
  freshStartText,
  historyNewestFirst,
  historyOutcomeText,
  notCountedLine,
  USED_ONE,
  USES_ONE_EDIT,
  unchangedLine,
  notifyHelp,
  postErrorMessage,
  promptProblem,
  revisionInfoOrEmpty,
  revisionNotice,
  revisionOutcome,
  shouldNotify,
  whenText,
} from "./revise";

const job = (over: Partial<Job>): Pick<Job, "status" | "revision" | "error"> => ({ status: "running", revision: { gameId: "g", n: 1 }, ...over });

describe("revise panel: the count", () => {
  it("says how many edits are left in words", () => {
    expect(editsLeftText({ used: 0, limit: 3 })).toBe("3 of 3 edits left");
    expect(editsLeftText({ used: 2, limit: 3 })).toBe("1 of 3 edits left");
    expect(editsLeftText({ used: 3, limit: 3 })).toBe("You have used all 3 edits for this game.");
    expect(editsLeftText({ used: 5, limit: 3 })).toBe("You have used all 3 edits for this game.");
    expect(editsLeftText({ used: 0, limit: 1 })).toBe("1 of 1 edit left");
    expect(editsLeftText({ used: 1, limit: 1 })).toBe("You have used the 1 edit for this game.");
    expect(editsTag({ used: 1, limit: 3 })).toBe("2 left");
    expect(editsTag({ used: 3, limit: 3 })).toBe("none left");
    expect(editsLeft({ used: 4, limit: 3 })).toBe(0);
  });

  it("falls back to an empty count when the server sent none", () => {
    expect(revisionInfoOrEmpty(undefined)).toEqual({ used: 0, limit: REVISION_LIMITS.perGame, history: [] });
  });
});

describe("revise panel: the request box", () => {
  it("checks the request before it is sent", () => {
    expect(promptProblem("   ")).toMatch(/Write what you want to change/);
    expect(promptProblem("Make the boss easier")).toBeUndefined();
    expect(promptProblem("a".repeat(REVISION_LIMITS.promptChars))).toBeUndefined();
    expect(promptProblem("a".repeat(REVISION_LIMITS.promptChars + 3))).toMatch(/under 400 characters: you have 403/);
    expect(charCount("  hello ")).toBe(`5 / ${REVISION_LIMITS.promptChars}`);
  });

  it("shows the server's plain message for a refused request", () => {
    expect(postErrorMessage(new ApiError("You have used all 3 edits for this game.", 409, false, "revision_limit"))).toBe("You have used all 3 edits for this game.");
    expect(postErrorMessage(new ApiError("", 403, false))).toMatch(/Only the game's creator/);
    expect(postErrorMessage(new Error("boom"))).toMatch(/couldn't send/);
  });
});

describe("revise panel: how a revision ends", () => {
  it("is not over while running", () => {
    expect(revisionOutcome(job({}))).toBeUndefined();
    expect(revisionNotice(job({}))).toBeUndefined();
  });

  it("published: the changes and the version", () => {
    const n = revisionNotice(job({ status: "done", revision: { gameId: "g", n: 1, outcome: "published", version: 2, changes: ["The boss is easier.", "The boss is easier.", " "] } }));
    expect(n).toEqual({ published: true, title: "Your edit is done.", changes: ["The boss is easier."], suggestions: [], unchanged: false, counted: true, version: 2 });
    // A done job with no outcome is published (the contract's only done outcome).
    expect(revisionOutcome(job({ status: "done", revision: { gameId: "g", n: 1 } }))).toBe("published");
  });

  it("anything else: the reason, suggestions, and the game unchanged", () => {
    const n = revisionNotice(
      job({ status: "failed", error: "We can't make racing games.", revision: { gameId: "g", n: 1, outcome: "unsupported", suggestions: ["Make the boss easier"] } }),
    );
    expect(n).toMatchObject({ published: false, title: "Your edit could not be made.", reason: "We can't make racing games.", suggestions: ["Make the boss easier"], unchanged: true });
    // Without a server reason each outcome still says something plain.
    for (const outcome of ["unchanged", "unproven", "failed", "refused", "unsupported"] as const) {
      expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome } }))?.reason).toBeTruthy();
    }
    expect(revisionOutcome(job({ status: "failed", revision: { gameId: "g", n: 1 } }))).toBe("failed");
  });

  it("says whether it used one of the edits (design-review-1 ruling 17)", () => {
    expect(USED_ONE).toBe("That used one of your edits. Your game is unchanged.");

    for (const outcome of ["unproven", "unchanged"] as const) {
      expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome } }))).toMatchObject({ counted: true, countLine: USED_ONE });
    }
    for (const outcome of ["failed", "unsupported", "refused"] as const) {
      expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome } }))?.counted).toBe(false);
    }
    // Code review 5, finding 1: the job's own answer wins. A refusal after the rewrite and the playtests used one;
    // an unproven ending caused by a fault the game already had did not.
    const late = revisionNotice(job({ status: "failed", error: "The new version would have text that breaks the content rules. Your game is unchanged.", revision: { gameId: "g", n: 1, outcome: "refused", counted: true } }))!;
    expect(late).toMatchObject({ counted: true, countLine: USED_ONE, reason: "The new version would have text that breaks the content rules." });
    expect(unchangedLine(late)).toBe(USED_ONE);
    expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome: "unsupported", counted: true } }))?.countLine).toBe(USED_ONE);
    expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome: "unproven", counted: false } }))?.counted).toBe(false);
    // "Your game is unchanged." is said once: the server's reason loses it, the count line carries it.
    const u = revisionNotice(job({ status: "failed", error: "We couldn't make that change and keep the game playable. Your game is unchanged.", revision: { gameId: "g", n: 1, outcome: "unproven" } }))!;
    expect(u.reason).toBe("We couldn't make that change and keep the game playable.");
    expect(unchangedLine(u)).toBe(USED_ONE);
    const f = revisionNotice(job({ status: "failed", error: "The engine can't make that change yet. Your game is unchanged.", revision: { gameId: "g", n: 1, outcome: "unsupported" } }))!;
    expect(`${f.reason} ${unchangedLine(f)}`).toBe("The engine can't make that change yet. Your game is unchanged. That edit was not counted: we could not do that kind of change.");
    // The lead's wording, one reason per way an edit is not counted.
    const end = (outcome: "unsupported" | "refused" | "failed", superseded = false) =>
      notCountedLine({ revision: { gameId: "g", n: 1, outcome, ...(superseded ? { superseded: true } : {}) } }, outcome);
    expect(end("unsupported")).toBe("That edit was not counted: we could not do that kind of change.");
    expect(end("refused")).toBe("That edit was not counted: it was turned away by the content rules.");
    expect(end("failed")).toBe("That edit was not counted: something went wrong on our side.");
    expect(end("failed", true)).toBe("That edit was not counted: the game was changed somewhere else meanwhile.");
  });
});

describe("revise panel: what is said before sending", () => {
  it("says an edit is used, from the shared limit", () => {
    expect(USES_ONE_EDIT).toBe(`This uses one of your ${REVISION_LIMITS.perGame} edits.`);
    expect(USES_ONE_EDIT).toBe("This uses one of your 3 edits.");
  });

  it("warns about saved progress only for open worlds, which keep saves", () => {
    expect(freshStartText(true)).toMatch(/saved progress in this game starts over with the new version/);
    expect(freshStartText(false)).not.toMatch(/save|progress|starts over/i);
  });
});

describe("revise panel: title and notification", () => {
  it("marks the tab title until the edit is seen, without stacking", () => {
    expect(doneTitle("Emberwake", true)).toBe("Edit done · Emberwake");
    expect(doneTitle("Edit done · Emberwake", true)).toBe("Edit done · Emberwake");
    expect(doneTitle("Edit done · Emberwake", false)).toBe("Emberwake");
    expect(doneTitle("Emberwake", false)).toBe("Emberwake");
  });

  it("notifies only when asked, granted and not already looking", () => {
    const base = { asked: true, permission: "granted" as const, hidden: false, drawerOpen: false };
    expect(shouldNotify(base)).toBe(true);
    expect(shouldNotify({ ...base, drawerOpen: true })).toBe(false);
    expect(shouldNotify({ ...base, drawerOpen: true, hidden: true })).toBe(true);
    expect(shouldNotify({ ...base, asked: false })).toBe(false);
    expect(shouldNotify({ ...base, permission: "denied" })).toBe(false);
    expect(shouldNotify({ ...base, permission: "unsupported" })).toBe(false);
    expect(notifyHelp("granted")).toBeUndefined();
    expect(notifyHelp("default")).toBeUndefined();
    expect(notifyHelp("denied")).toMatch(/blocked/);
    expect(notifyHelp("unsupported")).toMatch(/can't show notifications/);
  });
});

describe("revise panel: history", () => {
  it("says how each counted edit ended; an entry without an outcome was published", () => {
    expect(historyOutcomeText({ version: 3 })).toBe("Made version 3.");
    // An old private draft: the edit changed it, nothing went to the gallery.
    expect(historyOutcomeText({ version: 0, outcome: "published" })).toBe("Changed your private draft. It is not in the gallery.");
    expect(revisionNotice({ status: "done", revision: { gameId: "g", n: 1, outcome: "published", version: 0, changes: [] } } as never)!.title).toMatch(/^Your edit is done\. Your draft was changed\. It is still private/);
    expect(historyOutcomeText({ version: 3, outcome: "published" })).toBe("Made version 3.");
    expect(historyOutcomeText({ version: 2, outcome: "unproven" })).toMatch(/^Not made: .*Your game is unchanged\.$/);
    expect(historyOutcomeText({ version: 2, outcome: "unchanged" })).toMatch(/^Nothing changed/);
  });

  it("lists counted edits newest first with a plain time", () => {
    const h = historyNewestFirst({
      history: [
        { n: 1, at: 1, prompt: "a", version: 2, changes: [] },
        { n: 2, at: 2, prompt: "b", version: 3, changes: [] },
      ],
    });
    expect(h.map((e) => e.n)).toEqual([2, 1]);
    expect(historyNewestFirst(undefined)).toEqual([]);
    const now = 10 * 86_400_000;
    expect(whenText(now - 20_000, now)).toBe("just now");
    expect(whenText(now - 60_000, now)).toBe("1 minute ago");
    expect(whenText(now - 5 * 60_000, now)).toBe("5 minutes ago");
    expect(whenText(now - 3 * 3_600_000, now)).toBe("3 hours ago");
    expect(whenText(now - 30 * 3_600_000, now)).toBe("yesterday");
    expect(whenText(now - 3 * 86_400_000, now)).toBe("3 days ago");
  });
});

describe("creator store: the running revision", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("remembers one running revision per game and forgets it by job", () => {
    const mem = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    });
    expect(getRunningRevision("g")).toBeUndefined();
    saveRunningRevision("g", { jobId: "j1", prompt: "Make the boss easier", notify: true, startedAt: 5 });
    saveRunningRevision("h", { jobId: "j2", prompt: "Rename Maro", notify: false, startedAt: 6 });
    expect(getRunningRevision("g")).toEqual({ jobId: "j1", prompt: "Make the boss easier", notify: true, startedAt: 5 });
    clearRunningRevision("g", "other");
    expect(getRunningRevision("g")?.jobId).toBe("j1");
    clearRunningRevision("g", "j1");
    expect(getRunningRevision("g")).toBeUndefined();
    expect(getRunningRevision("h")?.jobId).toBe("j2");
    clearRunningRevision("h");
    expect(mem.size).toBe(0);
  });

  it("keeps working when storage throws or holds junk", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => saveRunningRevision("g", { jobId: "j", prompt: "p", notify: false, startedAt: 0 })).not.toThrow();
    expect(getRunningRevision("g")).toBeUndefined();
    expect(() => clearRunningRevision("g")).not.toThrow();
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ g: { jobId: 4 } }), setItem: () => {}, removeItem: () => {} });
    expect(getRunningRevision("g")).toBeUndefined();
  });
});

describe("creator area: shown only when the server offers editing", () => {
  it("needs the edit token and the server's revisions (absent when REVISIONS=0)", () => {
    const info = { used: 0, limit: 3, history: [] };
    expect(creatorAreaShown("tok", info)).toBe(true);
    expect(creatorAreaShown("tok", undefined)).toBe(false);
    expect(creatorAreaShown(undefined, info)).toBe(false);
    expect(FORM_CLOSED_CODES).toEqual(["revision_broken", "revisions_off"]);
  });
});

describe("checkLine", () => {
  it("tells the creator only when the game could not be proved on the newer engine, and what to do", async () => {
    const { checkLine } = await import("./revise");
    expect(checkLine({ verdict: "fails" })).toMatch(/can no longer finish it.*Describe a change below/);
    for (const verdict of ["passes", "new_numbers", "repair"]) expect(checkLine({ verdict })).toBeUndefined();
    expect(checkLine(undefined)).toBeUndefined();
  });
});

describe("the done card's list keeps the longest list the pipeline can make (second review of round C, item 4)", () => {
  it("nothing of a list of changeLinesMax lines is lost", () => {
    const always = Array.from({ length: REVISION_LIMITS.changeLinesMax - 1 }, (_, i) => `Never folded ${i}.`);
    const changes = capChangeLines(Array.from({ length: 30 }, (_, i) => `Ordinary ${i}.`), { always });
    const n = revisionNotice({ status: "done", revision: { gameId: "g", n: 1, outcome: "published", version: 2, changes } } as never);
    expect(n!.changes).toEqual(changes);
    expect(n!.changes[n!.changes.length - 1]).toBe("And 30 more changes.");
  });
});
