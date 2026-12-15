import { FIXTURES } from "@gen/spec/fixtures";
import {
  PLAN_LIMITS,
  PROFILE_FOR,
  TEST_PLAYER,
  TEST_PLAYER_NOTE,
  libraryUnreadReuse,
  referenceCheckNote,
  type ReferenceCheckSummary,
  parseSpec,
  controlKind,
  controlsEmpty,
  fitControls,
  type CheckNotes,
  type Difficulty,
  type HumanReport,
  type GameBundle,
  type GamePlan,
  type GameSpec,
  type IntakeOutput,
  type JobCost,
  type MatureTheme,
  type OnboardingQuestion,
  type PipelineInput,
  type PipelineOutput,
  type ReferenceCard,
  type ReuseNote,
  type RunIntake,
  type RunPipeline,
  type RunPlan,
  type RunRevision,
  type StageId,
  type VerifyReport,
} from "@gen/spec";

/**
 * Stand-in for @gen/pipeline used in tests, local development without model
 * keys and infrastructure smoke deploys (PIPELINE=fake). Same signatures,
 * fixture output, simulated progress.
 *
 * Test hooks (in the prompt): "refuse" makes intake refuse, "explode" makes
 * the pipeline (and the plan) throw, "unplayable" makes the build fail as the ladder's verdict
 * with a detail (the record the server keeps, jobs/record.ts), and a few obvious words (gun, police, crime,
 * drugs, gore, swearing) are reported as mature themes. In a design-sheet note or a
 * plan change request, "refuse" makes checkNotes refuse it; a change request with
 * "veto" passes the check and is refused by runPlan, which keeps the earlier plan. A started job with a confirmed
 * `mature` marks the fixture spec mature; the sheet's `controls` are fitted to the fixture's
 * kind and written to its spec. Step delay comes from
 * host.env.FAKE_PIPELINE_STEP_MS.
 *
 * A revision request (fakeRunRevision) with "impossible" is unsupported, "unproven" cannot
 * be proved, "nothing" changes nothing and "explode" throws; "latelimit" is refused by the
 * whole-game limits check after the rewrite and the playtest (`worked`), "oldfault" ends unsupported
 * after that work because of a fault the game already had (`preexisting`) and "untrue" ends unsupported
 * after that work because the edited game would promise something it does not do. As the real pipeline,
 * every ending but "published" carries `uncounted: true`; none of them uses an edit (only a published
 * revision does, revise/end.ts `refundable`). Any other request publishes the game with
 * " (edit <n>)" on its tagline. Refusal of the request itself is checkNotes' job ("refuse"), before the job.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const cost = (usd: number): JobCost => ({ usd, tokensIn: Math.round(usd * 1e5), tokensOut: Math.round(usd * 2e4), images: 0 });

// 1x1 transparent PNG, enough to exercise putAsset.
const PNG_1PX = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

const FAKE_THEMES: [MatureTheme, RegExp][] = [
  ["violence", /\b(murder|shoot-?out)\b/i],
  ["guns", /\b(guns?|pistols?|shotguns?|rifles?)\b/i],
  ["crime", /\b(crime|gangs?|heist|robbery)\b/i],
  ["police", /\b(police|cops?)\b/i],
  ["drugs", /\bdrugs?\b/i],
  ["gore", /\bgore\b/i],
  ["language", /\bswearing\b/i],
];

/** Prompts that get the city reference game from the "open" answer. */
const FAKE_CITY = /\b(city|cars?|driv\w*|crime|gangs?|police|cops?|heist|streets?)\b/i;

/** A prompt that asks for an open world gets that as the default of the fake sheet's first question. */
const FAKE_OPEN = /\b(open[- ]?world|sandbox|free[- ]?roam\w*)\b/i;

const FAKE_HARD = /\b(hard|brutal|punishing|challenging)\b/i;
const FAKE_EASY = /\b(easy|relaxing|cosy|cozy|for (a |my )?(kid|child))\b/i;

const DIFFICULTIES: readonly Difficulty[] = ["relaxed", "standard", "tough"];
const LEVEL_WORD: Record<Difficulty, string> = { relaxed: "relaxed", standard: "balanced", tough: "tough" };
/** Who played, in the engine's own words (TEST_PLAYER in @gen/spec, one source for the engine's line and this stand-in), with what a test player is said once. */
const playerWord = (d: Difficulty) => `our ${TEST_PLAYER[PROFILE_FOR[d]]}, ${TEST_PLAYER_NOTE},`;

/**
 * A stand-in for what the human stage of verification reports (VerifyReport.human), so the bundle, the
 * job's playtest line and the progress screen can be exercised without the real stage.
 */
export function fakeHumanReport(spec: GameSpec): HumanReport {
  const difficulty = spec.meta.difficulty;
  const boss = spec.bosses[spec.bosses.length - 1];
  const tries = difficulty === "relaxed" ? 1 : difficulty === "standard" ? 2 : 3;
  const line = boss
    ? `Playtested for a ${LEVEL_WORD[difficulty]} game: ${playerWord(difficulty)} beat ${boss.name} on the ${["first", "second", "third"][tries - 1]} try and finished in about ${spec.meta.minutes} minutes.`
    : `Playtested for a ${LEVEL_WORD[difficulty]} game: ${playerWord(difficulty)} finished in about ${spec.meta.minutes} minutes.`;
  return {
    version: 1, difficulty, profile: PROFILE_FOR[difficulty], seeds: 3,
    bosses: boss ? [{ ref: boss.id, tries, wonShare: 1, firstTryShare: tries === 1 ? 1 : 0, seconds: 60, hpLostPct: 50, verdict: "ok" }] : [],
    regions: [], stages: {}, tightJumps: 0, minutes: spec.meta.minutes, verdict: "ok", line, ms: 1,
  };
}

/**
 * The fake design sheet: one question of each kind and every group, so the web app's sheet
 * can be exercised without model calls. The camera question lists every mode, enabled or
 * not, as the stand-in for what the real sheet offers once the camera package lands.
 */
function fakeSheet(prompt: string): OnboardingQuestion[] {
  const open = FAKE_OPEN.test(prompt);
  return [
    {
      id: "view", kind: "one", group: "World", help: "Decides the kind of game and how you see it.",
      text: "How should it play?",
      options: [
        { id: "side", label: "Side-on platformer" },
        { id: "top", label: "Top-down adventure" },
        { id: "open", label: "A big open world", hint: "A city for city, car or crime ideas; a wild valley otherwise" },
      ],
      default: open ? "open" : "side",
    },
    {
      id: "camera", kind: "one", group: "World", help: "The camera an open world starts in.",
      text: "How should the camera follow you?",
      options: [
        { id: "overhead", label: "From above", hint: "A raised view of you and the streets around." },
        { id: "chase", label: "Behind your shoulder", hint: "Third person, just behind you." },
        { id: "first", label: "Through your eyes", hint: "First person: look around and aim where you look." },
      ],
      default: "chase",
    },
    {
      // Always asked, up front, like the real sheet (@gen/design DIFFICULTY_SHEET); "hard" or "for my kid" in the prompt sets the default.
      id: "difficulty", kind: "one", group: "Play", help: "Sets how forgiving fights and timers are. The game is playtested with this setting before you get it.",
      text: "How challenging should it be?",
      options: [
        { id: "relaxed", label: "Relaxed", hint: "For someone new to games. Gentle enemies, plenty of second chances." },
        { id: "standard", label: "Balanced", hint: "For someone who plays now and then. A fair challenge most players finish." },
        { id: "tough", label: "Tough", hint: "For practised players. Hard fights and tricky jumps." },
      ],
      default: FAKE_HARD.test(prompt) ? "tough" : FAKE_EASY.test(prompt) ? "relaxed" : "standard",
    },
    {
      id: "length", kind: "one", group: "Play", help: "Sets the play time.", advanced: true,
      text: "How long?",
      options: [
        { id: "short", label: "A quick run" },
        { id: "standard", label: "A proper quest", hint: "About twelve minutes" },
      ],
      default: "standard",
    },
    {
      id: "features", kind: "many", max: 3, group: "Systems", help: "Optional systems for an open world.", advanced: true,
      text: "Which extra systems should the world have?",
      options: [
        { id: "interiors", label: "Buildings to search" },
        { id: "bystanders", label: "People who talk back" },
        { id: "side_jobs", label: "Side jobs for cash" },
        { id: "animals", label: "Animals to hunt and tame" },
      ],
      default: "interiors,bystanders",
    },
    { id: "notes", kind: "text", max: PLAN_LIMITS.notesChars, group: "Story", help: "Anything else we should follow.", text: "Anything else we should know?", options: [], default: "" },
  ];
}

export const fakeRunIntake: RunIntake = async (prompt, host) => {
  if (/\brefuse\b/i.test(prompt)) {
    return { ok: false, refusal: "That idea is not something we can make. Try a different one.", summary: "", questions: [], state: null, cost: cost(0.0005) };
  }
  const mature = themesIn(prompt);
  const out: IntakeOutput = {
    ok: true,
    ...(mature.length ? { mature } : {}),
    summary: `A short adventure about ${prompt.trim().slice(0, 80)}${presetNote(host.env)}`,
    questions: fakeSheet(prompt),
    state: { fake: true, ...(mature.length ? { mature } : {}) },
    cost: cost(0.001),
  };
  return out;
};

/**
 * The model preset the host handed this phase (PipelineHost.env.MODEL_PRESET), or undefined.
 * The fake shows it in its stage notes so the choice can be seen without model calls.
 */
export const fakePresetOf = (env: Record<string, string | undefined>): string | undefined => env.MODEL_PRESET?.trim() || undefined;
const presetNote = (env: Record<string, string | undefined>) => {
  const p = fakePresetOf(env);
  return p ? ` (preset ${p})` : "";
};

const themesIn = (text: string): MatureTheme[] => FAKE_THEMES.filter(([, re]) => re.test(text)).map(([t]) => t);

/** "open" gives one of the two open-world reference games, so the open-world player, saves and the mature flow can be tried without model calls. */
function fixtureFor(input: Pick<PipelineInput, "answers" | "prompt">): GameSpec {
  return input.answers.view === "open"
    ? (FAKE_CITY.test(input.prompt) ? FIXTURES.open_saltmarrow! : FIXTURES.open_sundered_vale!)
    : input.answers.view === "top" ? FIXTURES.top_lanternfox! : FIXTURES.side_emberwake!;
}

/** Test hook: a note or change request with the word "refuse" is refused; obvious words add mature themes. */
export const fakeCheckNotes: CheckNotes = async (text) => {
  if (/\brefuse\b/i.test(text)) return { ok: false, refusal: "We can't add that to a game. Try asking for something else.", cost: cost(0.0002) };
  const mature = themesIn(text);
  return { ok: true, ...(mature.length ? { mature } : {}), cost: cost(0.0002) };
};

/** A plan made from the fixture the build will use. Change requests are echoed so the review screen visibly changes. */
export function fakePlan(input: Pick<PipelineInput, "answers" | "prompt" | "planChanges" | "notes">): GamePlan {
  const spec = fixtureFor(input);
  const open = !!spec.open;
  const changes = input.planChanges ?? [];
  const story = spec.quests.filter((q) => q.main || q.mission?.kind === "story" || q.mission?.kind === "finale");
  return {
    title: spec.meta.title,
    pitch: [spec.meta.synopsis, ...changes.map((c) => `Changed as you asked: ${c}`)].join(" "),
    loop: spec.brief.loop,
    view: open ? "open" : spec.meta.view,
    ...(open ? { camera: input.answers.camera || "overhead" } : {}),
    places: spec.regions.slice(0, 8).map((r) => ({ name: r.name, about: `A ${r.biome.replace(/_/g, " ")} ${open ? "district" : "region"}.` })),
    cast: spec.npcs.slice(0, 8).map((n) => ({ name: n.name, role: n.role, about: n.bible.personality })),
    story: (story.length ? story : spec.quests).slice(0, 8).map((q) => ({ title: q.title, about: q.desc || q.stages[0]?.text || "" })),
    systems: open
      ? spec.open!.family === "survival" ? ["Gather, craft and build", "Dangerous nights"] : ["Cars to steal and drive", "Police with a wanted level", "Gangs and turf"]
      : ["Fights and a boss at the end", "Things to find on the way"],
    minutes: spec.meta.minutes,
    ...(input.notes ? { caveats: [`Your note: ${input.notes.slice(0, 120)}`] } : {}),
  };
}

export const fakeRunPlan: RunPlan = async (input, host) => {
  const step = Number(host.env.FAKE_PIPELINE_STEP_MS ?? 400);
  const changes = input.planChanges ?? [];
  const last = changes[changes.length - 1];
  await host.progress({ stage: "brief", status: "running", pct: 8, note: changes.length ? "Revising the plan with your change" : "Writing the plan" });
  await sleep(step);
  if (/\bexplode\b/i.test(input.prompt)) throw new Error("fake plan exploded on purpose");
  if (last && /\bveto\b/i.test(last)) {
    const earlier = (input.plan?.state as { plan?: GamePlan } | undefined)?.plan ?? fakePlan({ ...input, planChanges: changes.slice(0, -1) });
    return { ok: false, refusal: "We can't change the game that way. Try a different change.", plan: earlier, state: input.plan?.state ?? { plan: earlier }, cost: cost(0.003) };
  }
  const plan = fakePlan(input);
  await host.progress({ stage: "brief", status: "done", pct: 15, note: `Plan ready${presetNote(host.env)}`, reveal: { title: plan.title }, cost: cost(0.01) });
  return { ok: true, plan, state: { fake: "plan", plan, changes }, cost: cost(0.01) };
};

export const fakeRunPipeline: RunPipeline = async (input, host) => {
  const step = Number(host.env.FAKE_PIPELINE_STEP_MS ?? 400);
  const fixture = fixtureFor(input);
  const themes = ((input.intake as { mature?: MatureTheme[] } | null)?.mature ?? []);
  const chosen = (DIFFICULTIES as readonly string[]).includes(input.answers.difficulty ?? "") ? (input.answers.difficulty as Difficulty) : fixture.meta.difficulty;
  const meta = { ...fixture.meta, difficulty: chosen, ...(input.mature && themes.length ? { mature: true, themes } : {}) };
  const themed: GameSpec = chosen !== fixture.meta.difficulty || (input.mature && themes.length) ? { ...fixture, meta } : fixture;
  // As the real pipeline's applyControls: the sheet's controls, fitted to the kind of game built, only when something is left.
  const fitted = input.controls ? fitControls(controlKind(themed), input.controls) : {};
  const spec: GameSpec = controlsEmpty(fitted) ? themed : { ...themed, controls: fitted };
  if (/\bexplode\b/i.test(input.prompt)) {
    await host.progress({ stage: "brief", status: "running", pct: 5 });
    throw new Error("fake pipeline exploded on purpose");
  }
  if (/\bunplayable\b/i.test(input.prompt)) {
    // As the real ladder's verdict (stages/repair.ts): a PipelineError whose detail carries the run's record.
    await host.progress({ stage: "verify", status: "running", pct: 80, note: "Playing the game" });
    // The real run checks the library long before it verifies, so a failed run carries what the check did.
    const read = host.loadReferences ? await host.loadReferences().then((c) => c.length, () => -1) : undefined;
    const references: ReferenceCheckSummary | undefined = read === undefined ? undefined : read < 0
      ? { mode: "art", state: "unread", why: "error", cards: 0, compared: 0, bar: 0 }
      : { mode: "art", state: read ? "none_close" : "empty", cards: read, compared: 0, bar: 0 };
    throw Object.assign(new Error("We couldn't make that game playable this time."), {
      name: "PipelineError",
      detail: {
        ...(references ? { references } : {}),
        notes: ["simplified to make it playable: side quests cut"],
        issues: ["playtest.softlock regions[1]: the bot could not reach the exit"],
        ladder: { path: "failed", steps: ["trim", "open"], runs: ["first: playtest.softlock"] },
        sections: { brief: { title: spec.meta.title } },
      },
    });
  }

  let usd = 0;
  const stages: { id: StageId; pct: number; reveal?: Parameters<typeof host.progress>[0]["reveal"] }[] = [
    { id: "brief", pct: 20, reveal: { title: spec.meta.title, tagline: spec.meta.tagline, notes: [`Fake pipeline: fixture game${presetNote(host.env)}.`] } },
    { id: "skeleton", pct: 40, reveal: { regions: spec.regions.map((r) => r.name) } },
    { id: "fill", pct: 60 },
    { id: "assets", pct: 75 },
    { id: "verify", pct: 90 },
  ];
  let thumbUrl: string | undefined;
  for (const s of stages) {
    await host.progress({ stage: s.id, status: "running", pct: Math.max(0, s.pct - 15) });
    await sleep(step);
    usd += 0.02;
    if (s.id === "assets") {
      thumbUrl = await host.putAsset(input.gameId, "titlecard.png", PNG_1PX, "image/png");
      s.reveal = { titleCardUrl: thumbUrl };
    }
    await host.progress({ stage: s.id, status: "done", pct: s.pct, reveal: s.reveal, cost: cost(usd) });
  }

  await host.loadLibrary();
  const human = fakeHumanReport(spec);
  const bundle: GameBundle = {
    spec,
    assets: { base: host.cdnBase, slots: {}, assets: {} },
    balance: {},
    human,
  };

  await host.progress({ stage: "verify", status: "running", pct: 92, note: "Visual check" });
  const shots = await host.requestShots(bundle);
  await host.progress({ stage: "verify", status: "done", pct: 95, note: shots ? `${shots.length} screenshots judged` : "Visual check skipped" });

  // The real pipeline's note for a check without screenshots (run.ts), which jobs/run.ts logs.
  const issues: VerifyReport["issues"] = shots ? [] : [{ code: "pipeline.note", severity: "info", path: "", message: "visual check skipped: no screenshots" }];
  const report: VerifyReport = { ok: true, issues, playtests: [], balance: {}, checklist: [], ms: 1, human };
  const reference = fakeCard(spec, !!spec.meta.mature);
  // As the real pipeline: a library that cannot be read does not stop the game, and the job says so.
  let unread: string | undefined;
  const library = await Promise.resolve(host.loadReferences?.() ?? []).catch((err) => {
    unread = /^[A-Za-z][A-Za-z0-9]{0,59}$/.test(String((err as Error)?.name)) ? (err as Error).name : "error";
    return [] as ReferenceCard[];
  });
  const reuse = unread ? libraryUnreadReuse() : fakeReuse(reference, library);
  // What the check did, in the real pipeline's shape (ReferenceCheckSummary); none for a host without a library.
  const check: ReferenceCheckSummary | undefined = !host.loadReferences
    ? undefined
    : unread
    ? { mode: "art", state: "unread", why: unread, cards: 0, compared: 0, bar: 0 }
    : { mode: "art", state: !library.length ? "empty" : reuse ? "used" : "none_close", cards: library.length, compared: reuse?.games ?? 0, bar: 0 };
  if (check) issues.push({ code: "pipeline.note", severity: "info", path: "", message: referenceCheckNote(check) });
  // A small build record, as the real pipeline's (run.ts buildRecordOf): what the server keeps for operators.
  const record = { notes: ["fake pipeline: fixture game", ...(check ? [referenceCheckNote(check)] : [])], ...(check ? { references: check } : {}), report, repair: { rounds: 0 }, sections: { brief: { title: spec.meta.title } } };
  const out: PipelineOutput = { bundle, report, cost: cost(usd), thumbUrl, reference, ...(reuse ? { reuse } : {}), record };
  return out;
};

/**
 * The fixture revision: simulated progress on the revision stages and a visible change
 * (the tagline gets " (edit <n>)"), so the revise flow can be exercised without model calls.
 */
export const fakeRunRevision: RunRevision = async (input, host) => {
  const step = Number(host.env.FAKE_PIPELINE_STEP_MS ?? 400);
  const p = input.prompt;
  await host.progress({ stage: "intake", status: "running", pct: 5 });
  await sleep(step);
  if (/\bexplode\b/i.test(p)) throw new Error("fake revision exploded on purpose");
  if (/\bimpossible\b/i.test(p)) {
    await host.progress({ stage: "intake", status: "done", pct: 15, cost: cost(0.001) });
    return {
      outcome: "unsupported", areas: [], changes: [], cost: cost(0.001), uncounted: true,
      reason: "This engine can't make that kind of change. Your game is unchanged.",
      suggestions: ["Ask for easier or harder fights.", "Ask to rename a character or rewrite a line."],
    };
  }
  await host.progress({ stage: "intake", status: "done", pct: 15, cost: cost(0.001) });
  if (/\bnothing\b/i.test(p)) return { outcome: "unchanged", areas: ["text"], changes: [], cost: cost(0.001), uncounted: true };

  let usd = 0.001;
  for (const [stage, pct] of [["fill", 45], ["assets", 60], ["verify", 85]] as const) {
    await host.progress({ stage, status: "running", pct: pct - 10 });
    await sleep(step);
    usd += 0.01;
    await host.progress({ stage, status: "done", pct, cost: cost(usd) });
  }
  if (/\blatelimit\b/i.test(p)) {
    return {
      outcome: "refused", areas: ["text"], changes: [], cost: cost(usd), worked: true, uncounted: true, stats: { ms: 1, editCalls: 1, ladder: "first" },
      reason: "The new version would have text that breaks the content rules that hold for every game, so we did not make it. Your game is unchanged.",
    };
  }
  if (/\buntrue\b/i.test(p)) {
    return {
      outcome: "unsupported", areas: ["text"], changes: [], cost: cost(usd), worked: true, uncounted: true, stats: { ms: 1, editCalls: 1, ladder: "direct" },
      reason: "This game has no way for the pumpkins to be smashed, so it cannot be lost that way. Nothing was changed.",
      suggestions: ["Change a name or a line of dialogue."],
    };
  }
  if (/\boldfault\b/i.test(p)) {
    return {
      outcome: "unsupported", areas: ["places"], changes: [], cost: cost(usd), worked: true, preexisting: true, uncounted: true, stats: { ms: 1, editCalls: 1, ladder: "repair" },
      // As the real pipeline's record of a revision (revise/run.ts revisionRecord), which the server keeps for operators.
      record: { notes: ["fake pipeline: oldfault"], revision: { outcome: "unsupported", path: "sections", outside: [{ path: "quests{q}.stages" }] } },
      reason: "The engine's checks would also change parts of this game you did not ask about, because of a fault it already had, so we did not make the change. Your game is unchanged.",
      suggestions: ["Change a name or a line of dialogue."],
    };
  }
  if (/\bunproven\b/i.test(p)) {
    // No reason on purpose: the server's default for "unproven" is what the creator sees.
    return { outcome: "unproven", areas: ["text"], changes: [], cost: cost(usd), uncounted: true, suggestions: ["Ask for a smaller change."] };
  }
  const marker = ` (edit ${input.n})`;
  const old = input.bundle.spec;
  const spec = parseSpec(JSON.parse(JSON.stringify({ ...old, meta: { ...old.meta, tagline: old.meta.tagline.slice(0, 120 - marker.length) + marker } })));
  const bundle: GameBundle = { ...input.bundle, spec };
  const report: VerifyReport = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 1 };
  // The revised game's card, marked so a test can tell it from the card of the version before.
  const card = fakeCard(spec, !!spec.meta.mature);
  // The marker sits in what the game is made of (the revision's to describe) and in the keywords (which the host keeps from the original card).
  const reference: ReferenceCard = { ...card, made: { ...card.made, systems: [`edit-${input.n}`] }, what: { ...card.what, keywords: [`edit-${input.n}`] } };
  return {
    outcome: "published", areas: ["text"], bundle, report, reference, cost: cost(usd),
    changes: [`Changed the game as you asked: "${p.slice(0, 120)}".`, `The tagline now ends with "${marker.trim()}".`],
  };
};

/**
 * A small reference card for the fixture game: enough for the host to store one per
 * published game and for a later fake job of the same kind to report a reuse. The real
 * card is built by @gen/pipeline (src/reference/card.ts). Holds no name or text of the game.
 */
function fakeCard(spec: GameSpec, mature: boolean): ReferenceCard {
  const kind = spec.open ? "open" : "regional";
  const family = spec.open?.family ?? "";
  return {
    v: 1, gameId: "", version: 0, at: 0, mature,
    what: { kind, view: spec.meta.view, render: spec.meta.render, family, axes: {}, keywords: [], subject: "request", concept: [kind, spec.meta.view, family].filter(Boolean).join(" ") },
    used: { art: [], world: [], sprites: [], look: {}, palettes: [...new Set(spec.regions.map((r) => r.palette))] },
    made: {
      abilities: [...spec.player.abilities], weapons: [],
      enemies: spec.enemies.map((e) => ({ archetype: e.archetype, toughness: e.toughness, speed: e.speed, power: e.power, aggression: e.aggression, element: e.element, flying: e.flying })),
      bosses: [], regions: [], objectives: [], systems: [], win: spec.win.kind, balance: {},
    },
    outcome: { verified: true, repairRounds: 0, openCodes: [] },
  };
}

export const fakeBuildReference = async (bundle: GameBundle, _env?: Record<string, string | undefined>, previous?: ReferenceCard): Promise<ReferenceCard> => {
  const card = fakeCard(bundle.spec, !!bundle.spec.meta.mature);
  // As the real builder: a replaced card's subject is kept.
  return previous ? { ...card, what: { ...previous.what, subject: previous.what.subject ?? "request" } } : card;
};

/**
 * The fake re-verification: a game whose title holds "unprovable" is not proved; any other
 * comes back with one balance number moved, as a re-balance on a newer build would.
 */
export const fakeReverify = async (bundle: GameBundle): Promise<{ ok: boolean; bundle?: GameBundle; notes: string[] }> => {
  if (/unprovable/i.test(bundle.spec.meta.title)) return { ok: false, notes: ["fake verification: not proved"] };
  if (bundle.balance["fake.rebalanced"] === 1) return { ok: true, bundle, notes: ["fake verification: nothing to change"] };
  return { ok: true, bundle: { ...bundle, balance: { ...bundle.balance, "fake.rebalanced": 1 } }, notes: ["fake verification: balance changed"] };
};

/** The fake reference check: published fixture games of the same kind and view count as close; mature ones only for a mature game. */
function fakeReuse(card: ReferenceCard, library: ReferenceCard[]): ReuseNote | undefined {
  const close = library.filter((c) => c.what.kind === card.what.kind && c.what.view === card.what.view && c.what.family === card.what.family && (card.mature || !c.mature));
  if (!close.length) return undefined;
  const n = close.length;
  return {
    lines: [`Looked at ${n} published ${n === 1 ? "game" : "games"} like this one.`, "Showed the designer enemy set-ups that playtests had proven there. The story, names and dialogue are new."],
    games: n, art: 0, sprites: 0, combinations: card.made.enemies.length,
  };
}
