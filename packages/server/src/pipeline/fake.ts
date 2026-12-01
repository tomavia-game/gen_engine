import { FIXTURES } from "@gen/spec/fixtures";
import type {
  GameBundle,
  IntakeOutput,
  JobCost,
  MatureTheme,
  PipelineOutput,
  RunIntake,
  RunPipeline,
  StageId,
  VerifyReport,
} from "@gen/spec";

/**
 * Stand-in for @gen/pipeline used in tests, local development without model
 * keys and infrastructure smoke deploys (PIPELINE=fake). Same signatures,
 * fixture output, simulated progress.
 *
 * Test hooks (in the prompt): "refuse" makes intake refuse, "explode" makes
 * the pipeline throw, and a few obvious words (gun, police, crime, drugs, gore,
 * swearing) are reported as mature themes. A started job with a confirmed
 * `mature` marks the fixture spec mature. Step delay comes from
 * host.env.FAKE_PIPELINE_STEP_MS.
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

export const fakeRunIntake: RunIntake = async (prompt) => {
  if (/\brefuse\b/i.test(prompt)) {
    return { ok: false, refusal: "That idea is not something we can make. Try a different one.", summary: "", questions: [], state: null, cost: cost(0.0005) };
  }
  const mature = FAKE_THEMES.filter(([, re]) => re.test(prompt)).map(([t]) => t);
  const out: IntakeOutput = {
    ok: true,
    ...(mature.length ? { mature } : {}),
    summary: `A short adventure about ${prompt.trim().slice(0, 80)}`,
    questions: [
      {
        id: "view",
        text: "How should it play?",
        options: [
          { id: "side", label: "Side-on platformer" },
          { id: "top", label: "Top-down adventure" },
          { id: "open", label: "A big open world", hint: "A city for city, car or crime ideas; a wild valley otherwise" },
        ],
        default: "side",
      },
      {
        id: "length",
        text: "How long?",
        options: [
          { id: "short", label: "A quick run" },
          { id: "standard", label: "A proper quest", hint: "About 12 minutes" },
        ],
        default: "standard",
      },
    ],
    state: { fake: true, ...(mature.length ? { mature } : {}) },
    cost: cost(0.001),
  };
  return out;
};

export const fakeRunPipeline: RunPipeline = async (input, host) => {
  const step = Number(host.env.FAKE_PIPELINE_STEP_MS ?? 400);
  // "open" gives one of the two open-world reference games, so the open-world player, saves and
  // the mature flow can be tried in the web app without model calls.
  const fixture =
    input.answers.view === "open"
      ? (FAKE_CITY.test(input.prompt) ? FIXTURES.open_saltmarrow! : FIXTURES.open_sundered_vale!)
      : input.answers.view === "top" ? FIXTURES.top_lanternfox! : FIXTURES.side_emberwake!;
  const themes = ((input.intake as { mature?: MatureTheme[] } | null)?.mature ?? []);
  const spec = input.mature && themes.length ? { ...fixture, meta: { ...fixture.meta, mature: true, themes } } : fixture;
  if (/\bexplode\b/i.test(input.prompt)) {
    await host.progress({ stage: "brief", status: "running", pct: 5 });
    throw new Error("fake pipeline exploded on purpose");
  }

  let usd = 0;
  const stages: { id: StageId; pct: number; reveal?: Parameters<typeof host.progress>[0]["reveal"] }[] = [
    { id: "brief", pct: 20, reveal: { title: spec.meta.title, tagline: spec.meta.tagline, notes: ["Fake pipeline: fixture game."] } },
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
  const bundle: GameBundle = {
    spec,
    assets: { base: host.cdnBase, slots: {}, assets: {} },
    balance: {},
  };

  await host.progress({ stage: "verify", status: "running", pct: 92, note: "Visual check" });
  const shots = await host.requestShots(bundle);
  await host.progress({ stage: "verify", status: "done", pct: 95, note: shots ? `${shots.length} screenshots judged` : "Visual check skipped" });

  const report: VerifyReport = { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 1 };
  const out: PipelineOutput = { bundle, report, cost: cost(usd), thumbUrl };
  return out;
};
