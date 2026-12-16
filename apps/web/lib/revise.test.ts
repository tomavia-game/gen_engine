import { afterEach, describe, expect, it, vi } from "vitest";
import { REVISION_LIMITS, capChangeLines, type Job } from "@gen/spec";
import { ApiError } from "./api";
import { clearRunningRevision, getRunningRevision, saveRunningRevision } from "./creator";
import {
  attemptsLeft,
  attemptsLeftText,
  canAsk,
  ATTEMPTS_USED_TEXT,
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

  it("says whether it used one of the edits: only a published edit does", () => {
    expect(USED_ONE).toBe("That used one of your edits. Your game is unchanged.");
    for (const outcome of ["unproven", "unchanged", "failed", "unsupported", "refused"] as const) {
      expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome } }))?.counted).toBe(false);
    }
    // The job's own answer wins (an older job that ended under the earlier rule may say it used one).
    expect(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome: "unproven", counted: true } }))).toMatchObject({ counted: true, countLine: USED_ONE });
    // "Your game is unchanged." is said once: the server's reason loses it, the count line carries it.
    const u = revisionNotice(job({ status: "failed", error: "We couldn't make that change and keep the game playable. Your game is unchanged.", revision: { gameId: "g", n: 1, outcome: "unproven", counted: false } }))!;
    expect(u.reason).toBe("We couldn't make that change and keep the game playable.");
    expect(unchangedLine(u)).toBe("Your game is unchanged. That edit was not counted: the new version was not published.");
    const f = revisionNotice(job({ status: "failed", error: "The engine can't make that change yet. Your game is unchanged.", revision: { gameId: "g", n: 1, outcome: "unsupported" } }))!;
    expect(`${f.reason} ${unchangedLine(f)}`).toBe("The engine can't make that change yet. Your game is unchanged. That edit was not counted: we could not do that kind of change.");
  });

  // One true reason per way an edit ends without publishing (code review 6, item 2).
  const end = (outcome: "unsupported" | "refused" | "failed" | "unchanged" | "unproven", superseded = false) =>
    notCountedLine({ revision: { gameId: "g", n: 1, outcome, ...(superseded ? { superseded: true } : {}) } }, outcome);
  for (const [outcome, line] of [
    ["unsupported", "That edit was not counted: we could not do that kind of change."],
    ["refused", "That edit was not counted: it was turned away by the content rules."],
    ["unchanged", "That edit was not counted: we did not find a change to make for that request."],
    ["unproven", "That edit was not counted: the new version was not published."],
    ["failed", "That edit was not counted: something went wrong on our side."],
  ] as const) {
    it(`a ${outcome} ending says why it was not counted`, () => {
      expect(end(outcome)).toBe(line);
      expect(unchangedLine(revisionNotice(job({ status: "failed", revision: { gameId: "g", n: 1, outcome } }))!)).toBe(`Your game is unchanged. ${line}`);
    });
  }
  it("a superseded ending says the game changed meanwhile", () => {
    expect(end("failed", true)).toBe("That edit was not counted: the game was changed somewhere else meanwhile.");
  });
});

describe("revise panel: what is said before sending", () => {
  it("says an edit is used only if it is published, from the shared limit", () => {
    expect(USES_ONE_EDIT).toBe(`If this edit is published it uses one of your ${REVISION_LIMITS.perGame} edits.`);
    expect(USES_ONE_EDIT).toBe("If this edit is published it uses one of your 3 edits.");
  });

  // Code review 6, item 6: the page never offers an attempt the server will refuse.
  it("shows the attempts left once three or fewer remain, and closes the box when none do", () => {
    const info = (attempts?: number, used = 1) => ({ used, limit: 3, ...(attempts !== undefined ? { attempts, attemptLimit: 9 } : {}) });
    expect(attemptsLeft(info())).toBeUndefined();
    expect(attemptsLeftText(info())).toBeUndefined();
    expect(canAsk(info())).toBe(true);
    expect(attemptsLeftText(info(5))).toBeUndefined();
    expect(attemptsLeftText(info(6))).toBe("3 attempts left for this game");
    expect(attemptsLeftText(info(7))).toBe("2 attempts left for this game");
    expect(attemptsLeftText(info(8))).toBe("1 attempt left for this game");
    expect(canAsk(info(8))).toBe(true);
    expect(attemptsLeft(info(9))).toBe(0);
    expect(attemptsLeftText(info(9))).toBe(ATTEMPTS_USED_TEXT);
    expect(ATTEMPTS_USED_TEXT).toBe("This game has had the most edit attempts it allows. Edits that were not published did not use your 3 edits, but every attempt counts toward this limit.");
    expect(canAsk(info(9))).toBe(false);
    expect(editsTag(info(9))).toBe("none left");
    expect(editsTag(info(8))).toBe("2 left");
    // With every edit used the edits line says it all.
    expect(attemptsLeftText(info(9, 3))).toBeUndefined();
    expect(canAsk(info(2, 3))).toBe(false);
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
    // Older entries of unpublished attempts say they did not use an edit (only a published edit does).
    expect(historyOutcomeText({ version: 2, outcome: "unproven" })).toMatch(/^Not made: .*Your game is unchanged\. This did not use an edit\.$/);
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

// Third reading of the tip, MUST 3: an edit ends "unproven" for many causes, and the page must name the real one.
// The reason shown is the pipeline's own sentence for the cause; "our playtest could not finish" is read only
// when the pipeline says a playtest was lost.
describe("an unproven edit names its cause", () => {
  const causes: [string, string, boolean][] = [
    ["a change outside the request", "The new version also changed parts of the game you did not ask about, so we did not publish it. Your game is unchanged.", false],
    ["the direction rule", "We could not make the Brass Owl harder: our test player could not get through it any stronger than it is now, so we did not publish it. Your game is unchanged.", false],
    ["a rewrite that failed", "We could not finish rewriting the game this time. Your game is unchanged. Please try again.", false],
    ["a compile failure", "That change didn't fit together into a working game, so your game is unchanged.", false],
    ["a removal the game cannot do without", "We could not remove the Vault Key: the rest of the game needs it to hold together. Your game is unchanged.", false],
    ["too hard for the game's difficulty", "That would make the fight too hard for the difficulty this game was made for. Ask to change the game's difficulty instead. Your game is unchanged.", false],
    ["no fit", "We could not make that fight fit the difficulty this game was made for. Your game is unchanged.", false],
    ["out of time", "We ran out of time checking the new difficulty, so we did not make the change. Your game is unchanged. Please try again.", false],
    ["a lost playtest", "The new version could not be finished by our playtest: it could not beat the Brass Owl. Your game is unchanged.", true],
    ["a playtest lost to what was added", "Our playtest could not finish what you asked to add, so we did not make the change. Your game is unchanged.", true],
  ];
  for (const [cause, reason, playtest] of causes) {
    it(`${cause}: the pipeline's own sentence is shown, and nothing else claims a playtest`, () => {
      const n = revisionNotice({ status: "failed", error: reason, revision: { gameId: "g", n: 1, outcome: "unproven", counted: false } } as never)!;
      const shown = `${n.title} ${n.reason ?? ""} ${unchangedLine(n)}`;
      // The cause's own words reach the creator (the notice says "Your game is unchanged." once itself).
      const core = reason.replace(/\s*Your game is unchanged[.;,]?\s*/gi, " ").replace(/\s+/g, " ").trim();
      expect(shown).toContain(core);
      expect(/playtest/i.test(shown)).toBe(playtest);
      expect(unchangedLine(n)).toBe("Your game is unchanged. That edit was not counted: the new version was not published.");
    });
  }
});
