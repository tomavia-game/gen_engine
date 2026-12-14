import { PLAN_LIMITS, type ApiHealth, type GameBundle, type GameRecord, type Job, type MatureTheme, type ModelChoice } from "@gen/spec";
import type { ApiContext, ServerDeps } from "./deps";
import { HttpError, badRequest, conflict, notFound, refused } from "./errors";
import { assertAccessCode, assertBudget, recordSpend, takeIpSlot } from "./guards";
import { LIMITS, clientIp, corsHeaders, errorResponse, json, readJson } from "./http";
import { addCost } from "./jobs/host";
import { FAILED_MESSAGE } from "./jobs/run";
import { initialStages } from "./jobs/stages";
import { mimeForKey } from "./keys";
import { publishVersion } from "./publish";
import { LocalStorage } from "./storage/local";
import type { StoredGame, StoredJob } from "./storage/types";
import { ID_RE, hashToken, newEditToken, newId, tokenMatches } from "./util";
import { saveGameControls } from "./controls/save";
import { confirmMature, matureFromIntake } from "./mature";
import { effectiveModel, jobEnv } from "./models";
import { createTelemetryRoute } from "./telemetry";
import { parseAnswers, parseControls, parseFlag, parseLimit, parseMature, parseModel, parsePrompt, parseShots, parseStartControls, parseText } from "./validate";

/** A running job that has not been updated for this long is treated as dead (worker timeout is 15 min). */
const STALE_JOB_MS = 17 * 60_000;

export type ApiHandler = (request: Request, ctx?: ApiContext) => Promise<Response>;

/** Public view of a stored job. The edit token is included only when the caller proved they hold it. */
function publicJob(job: StoredJob, editToken?: string): Job {
  const { editTokenHash: _h, ip: _ip, intake: _i, seed: _s, phase: _p, planState: _ps, planChanges: _pc, controls: _c, ...rest } = job;
  return editToken ? { ...rest, editToken } : rest;
}

function publicGame(g: StoredGame): GameRecord {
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
  };
}

function presentedToken(request: Request, url: URL, body?: Record<string, unknown>): string | undefined {
  const t = body?.editToken ?? request.headers.get("x-edit-token") ?? url.searchParams.get("editToken");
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
    if ((job.status === "running" || job.status === "needs_shots") && Date.now() - job.updatedAt > STALE_JOB_MS) {
      job = { ...job, status: "failed", error: FAILED_MESSAGE, updatedAt: Date.now() };
      await storage.putJob(job);
    }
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

  async function getGame(id: string): Promise<Response> {
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    return json(200, { game: publicGame(game) });
  }

  async function listGames(url: URL): Promise<Response> {
    const limit = parseLimit(url.searchParams.get("limit"));
    const games = await storage.listPublishedGames(limit);
    return json(200, { games: games.map(publicGame) });
  }

  async function publishGame(id: string, request: Request, url: URL): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    const token = presentedToken(request, url, body);
    if (!token) throw new HttpError(401, "unauthorized", "Publishing needs the edit token.");
    if (!tokenMatches(token, game.editTokenHash)) throw new HttpError(403, "forbidden", "That edit token does not match this game.");

    // Games finished since automatic publishing are already out; this route remains for drafts made before it.
    const bytes = await storage.getFile(game.draftKey);
    if (!bytes) throw notFound("That game's files are missing.");
    const bundle = JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
    const { game: published } = await publishVersion(deps, { gameId: game.id, bundle, reason: "manual" });
    return json(200, { game: publicGame(published) });
  }

  /**
   * POST /api/games/:id/controls: the creator saves bindings as the game's own (controls/save.ts).
   * The same token checks as publishing; no model call and no spend.
   */
  async function saveControls(id: string, request: Request, url: URL): Promise<Response> {
    const body = await readJson(request, LIMITS.json);
    const game = await storage.getGame(checkId(id));
    if (!game) throw notFound("That game does not exist.");
    const token = presentedToken(request, url, body);
    if (!token) throw new HttpError(401, "unauthorized", "Saving the game's controls needs the edit token.");
    if (!tokenMatches(token, game.editTokenHash)) throw new HttpError(403, "forbidden", "That edit token does not match this game.");
    return json(200, { game: publicGame(await saveGameControls(deps, game, body.controls)) });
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
      "jobs/:id/approve": ["POST", () => approveJob(id, request, url, ctx)],
      "games/": ["GET", () => listGames(url)],
      "games/:id": ["GET", () => getGame(id)],
      "games/:id/publish": ["POST", () => publishGame(id, request, url)],
      "telemetry/": ["POST", () => postTelemetry(request, ctx)],
      "games/:id/controls": ["POST", () => saveControls(id, request, url)],
    };
    if (parts.length > 4) throw notFound();
    const shape = parts.length === 2 ? `${resource}/` : `${resource}/:id${action ? `/${action}` : ""}`;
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
