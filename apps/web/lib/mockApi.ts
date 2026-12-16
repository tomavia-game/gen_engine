/**
 * In-memory mock of the @gen/server API, used when NEXT_PUBLIC_MOCK_API=1.
 *
 * It implements the same routes and shapes as `handleApi` (see @gen/spec
 * api.ts) using the fixture games, and simulates the pipeline over about 20
 * seconds, including the `needs_shots` hand-off. Job state is derived from
 * timestamps on every read, so it behaves sensibly across reloads and polls.
 *
 * Also serves a tiny fake CDN under /api/mock-cdn/ for bundles and title cards.
 *
 * Prompt hooks for testing: "[refuse]" makes intake refuse, "[fail]" makes the
 * playtest fail, "[repair]" adds a repair round, "[reuse]" reports what the game reused from
 * similar published games (`job.reuse`), and "[draft]" leaves the finished game as an old
 * unpublished draft (version 0), as games made before automatic publishing are. Every other
 * finished game is published at once (version 1, listed), as the server does. Obvious words for mature themes
 * (guns, police, crime, drugs, gore, swearing) are reported as `job.mature`, and
 * starting with `mature: true` makes a game marked mature.
 *
 * The design sheet and plan review (docs/FLESHOUT.md, O1) as the server does them: the
 * questions have kinds, groups and help; `notes` and change requests containing "refuse"
 * are refused with a 422; with `review: true` the plan appears after a few seconds and
 * POST /approve revises it (at most PLAN_LIMITS.rounds times) or starts the build.
 *
 * GET /health offers the model choices in MOCK_API_MODELS (comma-separated, default
 * "savant"; set it empty to offer none). A job created with an offered `model` reports
 * it as `job.model`; an unoffered one runs on the default, as the server does. With
 * MOCK_API_ACCESS_CODE set, health asks for an access code and POST /jobs checks it.
 *
 * Revising a finished game (revision.ts) as the server does it: POST /games/:id/revise with
 * the edit token starts a revision job of a few simulated stages (about 12 seconds at
 * speed 1; MOCK_API_REVISE_SECONDS changes it). Request hooks, as the fixture pipeline's:
 * "refuse" -> 422 at once; "impossible" -> unsupported with suggestions; "unproven";
 * "nothing" -> unchanged; "explode" -> failed; "latelimit" -> refused after the rewrite and the
 * playtest; anything else publishes the next version (a history entry, `used` + 1). As on the server,
 * only a published edit uses one of the REVISION_LIMITS.perGame edits (409 `revision_limit`); every
 * other ending uses none and is not listed (an ended job says which in `revision.counted`). At most
 * REVISION_LIMITS.jobsPerGame attempts of any outcome (409 `revision_broken`; GET reports
 * `attempts` and `attemptLimit`), one running at a time
 * (409 `revision_running`), REVISION_LIMITS.attemptsPerDay requests a day (429). GET /games/:id
 * returns `revisions` only with the edit token in `x-edit-token`.
 */
import { PLAN_LIMITS, PROFILE_FOR, REVISION_LIMITS, TEST_PLAYER, TEST_PLAYER_NOTE, revisionCounts, type ApiHealth, type GameBundle, type GamePlan, type GameRecord, type Job, type MatureInfo, type ModelChoice, type MatureTheme, type OnboardingQuestion, type Reveal, type Shot, type RevisionEntry, type RevisionInfo, type StageId, type StageStatus, controlIssues, controlKind, fitControls, sparseControls, controlsEmpty, type ControlsSpec, type Difficulty } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { titleCardSvg } from "./mockArt";

type FixtureKey = "side_emberwake" | "top_lanternfox";

interface MockJob {
  id: string;
  prompt: string;
  fixture: FixtureKey;
  art: string;
  editToken: string;
  createdAt: number;
  summary: string;
  /** #8: a kind of game the engine cannot make yet (mock: "tower defense" in the prompt). */
  notice?: string;
  questions: OnboardingQuestion[];
  refused?: string;
  answers?: Record<string, string>;
  startedAt?: number;
  shotsAt?: number;
  shots?: Shot[];
  failAtVerify: boolean;
  repair: boolean;
  /** "[reuse]": the job reports what it reused from similar published games. */
  reuse: boolean;
  /** "[draft]": the game stays an unpublished draft, like one made before automatic publishing. */
  draft: boolean;
  gameId?: string;
  mature?: MatureInfo;
  notes?: string;
  /** Plan review: when the current plan is (or was) ready, the revisions asked for and the count. */
  review?: boolean;
  planReadyAt?: number;
  planChanges?: string[];
  planRound?: number;
  /** Set only when the job runs on an offered model other than the default. */
  model?: ModelChoice;
  /** The design sheet's controls, as the server stores them. */
  controls?: ControlsSpec;
}

interface MockGame {
  record: GameRecord;
  fixture: FixtureKey;
  editToken: string;
  title: string;
  tagline: string;
  /** Counted edits, oldest first; the running one; requests made (for the daily cap). */
  history?: RevisionEntry[];
  activeRevision?: string;
  attempts?: number[];
  /** Revision jobs started for this game, any outcome (the server's `revjobs#<gameId>`). */
  jobs?: number;
  /** The game's own controls (POST /games/:id/controls); the fake CDN serves them in the bundle. */
  controls?: ControlsSpec;
}

/** A revision job of a game: derived from timestamps on every read, like a build job. */
interface MockRevision {
  id: string;
  gameId: string;
  n: number;
  prompt: string;
  startedAt: number;
  /** "refused" here is the late kind: the whole-game limits check after the rewrite and the playtest, which uses an edit (code review 5, finding 1). */
  ends: "published" | "unsupported" | "unproven" | "unchanged" | "failed" | "refused";
  /** Set once its result was applied to the game (published) or the game was released. */
  settled?: boolean;
  version?: number;
  changes?: string[];
  /** It took one of the game's edits when it ended (published, and no other edit counted first). */
  counted?: boolean;
  /** A published result dropped because another edit was counted first. */
  superseded?: boolean;
}

interface MockDb {
  jobs: Map<string, MockJob>;
  games: Map<string, MockGame>;
  revisions: Map<string, MockRevision>;
}

/** Scales the whole simulated timeline (tests use a large value). */
const SPEED = Number(process.env.MOCK_API_SPEED ?? "1") || 1;

const STAGE_LABELS: Record<StageId, string> = {
  intake: "Reading your idea",
  brief: "Drafting the design",
  skeleton: "Laying out the world",
  fill: "Writing and painting",
  assets: "Choosing the art",
  verify: "Playtesting",
  repair: "Mending what broke",
  publish: "Binding the book",
};

/** Seconds after start. Verify pauses at `shotsWait` until the client uploads shots. */
const T = {
  brief: [0, 3.5],
  skeleton: [3.5, 8],
  fill: [8, 13.5],
  assets: [9, 14],
  verifyStart: 14,
  shotsWait: 16.5,
  verifyAfterShots: 1.5,
  repair: 2.5,
  publish: 1.5,
  reveals: { title: 2.6, cast: 5.5, regions: 7, card: 11, notes: [4, 8.5, 12, 15] },
} as const;

/** Read per request so tests can change them. */
function mockModels(): ModelChoice[] {
  const raw = process.env.MOCK_API_MODELS ?? "savant";
  return raw.split(",").map((m) => m.trim()).filter((m): m is ModelChoice => m === "savant");
}
const mockAccessCode = () => process.env.MOCK_API_ACCESS_CODE ?? "";

const WEIGHTS: Record<StageId, number> = { intake: 5, brief: 15, skeleton: 20, fill: 22, assets: 10, verify: 15, repair: 0, publish: 13 };

function db(): MockDb {
  const g = globalThis as unknown as { __genMockDb?: MockDb };
  if (!g.__genMockDb) g.__genMockDb = seed();
  // A db kept across a hot reload from before revisions existed.
  g.__genMockDb.revisions ??= new Map();
  return g.__genMockDb;
}

const rid = (n = 10) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");

/* -------------------------------------------------------------- seed data */

const SEED_GAMES: { id: string; fixture: FixtureKey; art: string; title: string; tagline: string; synopsis?: string; hoursAgo: number; themes?: MatureTheme[] }[] = [
  { id: "emberwake", fixture: "side_emberwake", art: "ember", title: "", tagline: "", hoursAgo: 1 },
  { id: "last-lantern-route", fixture: "top_lanternfox", art: "lantern", title: "", tagline: "", hoursAgo: 3 },
  { id: "moth-and-marrow", fixture: "side_emberwake", art: "moth", title: "Moth & Marrow", tagline: "A paper moth crosses a forest that only exists at dusk.", hoursAgo: 7 },
  { id: "harbor-heat", fixture: "top_lanternfox", art: "tide", title: "Harbor Heat", tagline: "Run the night shift for the dock gang and stay ahead of the patrol cars.", hoursAgo: 12, themes: ["violence", "guns", "crime", "police"] },
  { id: "tidewalker", fixture: "top_lanternfox", art: "tide", title: "Tidewalker", tagline: "Keep the lighthouse lit while the sea climbs the stairs.", hoursAgo: 20 },
  { id: "clockwork-orchard", fixture: "top_lanternfox", art: "orchard", title: "The Clockwork Orchard", tagline: "Wind the trees before the harvest stops forever.", hoursAgo: 30 },
  { id: "saltglass-keep", fixture: "side_emberwake", art: "saltglass", title: "Saltglass Keep", tagline: "Climb a tower of frozen sea to ask the moon a question.", hoursAgo: 52 },
];

function seed(): MockDb {
  const games = new Map<string, MockGame>();
  const now = Date.now();
  for (const s of SEED_GAMES) {
    const spec = FIXTURES[s.fixture];
    const title = s.title || spec.meta.title;
    const tagline = s.tagline || spec.meta.tagline;
    games.set(s.id, {
      fixture: s.fixture,
      editToken: rid(24),
      title,
      tagline,
      record: makeRecord(s.id, spec, s.fixture, s.art, title, tagline, true, now - s.hoursAgo * 3_600_000, s.themes ? { themes: s.themes, confirmed: true } : undefined),
    });
  }
  return { jobs: new Map(), games, revisions: new Map() };
}

function makeRecord(id: string, spec: GameSpec, fixture: FixtureKey, art: string, title: string, tagline: string, published: boolean, createdAt: number, mature?: MatureInfo, difficulty: Difficulty = spec.meta.difficulty): GameRecord {
  // As the server: a published game has version 1 or more; an old draft has version 0.
  return {
    ...(mature?.confirmed ? { mature: true, themes: mature.themes } : {}),
    difficulty,
    id,
    title,
    tagline,
    synopsis: spec.meta.synopsis,
    view: spec.meta.view,
    render: spec.meta.render,
    version: published ? 1 : 0,
    specUrl: `/api/mock-cdn/bundles/${fixture}.json`,
    assetsUrl: `/api/mock-cdn/bundles/${fixture}.json`,
    thumbUrl: `/api/mock-cdn/art/${art}.svg`,
    published,
    createdAt,
  };
}

/* ----------------------------------------------------------------- intake */

const TOP_WORDS = /\b(top[- ]?down|dungeon|crawl|arena|surviv|waves?|town|village|garden|maze|library|letters?|deliver|farm|island)/i;

function intake(prompt: string): MockJob {
  const fixture: FixtureKey = TOP_WORDS.test(prompt) ? "top_lanternfox" : "side_emberwake";
  const spec = FIXTURES[fixture];
  const arts = fixture === "top_lanternfox" ? ["lantern", "tide", "orchard"] : ["ember", "moth", "saltglass"];
  const idea = prompt.trim().replace(/\s+/g, " ").replace(/\[(refuse|fail|repair|reuse|draft)\]/gi, "").trim().replace(/[.!?]+$/, "");
  const lower = idea.charAt(0).toLowerCase() + idea.slice(1);
  const kind = spec.meta.view === "side" ? "A side-on action platformer" : "A top-down adventure";
  const job: MockJob = {
    id: `job_${rid()}`,
    prompt,
    fixture,
    art: `${arts[hash(prompt) % arts.length]}-${(hash(prompt) % 97) + 1}`,
    editToken: rid(24),
    createdAt: Date.now(),
    summary: `${kind}: ${lower.length > 150 ? lower.slice(0, 147) + "…" : lower}.`,
    questions: questionsFor(spec.meta.view, prompt),
    failAtVerify: /\[fail\]/i.test(prompt),
    repair: /\[repair\]/i.test(prompt),
    reuse: /\[reuse\]/i.test(prompt),
    draft: /\[draft\]/i.test(prompt),
    ...(/tower[\s-]*defen[cs]e/i.test(prompt) ? { notice: 'We can\'t make tower defense yet: there is no placing and upgrading towers along a path. The closest we can make is "Survivor arena". Pick it below or change your idea.' } : {}),
  };
  const themes = MOCK_THEMES.filter(([, re]) => re.test(prompt)).map(([t]) => t);
  if (themes.length) job.mature = { themes, confirmed: false };
  if (/\[refuse\]/i.test(prompt)) {
    job.refused =
      "We can't make this one. Games here stay clear of graphic real-world harm, but the heart of your idea might work with a different angle.";
  }
  return job;
}

const MOCK_THEMES: [MatureTheme, RegExp][] = [
  ["violence", /\b(murder|shoot-?out)/i],
  ["guns", /\b(guns?|pistols?|shotguns?|rifles?)\b/i],
  ["crime", /\b(crime|gangs?|heists?|robbery)\b/i],
  ["police", /\b(police|cops?)\b/i],
  ["drugs", /\bdrugs?\b/i],
  ["gore", /\bgor(e|y)\b/i],
  ["language", /\bswearing\b/i],
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const MOCK_HARD = /\b(hard|brutal|punishing|challenging)\b/i;
const MOCK_EASY = /\b(easy|relaxing|cosy|cozy|for (a |my )?(kid|child))\b/i;
const DIFFICULTIES: readonly Difficulty[] = ["relaxed", "standard", "tough"];

/** What the human stage of verification would say, as the server's fixture pipeline words it. */
export function mockPlaytestLine(difficulty: Difficulty, boss: string | undefined): string {
  const level = { relaxed: "relaxed", standard: "balanced", tough: "tough" }[difficulty];
  // The engine's own words for who played (TEST_PLAYER in @gen/spec), with what a test player is said once.
  const who = `our ${TEST_PLAYER[PROFILE_FOR[difficulty]]}, ${TEST_PLAYER_NOTE},`;
  const tries = { relaxed: "first", standard: "second", tough: "third" }[difficulty];
  return boss ? `Playtested for a ${level} game: ${who} beat ${boss} on the ${tries} try.` : `Playtested for a ${level} game: ${who} finished it.`;
}

function questionsFor(view: "side" | "top", prompt = ""): OnboardingQuestion[] {
  const feel: OnboardingQuestion =
    view === "side"
      ? {
          id: "movement",
          text: "How should moving feel?",
          options: [
            { id: "floaty", label: "Floaty and forgiving", hint: "Long jumps, gentle landings" },
            { id: "snappy", label: "Snappy and precise", hint: "Tight control, quick turns" },
            { id: "heavy", label: "Weighty", hint: "Every jump is a commitment" },
          ],
          default: "snappy",
        }
      : {
          id: "combat",
          text: "How do you like to fight?",
          options: [
            { id: "close", label: "Up close", hint: "Swings and combos" },
            { id: "ranged", label: "From a distance", hint: "Aim and keep moving" },
            { id: "avoid", label: "Mostly avoid it", hint: "Sneak, explore, talk" },
          ],
          default: "close",
        };
  return [
    {
      id: "mood",
      kind: "one",
      group: "Story",
      help: "Sets the look, the music and the mood of the writing.",
      text: "What mood are we after?",
      options: [
        { id: "cozy", label: "Cozy", hint: "Warm, gentle, lots to find" },
        { id: "adventurous", label: "Adventurous" },
        { id: "eerie", label: "Eerie" },
        { id: "frantic", label: "Frantic", hint: "Fast and loud" },
      ],
      default: "adventurous",
    },
    { ...feel, kind: "one", group: "Play", help: "Decides how it feels in your hands." },
    {
      // Always asked, up front, as on the real sheet.
      id: "difficulty",
      kind: "one",
      group: "Play",
      help: "Sets how forgiving fights and timers are. The game is playtested with this setting before you get it.",
      text: "How challenging should it be?",
      options: [
        { id: "relaxed", label: "Relaxed", hint: "For someone new to games. Gentle enemies, plenty of second chances." },
        { id: "standard", label: "Balanced", hint: "For someone who plays now and then. A fair challenge most players finish." },
        { id: "tough", label: "Tough", hint: "For practised players. Hard fights and tricky jumps." },
      ],
      default: MOCK_HARD.test(prompt) ? "tough" : MOCK_EASY.test(prompt) ? "relaxed" : "standard",
    },
    {
      id: "camera",
      kind: "one",
      group: "World",
      help: "The camera the game starts in.",
      text: "How should the camera follow you?",
      options: [
        { id: "overhead", label: "From above", hint: "A raised view of you and the streets around: the widest view." },
        { id: "chase", label: "Behind your shoulder", hint: "Third person, just behind you; turn the view with the mouse or right stick." },
        { id: "first", label: "Through your eyes", hint: "First person: look around with the mouse or right stick and aim where you look." },
      ],
      default: "chase",
    },
    {
      id: "length",
      kind: "one",
      group: "Play",
      help: "Sets the play time, and with it the number of places and quests.",
      advanced: true,
      text: "How long is one sitting?",
      options: [
        { id: "short", label: "About 5 minutes" },
        { id: "medium", label: "About 12 minutes" },
        { id: "long", label: "Half an hour" },
      ],
      default: "medium",
    },
    {
      id: "features",
      kind: "many",
      max: 3,
      group: "Systems",
      help: "Optional systems. Anything left unticked is left out.",
      advanced: true,
      text: "Which extra systems should the world have?",
      options: [
        { id: "interiors", label: "Buildings to search", hint: "Ordinary buildings can be entered and searched." },
        { id: "bystanders", label: "People who talk back", hint: "People in the street answer and react." },
        { id: "side_jobs", label: "Side jobs for cash", hint: "Repeatable paid work." },
        { id: "animals", label: "Animals to hunt and tame", hint: "Wild animals, pets and steeds." },
      ],
      default: "interiors,bystanders",
    },
    { id: "notes", kind: "text", max: PLAN_LIMITS.notesChars, group: "Story", help: "A character, a place, a rule, a twist: we follow it where it fits the game.", text: "Anything else we should know?", options: [], default: "" },
  ];
}

/* ------------------------------------------------------------ plan review */

const PLAN_SECONDS = 3;

function planFor(m: MockJob): GamePlan {
  const spec = FIXTURES[m.fixture];
  const seedGame = SEED_GAMES.find((s) => s.art === m.art.split("-")[0] && s.title);
  return {
    title: seedGame?.title || spec.meta.title,
    pitch: [spec.meta.synopsis, ...(m.planChanges ?? []).map((c) => `Changed as you asked: ${c}`)].join(" "),
    loop: spec.brief.loop,
    view: spec.meta.view,
    places: spec.regions.map((r) => ({ name: r.name, about: `A ${r.biome.replace(/_/g, " ")} region.` })),
    cast: spec.npcs.slice(0, 6).map((n) => ({ name: n.name, role: n.role, about: n.bible.personality })),
    story: spec.quests.filter((q) => q.main).flatMap((q) => q.stages).slice(0, 6).map((st, i) => ({ title: `Part ${i + 1}`, about: st.text })),
    systems: ["Fights and a boss at the end", "Things to find on the way"],
    minutes: spec.meta.minutes,
    ...(m.notes ? { caveats: [`Your note: ${m.notes.slice(0, 120)}`] } : {}),
  };
}

const REFUSED_TEXT = /\brefuse\b/i;

/* ------------------------------------------------------------- simulation */

function stage(id: StageId, status: StageStatus["status"], ms?: number, note?: string): StageStatus {
  return { id, label: STAGE_LABELS[id], status, ms, note };
}

/** Span [a, b] seconds after start at elapsed t: status, fraction done, duration ms. */
function span(t: number, a: number, b: number): { status: StageStatus["status"]; frac: number; ms?: number } {
  if (t < a) return { status: "pending", frac: 0 };
  if (t >= b) return { status: "done", frac: 1, ms: Math.round((b - a) * 1000) };
  return { status: "running", frac: (t - a) / (b - a) };
}

function revealFor(m: MockJob, t: number): Reveal {
  const spec = FIXTURES[m.fixture];
  const seedGame = SEED_GAMES.find((s) => s.art === m.art.split("-")[0] && s.title);
  const r: Reveal = {};
  if (t >= T.reveals.title) {
    r.title = seedGame?.title || spec.meta.title;
    r.tagline = seedGame?.tagline || spec.meta.tagline;
  }
  if (t >= T.reveals.cast) {
    r.cast = [spec.player.name, ...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name)].slice(0, 7);
  }
  if (t >= T.reveals.regions) r.regions = spec.regions.map((x) => x.name);
  if (t >= T.reveals.card) r.titleCardUrl = `/api/mock-cdn/art/${m.art}.svg`;
  const notes = [
    `The loop: ${spec.brief.loop}`,
    `The fantasy: ${spec.brief.fantasy}`,
    `The twist: ${spec.brief.twist}`,
    spec.bosses[0] ? `${spec.bosses[0].name} waits at the end, ${spec.bosses[0].phases.length} phases deep.` : "",
  ].filter(Boolean);
  const shown = T.reveals.notes.filter((at) => t >= at).length;
  if (shown) r.notes = notes.slice(0, shown);
  return r;
}

/** Derive the public Job for a mock job at time `now`. Exported for tests. */
export function computeJob(m: MockJob, now: number, games: Map<string, MockGame> = db().games): Job {
  const base = {
    id: m.id,
    prompt: m.prompt,
    summary: m.summary,
    ...(m.notice ? { notice: m.notice } : {}),
    editToken: m.editToken,
    createdAt: m.createdAt,
    updatedAt: now,
    ...(m.model ? { model: m.model } : {}),
  };
  const intakeDone = stage("intake", "done", 1400);
  const pendingRest = (["brief", "skeleton", "fill", "assets", "verify", "repair", "publish"] as StageId[]).map((id) => stage(id, "pending"));

  if (m.refused) {
    return { ...base, status: "failed", error: m.refused, stages: [stage("intake", "failed", 900, "Declined"), ...pendingRest], pct: 0, reveal: {} };
  }
  const extras = {
    ...(m.mature ? { mature: m.mature } : {}),
    ...(m.notes ? { notes: m.notes } : {}),
    ...(m.review ? { review: true, planRound: m.planRound ?? 0 } : {}),
    ...(m.review && m.planReadyAt !== undefined && now >= m.planReadyAt ? { plan: planFor(m) } : {}),
  };
  if (!m.startedAt && m.review && m.planReadyAt !== undefined) {
    if (now < m.planReadyAt) {
      const writing = [stage("brief", "running", undefined, m.planChanges?.length ? "Revising the plan with your change" : "Writing the plan"), ...pendingRest.slice(1)];
      return { ...base, status: "running", answers: m.answers, ...extras, stages: [intakeDone, ...writing], pct: WEIGHTS.intake + 3, reveal: {} };
    }
    const planned = [stage("brief", "done", PLAN_SECONDS * 1000, "Plan ready"), ...pendingRest.slice(1)];
    return { ...base, status: "review", answers: m.answers, ...extras, stages: [intakeDone, ...planned], pct: WEIGHTS.intake + 5, reveal: { title: planFor(m).title } };
  }
  if (!m.startedAt) {
    return { ...base, status: "questions", questions: m.questions, ...extras, stages: [intakeDone, ...pendingRest], pct: WEIGHTS.intake, reveal: {} };
  }

  const t = ((now - m.startedAt) / 1000) * SPEED;
  const reveal = revealFor(m, t);
  const brief = span(t, T.brief[0], T.brief[1]);
  const skeleton = span(t, T.skeleton[0], T.skeleton[1]);
  const fill = span(t, T.fill[0], T.fill[1]);
  const assets = span(t, T.assets[0], T.assets[1]);

  // Verify runs until the shots pause, then resumes once shots arrive.
  const afterShots = m.shotsAt !== undefined ? ((now - m.shotsAt) / 1000) * SPEED : -1;
  let verify: ReturnType<typeof span>;
  let needsShots = false;
  if (t < T.verifyStart) verify = { status: "pending", frac: 0 };
  else if (afterShots < 0) {
    needsShots = t >= T.shotsWait;
    verify = { status: "running", frac: Math.min(0.7, ((t - T.verifyStart) / (T.shotsWait - T.verifyStart)) * 0.7) };
  } else if (afterShots < T.verifyAfterShots) verify = { status: "running", frac: 0.7 + (afterShots / T.verifyAfterShots) * 0.3 };
  else verify = { status: "done", frac: 1, ms: Math.round((T.shotsWait - T.verifyStart + T.verifyAfterShots) * 1000) };

  const postVerify = afterShots - T.verifyAfterShots;
  const repairLen = m.repair ? T.repair : 0;
  const repair = verify.status !== "done" ? { status: "pending" as const, frac: 0 } : m.repair ? span(postVerify, 0, repairLen) : { status: "skipped" as const, frac: 1 };
  const publish = verify.status !== "done" ? { status: "pending" as const, frac: 0 } : span(postVerify, repairLen, repairLen + T.publish);

  const notes: Partial<Record<StageId, string>> = {
    brief: brief.status === "running" ? "Choosing a loop, a fantasy and a twist" : undefined,
    skeleton: skeleton.status === "running" ? "Placing regions, quests and the boss" : undefined,
    fill: fill.status === "running" ? (t < 11 ? "Writing dialogue and painting the title card" : "Tuning enemy mixes and boss phases") : undefined,
    assets: assets.status === "running" ? "Matching characters and scenery from the library" : undefined,
    verify:
      verify.status === "running"
        ? needsShots
          ? "Waiting for test photographs from your browser"
          : afterShots >= 0
            ? "Judging the photographs"
            : "Bots are playing it start to finish"
        : undefined,
    repair: repair.status === "running" ? "A bot got stuck on a ledge; widening the gap" : undefined,
  };

  const parts: Record<StageId, ReturnType<typeof span>> = {
    intake: { status: "done", frac: 1, ms: 1400 },
    brief, skeleton, fill, assets, verify, repair, publish,
  };
  const order: StageId[] = ["intake", "brief", "skeleton", "fill", "assets", "verify", "repair", "publish"];
  let stages = order.map((id) => stage(id, parts[id].status, parts[id].ms, notes[id]));
  let pct = Math.round(order.reduce((sum, id) => sum + WEIGHTS[id] * parts[id].frac, 0));

  if (m.failAtVerify && t >= T.verifyStart + 1.2) {
    stages = stages.map((s) =>
      s.id === "verify" ? { ...s, status: "failed", note: "A bot got stuck in the second region" } : s.status === "running" ? { ...s, status: "done" } : s,
    );
    return {
      ...base,
      status: "failed",
      answers: m.answers,
      stages,
      pct: Math.min(pct, 80),
      reveal,
      error: "Our playtest bot got stuck in the second region and we couldn't mend it in time. These usually work on a second try.",
    };
  }

  if (publish.status === "done") {
    if (!m.gameId) {
      m.gameId = `${(reveal.title ?? "game").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${rid(5)}`;
      const spec = FIXTURES[m.fixture];
      // As the pipeline: the sheet's controls fitted to the kind of game made.
      const controls = m.controls ? fitControls(controlKind(spec), m.controls) : {};
      // Every finished game is published when its job finishes, unless the "[draft]" hook asks for an old-style draft.
      const record = makeRecord(m.gameId, spec, m.fixture, m.art, reveal.title ?? spec.meta.title, reveal.tagline ?? spec.meta.tagline, !m.draft, now, m.mature, chosenDifficulty(m));
      games.set(m.gameId, {
        fixture: m.fixture,
        editToken: m.editToken,
        title: reveal.title ?? spec.meta.title,
        tagline: reveal.tagline ?? spec.meta.tagline,
        ...(controlsEmpty(controls) ? { record } : { controls, record: { ...record, specUrl: controlsUrl(m.fixture, m.gameId, record.version) } }),
      });
    }
    pct = 100;
  }

  const status: Job["status"] = publish.status === "done" ? "done" : needsShots ? "needs_shots" : "running";
  return {
    ...base,
    status,
    answers: m.answers,
    ...extras,
    stages,
    pct: Math.min(status === "done" ? 100 : 99, pct),
    reveal,
    gameId: status === "done" ? m.gameId : undefined,
    // Once done: what the playtests found for the chosen difficulty, as the server's job.playtest.
    ...(status === "done" ? { playtest: { difficulty: chosenDifficulty(m), line: mockPlaytestLine(chosenDifficulty(m), FIXTURES[m.fixture].bosses.at(-1)?.name) } } : {}),
    // "[repair]" builds show what the repair cut, as a real job's `changes` does (#3).
    ...(status === "done" && m.repair ? { changes: ["A place was cut to make the game playable: the second region.", "Cut to make the game playable: a side quest the bots could not finish."] } : {}),
    // "[reuse]" builds say what they reused from similar published games, as a real job's `reuse` does.
    ...(status === "done" && m.reuse ? { reuse: { lines: MOCK_REUSE, games: 2, art: 5, sprites: 1, combinations: 1 } } : {}),
    draftBundleUrl: needsShots ? `/api/mock-cdn/bundles/${m.fixture}.json` : undefined,
    cost: { usd: Number((0.02 * Math.min(t, 20)).toFixed(3)), tokensIn: Math.round(t * 4200), tokensOut: Math.round(t * 900), images: t >= T.reveals.card ? 1 : 0 },
  };
}

function chosenDifficulty(m: MockJob): Difficulty {
  const a = m.answers?.difficulty;
  return DIFFICULTIES.find((d) => d === a) ?? FIXTURES[m.fixture].meta.difficulty;
}

const MOCK_REUSE = [
  "Used art that worked in 2 similar games for 5 characters.",
  "Reused 1 sprite made for a similar game instead of drawing a new one.",
  "Started from an enemy mix that bots finished in a similar game.",
];

/* ----------------------------------------------------------------- routes */

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const notFound = (what: string) => json({ error: `We couldn't find that ${what}.` }, 404);

async function body<T>(req: Request): Promise<Partial<T>> {
  try {
    return (await req.json()) as Partial<T>;
  } catch {
    return {};
  }
}

function bundleFor(fixture: FixtureKey, controls?: ControlsSpec): GameBundle {
  const spec = controls ? { ...FIXTURES[fixture], controls } : FIXTURES[fixture];
  return { spec, assets: { base: "/api/mock-cdn/library", slots: {}, assets: {} }, balance: {} };
}

/** A game with its own controls gets its own bundle URL; the version keeps each save's URL new. */
const controlsUrl = (fixture: FixtureKey, gameId: string, version: number | string) =>
  `/api/mock-cdn/bundles/${fixture}.json?game=${encodeURIComponent(gameId)}&v=${version}`;

/** Same signature as `handleApi` from @gen/server. */
export async function handleMockApi(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const { jobs, games } = db();
  const method = req.method.toUpperCase();
  const now = Date.now();

  // Fake CDN.
  if (parts[0] === "mock-cdn") {
    if (parts[1] === "bundles" && parts[2]) {
      const key = parts[2].replace(/\.json$/, "") as FixtureKey;
      if (!(key in FIXTURES)) return notFound("bundle");
      const owner = url.searchParams.get("game");
      return new Response(JSON.stringify(bundleFor(key, owner ? games.get(owner)?.controls : undefined)), { headers: { "content-type": "application/json", "cache-control": "public, max-age=300" } });
    }
    if (parts[1] === "art" && parts[2]) {
      const [key, seed] = parts[2].replace(/\.svg$/, "").split("-");
      return new Response(titleCardSvg(key, Number(seed) || 7), { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
    }
    return notFound("file");
  }

  if (parts[0] === "health" && method === "GET") {
    const models = mockModels();
    const health: ApiHealth = { ok: true, storage: "memory", pipeline: "mock", ...(mockAccessCode() ? { accessCode: true } : {}), ...(models.length ? { models } : {}) };
    return json(health);
  }

  if (parts[0] === "jobs") {
    if (parts.length === 1 && method === "POST") {
      const { prompt, accessCode, model } = await body<{ prompt: string; accessCode: string; model: ModelChoice }>(req);
      if (mockAccessCode() && accessCode !== mockAccessCode()) {
        return json({ error: "Enter the access code to make a game.", code: "unauthorized" }, 401);
      }
      if (typeof prompt !== "string" || prompt.trim().length < 3) return json({ error: "Tell us a little more about the game you want." }, 400);
      if (prompt.length > 600) return json({ error: "That's a lot of idea! Keep it to a couple of sentences." }, 400);
      const m = intake(prompt);
      if (model && model !== "default" && mockModels().includes(model)) m.model = model;
      jobs.set(m.id, m);
      await delay(900 / SPEED);
      return json({ job: computeJob(m, Date.now(), games) });
    }
    const rev = parts[1] ? db().revisions.get(parts[1]) : undefined;
    if (rev) return parts.length === 2 && method === "GET" ? json({ job: computeRevision(rev, now, games) }) : json({ error: "Not allowed." }, 405);
    const m = parts[1] ? jobs.get(parts[1]) : undefined;
    if (!m) return notFound("job");
    if (parts.length === 2 && method === "GET") return json({ job: computeJob(m, now, games) });
    if (parts[2] === "start" && method === "POST") {
      if (m.refused) return json({ error: m.refused }, 409);
      if (!m.startedAt && m.planReadyAt === undefined) {
        const { answers, mature, notes, review, controls } = await body<{ answers: Record<string, string>; mature: boolean; notes: string; review: boolean; controls: ControlsSpec }>(req);
        const note = typeof notes === "string" ? notes.trim() : "";
        const controlsIssue = controls ? controlIssues(controlKind(FIXTURES[m.fixture]), controls)[0] : undefined;
        if (controlsIssue) return json({ error: controlsIssue.message, code: "bad_request" }, 400);
        if (controls) m.controls = controls;
        if (note.length > PLAN_LIMITS.notesChars) return json({ error: `Please keep your note under ${PLAN_LIMITS.notesChars} characters.`, code: "bad_request" }, 400);
        if (REFUSED_TEXT.test(note)) return json({ error: "We can't add that to a game. Try asking for something else.", code: "refused" }, 422);
        m.answers = { ...Object.fromEntries(m.questions.map((q) => [q.id, q.kind === "text" ? "" : q.default])), ...(answers ?? {}) };
        if (note) m.notes = note;
        if (review === true) {
          m.review = true;
          m.planRound = 0;
          m.planReadyAt = now + (PLAN_SECONDS * 1000) / SPEED;
        } else m.startedAt = now;
        // As the server: the confirmation counts only when themes were found.
        if (m.mature && mature === true) m.mature = { ...m.mature, confirmed: true, confirmedAt: now };
      }
      return json({ job: computeJob(m, now, games) });
    }
    if (parts[2] === "approve" && method === "POST") {
      const { editToken, changes } = await body<{ editToken: string; changes: string }>(req);
      if (editToken !== m.editToken) return json({ error: "That edit token does not match this job.", code: "forbidden" }, 403);
      if (computeJob(m, now, games).status !== "review") return json({ error: "This job is not waiting for a plan review.", code: "conflict" }, 409);
      const change = typeof changes === "string" ? changes.trim() : "";
      if (change) {
        if (change.length > PLAN_LIMITS.changesChars) return json({ error: `Please keep your change under ${PLAN_LIMITS.changesChars} characters.`, code: "bad_request" }, 400);
        if ((m.planRound ?? 0) >= PLAN_LIMITS.rounds) return json({ error: `The plan has been changed ${PLAN_LIMITS.rounds} times already. Build it, or start a new game with a new idea.`, code: "conflict" }, 409);
        if (REFUSED_TEXT.test(change)) return json({ error: "We can't add that to a game. Try asking for something else.", code: "refused" }, 422);
        m.planChanges = [...(m.planChanges ?? []), change];
        m.planRound = (m.planRound ?? 0) + 1;
        m.planReadyAt = now + (PLAN_SECONDS * 1000) / SPEED;
      } else m.startedAt = now;
      return json({ job: computeJob(m, now, games) });
    }
    // The started mark only stretches the real server's wait; the mock never stops waiting.
    if (parts[2] === "shots" && parts[3] === "started" && method === "POST") return json({ job: computeJob(m, now, games) });
    if (parts[2] === "shots" && method === "POST") {
      const { shots } = await body<{ shots: Shot[] }>(req);
      if (!Array.isArray(shots)) return json({ error: "Expected a list of shots." }, 400);
      if (m.shotsAt === undefined && computeJob(m, now, games).status === "needs_shots") {
        m.shots = shots;
        m.shotsAt = now;
      }
      return json({ job: computeJob(m, now, games) });
    }
    return json({ error: "Not allowed." }, 405);
  }

  if (parts[0] === "games") {
    if (parts.length === 1 && method === "GET") {
      const limit = Math.max(1, Math.min(60, Number(url.searchParams.get("limit") ?? 24) || 24));
      const before = Number(url.searchParams.get("before")) || undefined;
      const all = [...games.values()]
        .map((g) => g.record)
        .filter((r) => r.published && (!before || r.createdAt < before))
        .sort((a, b) => b.createdAt - a.createdAt);
      const list = all.slice(0, limit);
      // As the server: `next` is the `before` of the older page, present only when there is one.
      return json({ games: list, ...(all.length > limit && list.length ? { next: list[list.length - 1]!.createdAt } : {}) });
    }
    const g = parts[1] ? games.get(parts[1]) : undefined;
    if (!g) return notFound("game");
    if (parts.length === 2 && method === "GET") {
      settleRevisions(g, now, games);
      const token = req.headers.get("x-edit-token");
      return json({ game: token && token === g.editToken ? { ...g.record, revisions: revisionInfo(g) } : g.record });
    }
    if (parts[2] === "revise" && method === "POST") return revise(g, await body<{ editToken: string; prompt: string }>(req), now, games);
    // Kept for drafts made before automatic publishing; a finished game is already published.
    if (parts[2] === "publish" && method === "POST") {
      const { editToken } = await body<{ editToken: string }>(req);
      if (editToken !== g.editToken) return json({ error: "Only the game's creator can publish it." }, 403);
      if (!g.record.published) g.record = { ...g.record, published: true, version: g.record.version + 1 };
      return json({ game: g.record });
    }
    if (parts[2] === "controls" && method === "POST") {
      // As the server: the token in the x-edit-token header only; a body value is ignored.
      const { controls } = await body<{ controls: ControlsSpec }>(req);
      const editToken = req.headers.get("x-edit-token");
      if (!editToken) return json({ error: "Saving the game's controls needs the edit token in the x-edit-token header.", code: "unauthorized" }, 401);
      if (editToken !== g.editToken) return json({ error: "That edit token does not match this game.", code: "forbidden" }, 403);
      if (!controls || typeof controls !== "object") return json({ error: "Send the controls to save.", code: "bad_request" }, 400);
      const kind = controlKind(FIXTURES[g.fixture]);
      const issue = controlIssues(kind, controls)[0];
      if (issue) return json({ error: issue.message, code: "bad_request" }, 400);
      const sparse = sparseControls(kind, controls);
      g.controls = controlsEmpty(sparse) ? undefined : sparse;
      // A published game gets a new version; a draft stays a draft, as on the server.
      const version = g.record.published ? g.record.version + 1 : g.record.version;
      g.record = { ...g.record, version, specUrl: controlsUrl(g.fixture, g.record.id, g.record.published ? version : `draft-${now}`) };
      return json({ game: g.record });
    }
    return json({ error: "Not allowed." }, 405);
  }

  return notFound("route");
}

/* -------------------------------------------------------------- revisions */

const revSeconds = () => Number(process.env.MOCK_API_REVISE_SECONDS ?? "12") || 12;

/** Fractions of the revision's run: [start, end] per stage. */
const REV_STAGES: { id: StageId; label: string; span: [number, number]; note: string }[] = [
  { id: "intake", label: "Reading your change", span: [0, 0.15], note: "Working out what the request touches" },
  { id: "fill", label: "Rewriting", span: [0.15, 0.55], note: "Rewriting only the parts you asked about" },
  { id: "verify", label: "Playtesting the new version", span: [0.55, 0.88], note: "Bots are playing it start to finish" },
  { id: "publish", label: "Publishing the new version", span: [0.88, 1], note: "Putting the new version up at the same address" },
];

function revisionInfo(g: MockGame): RevisionInfo {
  const history = g.history ?? [];
  // As the server: the running edit is counted from the moment it starts (and given back if it ends in a way that does not count).
  return {
    used: history.length + (g.activeRevision ? 1 : 0), limit: REVISION_LIMITS.perGame, history,
    attempts: g.jobs ?? 0, attemptLimit: REVISION_LIMITS.jobsPerGame,
    ...(g.activeRevision ? { activeJobId: g.activeRevision } : {}),
  };
}

/** Apply ended revisions of a game (publish, or release the lock) before anyone reads it. */
function settleRevisions(g: MockGame, now: number, games: Map<string, MockGame>): void {
  const id = g.activeRevision;
  const r = id ? db().revisions.get(id) : undefined;
  if (r) computeRevision(r, now, games);
}

function mockChanges(prompt: string): string[] {
  const asked = prompt.trim().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
  return [`Changed as you asked: ${asked.length > 140 ? asked.slice(0, 137) + "…" : asked}.`, "Names, places and the story are as they were."];
}

/** Derive the public Job of a revision at time `now`, publishing it once when it ends. Exported for tests. */
export function computeRevision(r: MockRevision, now: number, games: Map<string, MockGame> = db().games): Job {
  const g = games.get(r.gameId);
  const frac = Math.max(0, ((now - r.startedAt) / 1000) * SPEED) / revSeconds();
  // An unsupported request stops after reading it; an unproven one at the playtest.
  const stopAt = r.ends === "unsupported" ? REV_STAGES[0].span[1] : r.ends === "unchanged" ? REV_STAGES[1].span[1] : r.ends === "published" ? Infinity : REV_STAGES[2].span[1];
  // As the server: what the job says about the count once it has ended (JobRevision.counted).
  const uses = revisionCounts(r.ends);
  const ended = frac >= Math.min(1, stopAt);
  const stages: StageStatus[] = REV_STAGES.map((st) => {
    const [a, b] = st.span;
    const failedHere = ended && r.ends !== "published" && b === stopAt;
    if (failedHere) return { id: st.id, label: st.label, status: "failed", note: r.ends === "unsupported" ? "Not something the engine can do" : "The bots could not finish it" };
    if (ended && r.ends !== "published" && a >= stopAt) return { id: st.id, label: st.label, status: "skipped" };
    if (frac >= b) return { id: st.id, label: st.label, status: "done", ms: Math.round(((b - a) * revSeconds() * 1000) / SPEED) };
    if (frac >= a) return { id: st.id, label: st.label, status: "running", note: st.note };
    return { id: st.id, label: st.label, status: "pending" };
  });
  const base = { id: r.id, prompt: r.prompt, gameId: r.gameId, createdAt: r.startedAt, updatedAt: now, reveal: {}, stages };
  if (!ended) {
    return { ...base, status: "running", pct: Math.min(99, Math.round(frac * 100)), revision: { gameId: r.gameId, n: r.n } };
  }
  const reasons: Record<Exclude<MockRevision["ends"], "published">, string> = {
    unsupported: "We can't make that change: the engine has no way to do it in this kind of game. Your game is unchanged.",
    unchanged: "We did not find a change to make for that request, so nothing was changed.",
    unproven: "Our playtest bots could not finish the changed game, so we kept the version you have.",
    failed: "Something went wrong on our side while making the edit. Your game is unchanged; please try again.",
    refused: "The new version would have text that breaks the content rules that hold for every game, so we did not make it. Your game is unchanged.",
  };
  if (!r.settled && g) {
    r.settled = true;
    if (g.activeRevision === r.id) delete g.activeRevision;
    // As the server: count (and publish) only when no other edit was counted first.
    if (uses && (g.history?.length ?? 0) === r.n - 1) {
      r.counted = true;
      const version = g.record.version + 1;
      r.version = version;
      r.changes = mockChanges(r.prompt);
      g.record = { ...g.record, version, specUrl: `/api/mock-cdn/bundles/${g.fixture}.json?v=${version}` };
      g.history = [...(g.history ?? []), { n: r.n, at: now, prompt: r.prompt, version, changes: r.changes }];
    } else if (uses) r.superseded = true;
  }
  if (r.ends === "published" && r.version !== undefined) {
    return { ...base, status: "done", pct: 100, revision: { gameId: r.gameId, n: r.n, outcome: "published", changes: r.changes, version: r.version, counted: true } };
  }
  if (r.ends === "unsupported") {
    return {
      ...base,
      status: "failed",
      pct: 15,
      error: reasons.unsupported,
      revision: { gameId: r.gameId, n: r.n, outcome: "unsupported", counted: false, suggestions: ["Make the enemies in one place harder or easier", "Rename a character or a place", "Change what a character says"] },
    };
  }
  if (r.ends === "failed") {
    return { ...base, status: "failed", pct: 88, error: reasons.failed, revision: { gameId: r.gameId, n: r.n, outcome: "failed", counted: false } };
  }
  if (r.superseded) {
    return { ...base, status: "failed", pct: 88, error: "Your game was changed somewhere else while this edit ran, so this edit was dropped and did not use one of your edits. Your game is unchanged.", revision: { gameId: r.gameId, n: r.n, outcome: "failed", counted: false, superseded: true } };
  }
  if (r.ends === "unchanged") {
    return { ...base, status: "failed", pct: 55, error: reasons.unchanged, revision: { gameId: r.gameId, n: r.n, outcome: "unchanged", counted: false } };
  }
  if (r.ends === "refused") {
    return { ...base, status: "failed", pct: 88, error: reasons.refused, revision: { gameId: r.gameId, n: r.n, outcome: "refused", counted: false } };
  }
  return { ...base, status: "failed", pct: 88, error: reasons.unproven, revision: { gameId: r.gameId, n: r.n, outcome: "unproven", counted: false, suggestions: ["Ask for a smaller change", "Change one place at a time"] } };
}

function revise(g: MockGame, req: Partial<{ editToken: string; prompt: string }>, now: number, games: Map<string, MockGame>): Response {
  if (typeof req.editToken !== "string" || !req.editToken) return json({ error: "Only the game's creator can edit it.", code: "unauthorized" }, 401);
  if (req.editToken !== g.editToken) return json({ error: "Only the game's creator can edit it, from the browser that made it.", code: "forbidden" }, 403);
  const prompt = typeof req.prompt === "string" ? req.prompt.trim() : "";
  if (!prompt) return json({ error: "Write what you want to change first.", code: "bad_request" }, 400);
  if (prompt.length > REVISION_LIMITS.promptChars) return json({ error: `Please keep your request under ${REVISION_LIMITS.promptChars} characters.`, code: "bad_request" }, 400);
  settleRevisions(g, now, games);
  const used = g.history?.length ?? 0;
  if (used >= REVISION_LIMITS.perGame) return json({ error: `You have used all ${REVISION_LIMITS.perGame} edits for this game.`, code: "revision_limit" }, 409);
  const dayAgo = now - 86_400_000;
  g.attempts = (g.attempts ?? []).filter((t) => t > dayAgo);
  if (g.attempts.length >= REVISION_LIMITS.attemptsPerDay) {
    return json({ error: "You have asked for a lot of edits to this game today. Try again tomorrow.", code: "rate_limited" }, 429);
  }
  if ((g.jobs ?? 0) >= REVISION_LIMITS.jobsPerGame) {
    return json({ error: `This game has had the most edit attempts it allows. Edits that were not published did not use your ${REVISION_LIMITS.perGame} edits, but every attempt counts toward this limit.`, code: "revision_broken" }, 409);
  }
  if (g.activeRevision) return json({ error: "An edit of this game is already being made. Wait for it to finish.", code: "revision_running" }, 409);
  g.attempts.push(now);
  if (REFUSED_TEXT.test(prompt)) return json({ error: "We can't add that to a game. Try asking for something else.", code: "refused" }, 422);
  const r: MockRevision = {
    id: `job_${rid()}`,
    gameId: g.record.id,
    n: used + 1,
    prompt,
    startedAt: now,
    ends: /\bimpossible\b/i.test(prompt)
      ? "unsupported"
      : /\bunproven\b/i.test(prompt)
        ? "unproven"
        : /\bnothing\b/i.test(prompt)
          ? "unchanged"
          : /\bexplode\b/i.test(prompt)
            ? "failed"
            : /\blatelimit\b/i.test(prompt)
              ? "refused"
              : "published",
  };
  db().revisions.set(r.id, r);
  g.activeRevision = r.id;
  g.jobs = (g.jobs ?? 0) + 1;
  return json({ job: computeRevision(r, now, games), game: { ...g.record, revisions: revisionInfo(g) } });
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
