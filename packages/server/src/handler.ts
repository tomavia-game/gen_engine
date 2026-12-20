import { FEEDBACK_LIMITS, PLAN_LIMITS, REVISION_LIMITS, parseFeedback, type ApiHealth, type FeedbackEntry, type FeedbackListItem, type GameBundle, type GameRecord, type Job, type MatureTheme, type ModelChoice, type RevisionInfo } from "@gen/spec";
import type { ApiContext, ServerDeps } from "./deps";
import { HttpError, badRequest, conflict, notFound, refused } from "./errors";
import { assertAccessCode, assertBudget, recordSpend, takeIpSlot } from "./guards";
import { LIMITS, clientIp, corsHeaders, errorResponse, json, readJson } from "./http";
import { addCost } from "./jobs/host";
import { FAILED_MESSAGE } from "./jobs/run";
import { REVISION_FAILED, REVISION_NOT_STARTED, releaseRevision } from "./jobs/revise";
import { initialStages, revisionStages } from "./jobs/stages";
import { mimeForKey } from "./keys";
import { publishVersion } from "./publish";
import { LocalStorage } from "./storage/local";
import type { StoredGame, StoredJob } from "./storage/types";
import { COUNTER_TTL_SECONDS, ID_RE, dayKey, hashToken, newEditToken, newId, tokenMatches } from "./util";
import { takeRevisionLock } from "./revise/lock";
import { activeRevision, failStaleJob, isStaleJob } from "./revise/active";
import { updateGame } from "./games";
import { REVISION_COUNT_TTL_SECONDS, editsUsed, endRevisionJob, jobsCounter, overEdits, overJobs, revisionJobsStarted, seedEditsUsed, slotCounter } from "./revise/end";
import { confirmMature, matureFromIntake } from "./mature";
import { effectiveModel, jobEnv } from "./models";
import { createTelemetryRoute } from "./telemetry";
import { parseAnswers, parseBefore, parseFlag, parseLimit, parseMature, parseModel, parsePrompt, parseRevisionPrompt, parseShots, parseText, parseControls, parseStartControls } from "./validate";
import { saveGameControls } from "./controls/save";


/** The route's answer once a game has had REVISION_LIMITS.jobsPerGame edit attempts (code `revision_broken`, kept). */
export const ATTEMPTS_USED =
  `This game has had the most edit attempts it allows. Edits that were not published did not use your ${REVISION_LIMITS.perGame} edits, but every attempt counts toward this limit.`;

export type ApiHandler = (request: Request, ctx?: ApiContext) => Promise<Response>;

/** Public view of a stored job. The edit token is included only when the caller proved they hold it. */
function publicJob(job: StoredJob, editToken?: string): Job {
  const { editTokenHash: _h, ip: _ip, intake: _i, seed: _s, phase: _p, planState: _ps, planChanges: _pc, revisionLock: _rl, revisionRefunded: _rr, revisionSlot: _sl, revisionReserved: _rv, controls: _c, ...rest } = job;
  return editToken ? { ...rest, editToken } : rest;
}

/** Public view of a stored game. `revisions` is passed only when the caller presented the game's edit token. */
function publicGame(g: StoredGame, revisions?: RevisionInfo, mine = false): GameRecord {
  return {
    id: g.id,
    title: g.title,
    tagline: g.tagline,
    synopsis: g.synopsis,
    view: g.view,
    render: g.render,
    version: g.version,
    specUrl: g.specUrl,
    assetsUrl: g.assetsUrl,
    thumbUrl: g.thumbUrl,
    published: g.published,
    createdAt: g.createdAt,
    ...(g.mature ? { mature: true, themes: g.themes ?? [] } : {}),
    ...(g.open ? { open: true } : {}),
    ...(g.difficulty ? { difficulty: g.difficulty } : {}),
    ...(g.model && g.model !== "default" ? { model: g.model } : {}),
    ...(g.contentVersion !== undefined ? { contentVersion: g.contentVersion } : {}),
    // Only the creator is told that their game no longer verifies on the current engine.
    ...(mine && g.check && g.check.version === g.version ? { check: g.check } : {}),
    ...(revisions ? { revisions } : {}),
  };
}


/**
 * The edit token a request presents: in the JSON body or the `x-edit-token` header. Never from the query
 * string: a token in a URL ends up in access logs and Referer headers (code review 5, finding 9).
 */
function presentedToken(request: Request, _url: URL, body?: Record<string, unknown>): string | undefined {
  const t = body?.editToken ?? request.headers.get("x-edit-token");
  return typeof t === "string" && t ? t : undefined;
}

function checkId(id: string): string {
  if (!ID_RE.test(id)) throw notFound();
  return id;
}

export function createApiHandler(deps: ServerDeps): ApiHandler {
  const { config, storage, pipeline, launcher } = deps;
  const postTelemetry = createTelemetryRoute(deps);

  async function loadJob(id: string): Promise<StoredJob> {
    const job = await storage.getJob(checkId(id));
    if (!job) throw notFound("That job does not exist.");
    return job;
  }

  async function createJob(request: Request, ctx: ApiContext | undefined): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    assertAccessCode(config, body.accessCode ?? request.headers.get("x-access-code"));
    const prompt = parsePrompt(body.prompt, config.maxPromptChars);
    // A known choice the server does not offer is ignored: the job runs on the default.
    const model = effectiveModel(config, parseModel(body.model));
    await assertBudget(storage, config);
    const ip = clientIp(config, request, ctx?.clientIp);
    await takeIpSlot(storage, config, ip);

    const t0 = Date.now();
    const intake = await pipeline.runIntake(prompt, intakeHost(model));
    await recordSpend(storage, intake.cost.usd);
    const now = Date.now();
    const job: StoredJob = {
      id: newId(),
      status: intake.ok ? "questions" : "failed",
      prompt,
      ...(model ? { model } : {}),
      summary: intake.summary || undefined,
      ...(intake.ok && intake.notice ? { notice: intake.notice } : {}),
      questions: intake.ok ? intake.questions : undefined,
      stages: initialStages(intake.ok ? "done" : "failed", now - t0),
      pct: intake.ok ? 5 : 0,
      reveal: {},
      error: intake.ok ? undefined : intake.refusal || "We can't make that game. Try a different idea.",
      cost: intake.cost,
      ...(intake.ok ? matureFromIntake(intake.mature) : {}),
      createdAt: now,
      updatedAt: now,
      ip,
      intake: intake.state,
    };
    await storage.putJob(job);
    return json(201, { job: publicJob(job) });
  }

  /** Starts the worker for a job just written as running; a launch failure fails the job. */
  async function launchOrFail(next: StoredJob, ctx: ApiContext | undefined, editToken?: string): Promise<Response> {
    try {
      await launcher.launch(next.id, ctx);
    } catch (err) {
      console.error(`[gen/server] could not launch job ${next.id}`, err);
      const failed: StoredJob = { ...next, status: "failed", error: FAILED_MESSAGE, updatedAt: Date.now() };
      await storage.putJob(failed);
      return json(200, { job: publicJob(failed, editToken) });
    }
    return json(200, { job: publicJob(next, editToken) });
  }

  /**
   * Checks a creator's free text with the pipeline (content limits, mature themes). A refusal
   * is a 422 with the reason and changes nothing; the check's cost is charged either way.
   */
  async function checkText(text: string, model: ModelChoice | undefined): Promise<{ themes: MatureTheme[]; usd: number }> {
    const r = await pipeline.checkNotes(text, intakeHost(model));
    await recordSpend(storage, r.cost.usd);
    if (!r.ok) throw refused(r.refusal || "We can't add that to a game. Try asking for something else.");
    return { themes: r.mature ?? [], usd: r.cost.usd };
  }

  async function startJob(id: string, request: Request, ctx: ApiContext | undefined): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const job = await loadJob(id);
    if (job.status !== "questions") throw conflict("This job has already started.");
    const questions = job.questions ?? [];
    const answers = parseAnswers(body.answers, questions);
    const wantsMature = parseMature(body.mature);
    const review = parseFlag(body.review, "review");
    // Before the note's check, so a refused set of controls costs nothing.
    const controls = parseStartControls(body.controls, answers);
    // The note arrives as `notes` or as the answer to the sheet's text question; it is stored once, as job.notes.
    const textQ = questions.filter((q) => q.kind === "text").map((q) => q.id);
    const notes = parseText(body.notes, PLAN_LIMITS.notesChars, "your note") || textQ.map((q) => answers[q]).find(Boolean) || "";
    for (const q of textQ) answers[q] = "";
    await assertBudget(storage, config);
    const checked = notes ? await checkText(notes, job.model) : { themes: [], usd: 0 };

    const editToken = newEditToken();
    const now = Date.now();
    // Themes the note brings join intake's; the 18+ confirmation counts only when there are themes.
    const themes = matureFromIntake([...(job.mature?.themes ?? []), ...checked.themes]).mature;
    const next: StoredJob = {
      ...job,
      status: "running",
      phase: review ? "plan" : "build",
      answers,
      ...(notes ? { notes } : {}),
      ...(review ? { review: true } : {}),
      ...(controls ? { controls } : {}),
      ...(themes ? { mature: confirmMature(themes, wantsMature, now) } : {}),
      ...(checked.usd ? { cost: addCost(job.cost, { usd: checked.usd, tokensIn: 0, tokensOut: 0, images: 0 }) } : {}),
      gameId: newId(),
      seed: Math.floor(Math.random() * 2 ** 31),
      editTokenHash: hashToken(editToken),
      pct: Math.max(job.pct, 5),
      updatedAt: now,
    };
    // Conditional write: only one caller can move the job out of "questions" and receive the token.
    if (!(await storage.putJob(next, { ifStatus: "questions" }))) throw conflict("This job has already started.");
    return launchOrFail(next, ctx, editToken);
  }

  /**
   * POST /api/jobs/:id/approve (docs/FLESHOUT.md, O1). Only the creator (edit token) may
   * answer a plan. Without `changes` the plan is built; with them (checked like the note)
   * the plan is revised and the job comes back to review, at most PLAN_LIMITS.rounds times.
   */
  async function approveJob(id: string, request: Request, url: URL, ctx: ApiContext | undefined): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const job = await loadJob(id);
    const token = presentedToken(request, url, body);
    if (!token) throw new HttpError(401, "unauthorized", "Answering the plan needs the edit token.");
    if (!tokenMatches(token, job.editTokenHash)) throw new HttpError(403, "forbidden", "That edit token does not match this job.");
    if (job.status !== "review") throw conflict("This job is not waiting for a plan review.");
    const changes = parseText(body.changes, PLAN_LIMITS.changesChars, "your change");
    if (changes && (job.planRound ?? 0) >= PLAN_LIMITS.rounds) {
      throw conflict(`The plan has been changed ${PLAN_LIMITS.rounds} times already. Build it, or start a new game with a new idea.`);
    }
    await assertBudget(storage, config);
    const checked = changes ? await checkText(changes, job.model) : { themes: [], usd: 0 };
    const themes = matureFromIntake([...(job.mature?.themes ?? []), ...checked.themes]).mature;
    const now = Date.now();
    const next: StoredJob = {
      ...job,
      status: "running",
      phase: changes ? "plan" : "build",
      ...(changes ? { planChanges: [...(job.planChanges ?? []), changes] } : {}),
      // New themes from a change stay unconfirmed unless the creator had already confirmed 18+.
      ...(themes ? { mature: confirmMature(themes, !!job.mature?.confirmed, job.mature?.confirmedAt ?? now) } : {}),
      ...(checked.usd ? { cost: addCost(job.cost, { usd: checked.usd, tokensIn: 0, tokensOut: 0, images: 0 }) } : {}),
      updatedAt: now,
    };
    delete next.planNote;
    if (!(await storage.putJob(next, { ifStatus: "review" }))) throw conflict("This plan has already been answered.");
    return launchOrFail(next, ctx);
  }

  /** The host for calls made inside an API request (intake, note checks): no assets, no progress. */
  function intakeHost(model: ModelChoice | undefined) {
    return {
      env: jobEnv(config, model),
      cdnBase: storage.libraryBase(),
      loadLibrary: () => storage.loadLibrary(),
      putAsset: () => Promise.reject(new Error("putAsset is not available during intake")),
      progress: async () => {},
      requestShots: async () => null,
    };
  }

  async function getJob(id: string, request: Request, url: URL): Promise<Response> {
    let job = await loadJob(id);
    if (isStaleJob(job)) job = await failStaleJob(deps, job);
    const token = presentedToken(request, url);
    return json(200, { job: publicJob(job, token && tokenMatches(token, job.editTokenHash) ? token : undefined) });
  }

  async function postShots(id: string, request: Request): Promise<Response> {
    const body = await readJson(request, LIMITS.shots);
    const job = await loadJob(id);
    if (job.status !== "needs_shots") throw conflict("This job is not waiting for screenshots.");
    const shots = parseShots(body.shots);
    await storage.putShots(job.id, shots);
    return json(200, { job: publicJob(job) });
  }

  /** The client has loaded the draft and is rendering: requestShots waits longer. Any body is ignored. */
  async function postShotsStarted(id: string): Promise<Response> {
    const job = await loadJob(id);
    if (job.status !== "needs_shots") throw conflict("This job is not waiting for screenshots.");
    await storage.putShotsStarted(job.id);
    return json(200, { job: publicJob(job) });
  }

  /**
   * The creator's view of a game's revisions: the count from the counter (revise/end.ts), the
   * history from the record; a `revisingJobId` whose job has ended (or died) is cleared.
   */
  async function revisionInfo(game: StoredGame): Promise<RevisionInfo> {
    // The job id on a stored entry is server-only (revise/active.ts `publishedBy`).
    const history = (game.revisions?.history ?? []).map(({ jobId: _j, ...entry }) => entry);
    // Attempts beside edits (code review 6, item 6): the page must never offer an attempt the route refuses.
    const attempts = Math.min(await revisionJobsStarted(storage, game.id), REVISION_LIMITS.jobsPerGame);
    const info: RevisionInfo = {
      used: await editsUsed(storage, game), limit: REVISION_LIMITS.perGame, history,
      attempts, attemptLimit: REVISION_LIMITS.jobsPerGame,
    };
    const job = await activeRevision(deps, game);
    return job ? { ...info, activeJobId: job.id } : info;
  }

  async function getGame(id: string, request: Request, url: URL): Promise<Response> {
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    const token = presentedToken(request, url);
    const mine = !!token && tokenMatches(token, game.editTokenHash);
    // With revisions switched off nobody gets `revisions`, so the page shows no edit button.
    return json(200, { game: publicGame(game, mine && config.revisions ? await revisionInfo(game) : undefined, mine) });
  }

  /**
   * POST /api/games/:id/revise (docs/feedback/streams/e-revise.md, "The route"). Checks run
   * cheapest first. The edit is counted here, when the job is created, on an atomic counter
   * (revise/end.ts, code-review-1 Major 3 and 5): a request turned away before that never uses
   * one, and the job gives it back once unless it publishes (only a published edit uses one of
   * the three: the one rule since 2026-12-14, revise/end.ts). The lock keeps two paid runs of one game from starting at
   * once. Every request that reaches the content check counts against the day's attempts.
   */
  async function reviseGame(id: string, request: Request, url: URL, ctx: ApiContext | undefined): Promise<Response> {
    if (!config.revisions) throw new HttpError(503, "revisions_off", "Editing games is switched off for now.");
    const body = await readJson(request, LIMITS.json);
    const game0 = await storage.getGame(checkId(id));
    if (!game0) throw notFound("That game does not exist.");
    const token = presentedToken(request, url, body);
    if (!token) throw new HttpError(401, "unauthorized", "Changing a game needs the edit token.");
    if (!tokenMatches(token, game0.editTokenHash)) throw new HttpError(403, "forbidden", "That edit token does not match this game.");
    const prompt = parseRevisionPrompt(body.prompt);
    const limitError = () => new HttpError(409, "revision_limit", `You have used all ${REVISION_LIMITS.perGame} edits for this game.`);
    const brokenError = () => new HttpError(409, "revision_broken", ATTEMPTS_USED);
    if (overEdits(await editsUsed(storage, game0))) throw limitError();
    if (overJobs(await revisionJobsStarted(storage, game0.id))) throw brokenError();
    const running = () => new HttpError(409, "revision_running", "This game is being changed already. Wait for that change to finish.");
    // A live revision answers at once; a stale `revisingJobId` is cleared (and its job ended) here so it cannot block anything.
    if (await activeRevision(deps, game0)) throw running();
    const tries = `revtry#${game0.id}#${dayKey()}`;
    const triesError = () =>
      new HttpError(429, "rate_limited", `You have asked for ${REVISION_LIMITS.attemptsPerDay} changes to this game today. Please come back tomorrow.`);
    if ((await storage.getCounter(tries)) >= REVISION_LIMITS.attemptsPerDay) throw triesError();
    await assertBudget(storage, config);
    // Counted before the content check, whatever comes of the request: this game's attempts today, and this
    // address's attempts today across every game it holds a token for (so one person with many games cannot use
    // up the day's budget for everyone).
    if ((await storage.addToCounter(tries, 1, COUNTER_TTL_SECONDS)) > REVISION_LIMITS.attemptsPerDay) throw triesError();
    const ip = clientIp(config, request, ctx?.clientIp);
    if ((await storage.addToCounter(`revip#${ip}#${dayKey()}`, 1, COUNTER_TTL_SECONDS)) > config.maxRevisionsPerIpPerDay) {
      throw new HttpError(429, "rate_limited", `You have asked for ${config.maxRevisionsPerIpPerDay} changes to games today. Please come back tomorrow.`);
    }
    // The content check (moderation and a model call) runs BEFORE the lock is taken: if this request dies during
    // it, no lock is left behind to refuse the creator's next request with nothing running.
    const model = game0.jobId ? (await storage.getJob(game0.jobId))?.model : undefined;
    const checked = await checkText(prompt, model);

    const lock = await takeRevisionLock(storage, game0.id);
    if (lock === null) throw running();
    // Code review 5, finding 3: the job is written first, reserved (the worker never runs it), then the edit is
    // taken on the job's own slot, then the job is made runnable (revise/end.ts, "Why slots"). Once the job
    // exists, every failure ends it through endRevisionJob: one ending path, the lock given back once.
    let job: StoredJob;
    let fresh: StoredGame;
    try {
      const g = await storage.getGame(game0.id);
      if (!g) throw notFound("That game does not exist.");
      fresh = g;
      // Under the lock: bring a count kept on an old record into the counter before taking one.
      await seedEditsUsed(storage, fresh);
      if (overEdits(await editsUsed(storage, fresh))) throw limitError();
      // The job's slot. Never given back, even when this request fails: another request may hold the next one.
      const slot = await storage.addToCounter(jobsCounter(fresh.id), 1, REVISION_COUNT_TTL_SECONDS);
      if (slot > REVISION_LIMITS.jobsPerGame) throw brokenError();
      const now = Date.now();
      job = {
        id: newId(),
        status: "running",
        prompt,
        ...(model ? { model } : {}),
        // `n` is known once the edit is taken; a reserved job is never shown to anyone.
        revision: { gameId: fresh.id, n: 0 },
        gameId: fresh.id,
        editTokenHash: fresh.editTokenHash,
        stages: revisionStages(),
        pct: 2,
        reveal: {},
        cost: { usd: checked.usd, tokensIn: 0, tokensOut: 0, images: 0 },
        createdAt: now,
        updatedAt: now,
        ip,
        revisionLock: lock,
        revisionSlot: slot,
        revisionReserved: true,
      };
      await storage.putJob(job);
    } catch (err) {
      await releaseRevision(deps, game0.id, lock);
      throw err;
    }
    /** Ends the reserved job (the lock and anything taken given back, once) and answers with `err`. */
    const abandon = async (err: unknown): Promise<never> => {
      if (!(err instanceof HttpError)) console.error(`[gen/server] revision job ${job.id}: could not be started`, err);
      try {
        await endRevisionJob(deps, job, {
          status: "failed", outcome: "failed", error: REVISION_NOT_STARTED, refund: true,
          failure: { stage: "intake", kind: "storage", error: "Error", seconds: 0 },
        });
      } catch (end) {
        console.error(`[gen/server] revision job ${job.id}: could not end it; the stale rule will`, end);
      }
      throw err instanceof HttpError ? err : new HttpError(503, "unavailable", REVISION_NOT_STARTED);
    };
    let game: StoredGame;
    try {
      // Any concurrent write would make a single conditional put lose: retry on the newest record (updateGame).
      const jobId = job.id;
      game = (await updateGame(deps, fresh.id, (g) => ({ ...g, revisingJobId: jobId }))) ?? fresh;
      // Take the edit on the job's slot, then read the sum: of two requests at once, the later adder sees both.
      await storage.addToCounter(slotCounter(fresh.id, job.revisionSlot!), 1, REVISION_COUNT_TTL_SECONDS);
      const n = await editsUsed(storage, fresh);
      if (n > REVISION_LIMITS.perGame) throw limitError();
      const runnable: StoredJob = { ...job, revision: { gameId: fresh.id, n }, updatedAt: Date.now() };
      delete runnable.revisionReserved;
      // Conditional: a job someone ended meanwhile stays ended.
      if (!(await storage.putJob(runnable, { ifStatus: "running" }))) throw new Error("the reserved revision job was ended before it could run");
      job = runnable;
    } catch (err) {
      return abandon(err);
    }
    try {
      await launcher.launch(job.id, ctx);
    } catch (err) {
      console.error(`[gen/server] could not launch revision job ${job.id}`, err);
      // Ended once, through the same path as the worker: if the launch did go through after all, the worker finds the job ended and does nothing.
      await endRevisionJob(deps, job, {
        status: "failed", outcome: "failed", error: REVISION_FAILED, refund: true,
        failure: { stage: "intake", kind: "internal", error: "Error", seconds: 0 },
      });
      job = (await storage.getJob(job.id)) ?? job;
      game = (await storage.getGame(game.id)) ?? game;
    }
    return json(200, { job: publicJob(job), game: publicGame(game, await revisionInfo(game)) });
  }


  async function listGames(url: URL): Promise<Response> {
    const limit = parseLimit(url.searchParams.get("limit"));
    const before = parseBefore(url.searchParams.get("before"));
    // One more than asked for tells whether an older page exists, without a second query.
    const found = await storage.listPublishedGames(limit + 1, before);
    const games = found.slice(0, limit);
    const last = games[games.length - 1];
    return json(200, { games: games.map((g) => publicGame(g)), ...(found.length > limit && last ? { next: last.publishedAt ?? last.createdAt } : {}) });
  }

  async function publishGame(id: string, request: Request, url: URL): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    const token = presentedToken(request, url, body);
    if (!token) throw new HttpError(401, "unauthorized", "Publishing needs the edit token.");
    if (!tokenMatches(token, game.editTokenHash)) throw new HttpError(403, "forbidden", "That edit token does not match this game.");

    // Games finished since automatic publishing are already out; this route remains for drafts made before it.
    // Asked again for a published game it changes nothing: new versions come from a revision or a controls save.
    if (game.published) return json(200, { game: publicGame(game) });
    const bytes = await storage.getFile(game.draftKey);
    if (!bytes) throw notFound("That game's files are missing.");
    const bundle = JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
    const { game: published } = await publishVersion(deps, { gameId: game.id, bundle, reason: "manual" });
    return json(200, { game: publicGame(published) });
  }

  /**
   * POST /api/games/:id/controls: the creator saves bindings as the game's own (controls/save.ts).
   * The token comes from the `x-edit-token` header only (code review 5): a token in the body or
   * the query is ignored, so it never lands in a logged URL or body. No model call and no spend.
   */
  async function saveControls(id: string, request: Request): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    const header = request.headers.get("x-edit-token");
    const token = header ? header : undefined;
    // A page loaded before this route took the token from the header only still sends it in the
    // body: it gets a line the creator can act on, never a silent failure.
    if (!token && typeof body.editToken === "string" && body.editToken) {
      throw new HttpError(401, "unauthorized", "This page is out of date. Reload it, then save the controls again.");
    }
    if (!token) throw new HttpError(401, "unauthorized", "Saving the game's controls needs the edit token in the x-edit-token header.");
    if (!tokenMatches(token, game.editTokenHash)) throw new HttpError(403, "forbidden", "That edit token does not match this game.");
    return json(200, { game: publicGame(await saveGameControls(deps, game, body.controls)) });
  }

  /** POST /api/games/:id/feedback: a player's feedback on a game. Nothing about the sender is stored. */
  async function sendFeedback(id: string, request: Request, ctx: ApiContext | undefined): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const parsed = parseFeedback(body);
    if (typeof parsed === "string") throw badRequest(parsed);
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    const ip = clientIp(config, request, ctx?.clientIp);
    if ((await storage.addToCounter(`fbip#${ip}#${dayKey()}`, 1, COUNTER_TTL_SECONDS)) > FEEDBACK_LIMITS.perIpPerDay) {
      throw new HttpError(429, "rate_limited", "You have sent a lot of feedback today. Please come back tomorrow.");
    }
    const entry: FeedbackEntry = { id: newId(), gameId: game.id, version: game.version, at: Date.now(), ...parsed };
    await storage.putFeedback(entry);
    return json(200, { ok: true });
  }

  /** GET /api/feedback: every piece of feedback, newest first, with its game. Operator-only (config.feedbackKey). */
  async function listFeedback(request: Request, url: URL): Promise<Response> {
    if (config.feedbackKey) {
      const given = (request.headers.get("x-feedback-key") ?? url.searchParams.get("key") ?? "").trim().toLowerCase();
      if (given !== config.feedbackKey.toLowerCase()) throw new HttpError(401, "unauthorized", "The feedback list needs its key.");
    }
    const raw = Number(url.searchParams.get("limit"));
    const limit = Number.isInteger(raw) && raw > 0 ? Math.min(raw, FEEDBACK_LIMITS.maxList) : FEEDBACK_LIMITS.maxList;
    const entries = await storage.listFeedback(limit);
    const games = new Map<string, StoredGame | null>();
    const items: FeedbackListItem[] = [];
    for (const e of entries) {
      if (!games.has(e.gameId)) games.set(e.gameId, await storage.getGame(e.gameId));
      const g = games.get(e.gameId);
      items.push({ ...e, title: g?.title ?? "(deleted game)", tagline: g?.tagline ?? "", synopsis: g?.synopsis ?? "", thumbUrl: g?.thumbUrl ?? "" });
    }
    return json(200, { feedback: items });
  }

  async function serveFile(path: string, request: Request): Promise<Response> {
    if (!(storage instanceof LocalStorage)) throw notFound();
    const decoded = decodeURIComponent(path);
    const bytes = await storage.readPublic(decoded);
    if (!bytes) throw notFound();
    const immutable = !decoded.startsWith("lib/manifest.json");
    return new Response(request.method === "HEAD" ? null : bytes.slice(), {
      status: 200,
      headers: {
        "content-type": mimeForKey(decoded),
        "cache-control": immutable ? "public, max-age=3600" : "no-cache",
        "access-control-allow-origin": "*",
        "cross-origin-resource-policy": "cross-origin",
      },
    });
  }

  async function route(request: Request, url: URL, ctx: ApiContext | undefined): Promise<Response> {
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const m = request.method.toUpperCase();
    const parts = path.split("/").filter(Boolean); // ["api", ...]
    if (parts[0] !== "api") throw notFound();
    const [, resource, id, action] = parts;

    const allow = (...methods: string[]) => {
      if (!methods.includes(m)) throw new HttpError(405, "method_not_allowed", `Use ${methods.join(" or ")}.`);
    };

    if (resource === "health" && parts.length === 2) {
      allow("GET");
      // `accessCode: true` tells the web app to ask for the code before a game is made;
      // `models` lists the choices beside the default that this server can run;
      // `telemetry: true` tells the player to record play and show the notice.
      const health: ApiHealth = {
        ok: true,
        storage: storage.kind,
        pipeline: pipeline.name,
        ...(config.createAccessCode ? { accessCode: true } : {}),
        ...(config.models.length ? { models: [...config.models] } : {}),
        ...(config.telemetry ? { telemetry: true } : {}),
      };
      return json(200, health);
    }
    if (resource === "files" && parts.length > 2) {
      allow("GET", "HEAD");
      return serveFile(parts.slice(2).join("/"), request);
    }
    // [method, handler] per route shape; "answers" is the plan's older name for "start".
    const routes: Record<string, [string, () => Promise<Response>] | undefined> = {
      "jobs/": ["POST", () => createJob(request, ctx)],
      "jobs/:id": ["GET", () => getJob(id, request, url)],
      "jobs/:id/start": ["POST", () => startJob(id, request, ctx)],
      "jobs/:id/answers": ["POST", () => startJob(id, request, ctx)],
      "jobs/:id/shots": ["POST", () => postShots(id, request)],
      "jobs/:id/shots/started": ["POST", () => postShotsStarted(id)],
      "jobs/:id/approve": ["POST", () => approveJob(id, request, url, ctx)],
      "games/": ["GET", () => listGames(url)],
      "games/:id": ["GET", () => getGame(id, request, url)],
      "games/:id/revise": ["POST", () => reviseGame(id, request, url, ctx)],
      "games/:id/publish": ["POST", () => publishGame(id, request, url)],
      "telemetry/": ["POST", () => postTelemetry(request, ctx)],
      "games/:id/controls": ["POST", () => saveControls(id, request)],
      "games/:id/feedback": ["POST", () => sendFeedback(id, request, ctx)],
      "feedback/": ["GET", () => listFeedback(request, url)],
    };
    if (parts.length > 5) throw notFound();
    const shape = parts.length === 2 ? `${resource}/` : `${resource}/:id${action ? `/${parts.slice(3).join("/")}` : ""}`;
    const found = routes[shape];
    if (!found) throw notFound();
    allow(found[0]);
    return found[1]();
  }

  return async function handle(request, ctx) {
    const cors = corsHeaders(config, request);
    if (request.method.toUpperCase() === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return errorResponse(badRequest("Bad URL."), cors);
    }
    try {
      const res = await route(request, url, ctx);
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (err) {
      if (err instanceof HttpError) return errorResponse(err, cors);
      console.error(`[gen/server] ${request.method} ${url.pathname} failed`, err);
      return errorResponse(new HttpError(500, "internal", "Something went wrong on our side. Please try again."), cors);
    }
  };
}
