/**
 * Test doubles: a virtual clock, a fake model layer that answers each stage
 * with sections derived from a fixture after a configurable simulated
 * latency, and an in-memory host.
 */
import type { AssetManifest, GameSpec, PipelineHost, ProgressUpdate, Shot } from "@gen/spec";
import { decompile } from "../compile/decompile";
import { decompileStory } from "../compile/open/decompile";
import type { StoryOut } from "../authoring/story";
import type { StreetsOut, WildOut } from "../authoring/flesh";
import { missionLooks, missionTruth, truthOf } from "../text/comprehension";
import { CostMeter } from "../providers/cost";
import type { ImageRequest, ImageResult, JsonRequest, Models, Moderation, VisionRequest } from "../providers/types";
import type { Clock } from "../util/clock";
import { deflateSync } from "node:zlib";

/**
 * Discrete-event virtual time: sleepers wake in time order, and time jumps to
 * the next wake-up only once every concurrent task is waiting, so parallel
 * calls overlap in virtual time as they would in real time.
 */
export class VirtualClock implements Clock {
  t = 1_000_000;
  private pending: { at: number; resolve: () => void }[] = [];
  private scheduled = false;
  now() {
    return this.t;
  }
  sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.pending.push({ at: this.t + ms, resolve });
      this.schedule();
    });
  }
  private schedule() {
    if (this.scheduled) return;
    this.scheduled = true;
    setImmediate(() => {
      this.scheduled = false;
      if (!this.pending.length) return;
      const at = Math.min(...this.pending.map((p) => p.at));
      this.t = Math.max(this.t, at);
      const due = this.pending.filter((p) => p.at <= at);
      this.pending = this.pending.filter((p) => p.at > at);
      due.forEach((p) => p.resolve());
      if (this.pending.length) this.schedule();
    });
  }
}

export interface FakeOptions {
  /** Simulated seconds per call label (default 1 s). */
  latency?: Record<string, number>;
  /** Override what a label returns. */
  answers?: Record<string, (req: JsonRequest) => unknown>;
  /** Labels that throw. */
  fail?: string[];
}

export class FakeModels implements Models {
  readonly calls: string[] = [];
  /** Every JSON request, in call order (tests read prompts from it). */
  readonly requests: JsonRequest[] = [];
  readonly images: string[] = [];
  constructor(private spec: GameSpec, private clock: VirtualClock, private meter: CostMeter, private opts: FakeOptions = {}) {}

  private async delay(label: string) {
    const key = Object.keys(this.opts.latency ?? {}).find((k) => label === k || label.startsWith(`${k}:`) || label.startsWith(`${k}_`));
    await this.clock.sleep(1000 * (key ? this.opts.latency![key]! : 1));
  }

  async json<T>(req: JsonRequest): Promise<T> {
    this.calls.push(req.label);
    this.requests.push(req);
    await this.delay(req.label);
    this.meter.record({ label: req.label, model: "openai:gpt-6-luna", kind: "text", usage: { tokensIn: 1000, tokensOut: 500, cachedIn: 0, cacheWrite: 0, images: 0 }, ms: 1000, ok: true }, req.role);
    if (this.opts.fail?.includes(req.label)) throw new Error(`fake failure: ${req.label}`);
    const custom = this.opts.answers?.[req.label];
    if (custom) return custom(req) as T;
    const d = decompile(this.spec);
    const byLabel: Record<string, unknown> = {
      intake: fakeIntake(this.spec.meta.view, {}, d.axes.genre),
      brief: d.brief,
      brief_mid: d.brief,
      brief_extras: { checklist: d.brief.checklist, designNotes: ["A note."], titleCard: "A scene." },
      skeleton_fighters: d.skeleton,
      skeleton_people: d.skeleton,
      skeleton_regions: d.skeleton,
      skeleton_logic: d.skeleton,
      rules: { rules: d.skeleton.rules, ...(d.skeleton.facts ? { facts: d.skeleton.facts } : {}) },
      narrative: d.narrative,
      encounters: d.encounters,
      tables: d.tables,
      asset_match: { picks: [] },
      repair_narrative: { dialogues: d.narrative.dialogues },
      repair_skeleton: d.skeleton,
      repair_encounters: d.encounters,
      repair_tables: d.tables,
      // A tester who understood everything; tests that want a confused one override this label.
      comprehension: (() => {
        const t = truthOf(this.spec);
        return { goal: `Win: ${t.goalNames.join(", ")}`, firstStep: t.firstStep, where: t.firstPlace || t.startRegion, confusing: "" };
      })(),
      // Open worlds: a tester who understood every story mission's offer (K1).
      comprehension_missions: {
        missions: missionLooks(this.spec).map((l) => {
          const t = missionTruth(this.spec, this.spec.quests.find((q) => q.id === l.quest)!);
          return { key: l.key, firstStep: t.step, where: t.place || t.district, confusing: "" };
        }),
      },
      text_repair: { lines: [] },
      content_review: { violations: [] },
      // Open worlds (docs/OPENWORLD.md).
      ...(d.open
        ? {
            brief_open: d.open.briefOpen,
            sandbox: d.open.sandbox ?? { vehicles: [], factions: [], peds: [], guns: [] },
            crafting: d.open.crafting ?? { blocks: [], recipes: [], tools: [], materials: [] },
            missions: d.open.missions,
            // The fleshed-out parts (docs/FLESHOUT.md): a compiled game's own, else ones made from its tables.
            streets: d.open.streets ?? fakeStreets(this.spec),
            wild: d.open.wild ?? fakeWild(this.spec),
            repair_streets: d.open.streets ?? fakeStreets(this.spec),
            repair_wild: d.open.wild ?? fakeWild(this.spec),
            repair_briefOpen: d.open.briefOpen,
            repair_sandbox: d.open.sandbox,
            repair_crafting: d.open.crafting,
            repair_missions: d.open.missions,
            // The story bible and the missions of each act (stages/story.ts).
            story: fakeStory(this.spec),
            ...Object.fromEntries([1, 2, 3].flatMap((act) => {
              const acts = fakeActs(this.spec);
              const missions = { missions: (d.open!.missions?.missions ?? []).filter((m) => (acts.get(m.id) ?? 1) === act) };
              return [[`missions_act${act}`, missions], [`repair_missions_act${act}`, missions]];
            })),
            narrative_cast: d.narrative,
          }
        : {}),
      plan_revise: d.brief,
      plan_revise_mid: d.brief,
    };
    if (!(req.label in byLabel)) throw new Error(`fake: no answer for ${req.label}`);
    return JSON.parse(JSON.stringify(byLabel[req.label])) as T;
  }

  async vision<T>(req: VisionRequest): Promise<T> {
    this.calls.push(req.label);
    await this.delay(req.label);
    return (this.opts.answers?.[req.label]?.(req) ?? { playerReadable: true, uiLegible: true, cohesive: true, nothingMissing: true, notes: "", fixes: [] }) as T;
  }

  async moderate(_text: string): Promise<Moderation> {
    return { flagged: false, categories: [] };
  }

  async image(req: ImageRequest): Promise<ImageResult> {
    this.images.push(req.label);
    await this.delay(req.label);
    this.meter.record({ label: req.label, model: "gpt-image-2.6-sunburst", kind: "image", usage: { tokensIn: 100, tokensOut: 1450, imageTokensOut: 1450, cachedIn: 0, cacheWrite: 0, images: 1 }, ms: 1000, ok: true });
    return { bytes: fakePng(64, 64), mime: `image/${req.format}` };
  }

  routing() {
    const m = { provider: "openai" as const, model: "fake" };
    return { small: m, mid: m, top: m, image: "fake", imageFast: "fake", notes: [] };
  }
}

export function fakeHost(opts: { env?: Record<string, string>; shots?: Shot[] | null; manifest?: AssetManifest } = {}) {
  const progress: ProgressUpdate[] = [];
  const stored: string[] = [];
  const host: PipelineHost = {
    env: { MAX_IMAGES_PER_GAME: "4", ...(opts.env ?? {}) },
    cdnBase: "https://cdn.example/library",
    loadLibrary: async () => opts.manifest ?? { version: 1, style: "", generatedAt: "", assets: [] },
    putAsset: async (gameId, name) => (stored.push(name), `https://cdn.example/games/${gameId}/${name}`),
    progress: async (u) => void progress.push(u),
    requestShots: async () => opts.shots ?? null,
  };
  return { host, progress, stored };
}

/**
 * A streets section for a fixture: its pedestrians' small talk, a side job in each of two
 * districts, a place to buy, armour from its first shopkeeper, a companion, notes and a collectible.
 */
export function fakeStreets(spec: GameSpec): StreetsOut {
  const districts = spec.regions.filter((r) => r.district && !r.district.safe);
  const car = (spec.vehicles ?? []).find((v) => v.kind === "car" && !v.siren)?.id ?? "";
  const law = spec.open?.wanted.faction ?? "";
  const gang = (spec.factions ?? []).find((f) => f.id !== law && f.kind !== "crew" && f.members.length);
  const story = spec.quests.filter((q) => q.mission?.kind === "story");
  const npcs = spec.npcs.filter((n) => n.id !== spec.open?.story?.rival);
  return {
    talk: (spec.peds ?? []).slice(0, 3).map((p) => ({ who: p.id, lines: [`Busy round here since the market moved.`, `Traffic has been slow since the bridge closed.`], nerve: "flee" as const })),
    jobs: [
      ...(car && districts[0] ? [{ name: "Night Fares", kind: "taxi", at: "Cab Rank", region: districts[0].id, vehicle: car, faction: "", target: "", item: "", pay: 2 }] : []),
      ...(gang && districts[1] ? [{ name: "Bounty Board", kind: "bounty", at: "Notice Board", region: districts[1].id, vehicle: "", faction: gang.id, target: gang.members[0]!, item: "", pay: 3 }] : []),
    ],
    properties: districts[0] ? [{ name: "Corner Flat", at: "Corner Flat", region: districts[0].id, price: 1, income: 1, vehicle: "" }] : [],
    armor: [{ name: "Padded Vest", lookTags: "grey padded vest", tier: 2, seller: spec.npcs.find((n) => n.shop.length)?.id ?? "" }],
    companions: npcs[1] ? [{ npc: npcs[1].id, role: "fighter", weapon: "", after: story[1]?.id ?? "" }] : [],
    notes: [
      { name: "Torn Letter", text: `Meet me at ${spec.regions[0]?.name ?? "the square"} after dark.`, flag: "" },
      { name: "Old Ledger Page", text: "Someone owes the harbour a lot of money.", flag: "" },
    ],
    collectible: { name: "Lucky Token", lookTags: "small brass token" },
  };
}

/** A wild section for a fixture: prey, a herd animal, a pet, a steed and a fish, their foods, a crop and the rod. */
export function fakeWild(spec: GameSpec): WildOut {
  const plant = (spec.blocks ?? []).find((b) => b.kind === "plant" && b.abundance > 0)?.id ?? "";
  const wild = spec.regions.find((r) => r.district && !["downtown", "residential", "industrial", "harbor", "oldtown"].includes(r.district.style))?.id ?? "";
  const animal = (name: string, kind: string, extra: Partial<NonNullable<WildOut["creatures"]>[number]> = {}) =>
    ({ name, kind, lookTags: name.toLowerCase(), region: wild, abundance: 2, hp: 1, drops: [], food: "", gives: "", night: false, ...extra });
  return {
    creatures: [
      animal("Red Deer", "prey", { drops: [{ item: "Raw Venison", n: 2 }], abundance: 3 }),
      animal("Hill Goat", "herd", { food: "Wheat", gives: "Goat Milk", hp: 2 }),
      animal("Grey Hound", "pet", { food: "Raw Venison", hp: 2 }),
      animal("Brown Pony", "steed", { food: "Wheat", hp: 2 }),
      animal("Pike", "fish", { drops: [{ item: "Raw Pike", n: 1 }] }),
    ],
    foods: [
      { name: "Raw Venison", tier: 1, lookTags: "raw red meat", cookedFrom: "" },
      { name: "Roast Venison", tier: 3, lookTags: "roast meat on the bone", cookedFrom: "Raw Venison" },
      { name: "Raw Pike", tier: 1, lookTags: "a green fish", cookedFrom: "" },
    ],
    crops: [{ name: "Wheat", lookTags: "golden wheat", grow: 2, gives: "Wheat", seed: "Wheat Seeds", wild: plant }],
    rod: { name: "Fishing Rod", lookTags: "bent willow rod" },
    companions: spec.npcs[1] ? [{ npc: spec.npcs[1].id, role: "medic", weapon: "", after: "" }] : [],
    notes: [
      { name: "Miner's Journal", text: "The iron seam runs under the cairn.", flag: "" },
      { name: "Burnt Page", text: "The last gate opens to the brightest stone.", flag: "" },
    ],
    collectible: { name: "Moon Shell", lookTags: "pale spiral shell" },
  };
}

/**
 * The act of each mission of a fixture for the fake story: the story missions split into
 * three runs in order (the finale in the last), side content in the act of what it requires.
 * A spec that already has acts keeps them.
 */
export function fakeActs(spec: GameSpec): Map<string, number> {
  const out = new Map<string, number>();
  const missions = spec.quests.filter((q) => q.mission);
  const story = missions.filter((q) => q.mission!.kind === "story");
  story.forEach((q, i) => out.set(q.id, q.mission!.act ?? 1 + Math.floor((i * 3) / Math.max(1, story.length))));
  for (const q of missions) if (q.mission!.kind === "finale") out.set(q.id, q.mission!.act ?? 3);
  for (const q of missions) if (!out.has(q.id)) out.set(q.id, q.mission!.act ?? out.get(q.mission!.requires[0]?.ref ?? "") ?? 1);
  return out;
}

/** A story bible for a fixture: its people as the cast, the last one the rival, its missions in three acts, two endings. */
export function fakeStory(spec: GameSpec): StoryOut {
  if (spec.open?.story) return decompileStory(spec);
  const acts = fakeActs(spec);
  const missions = spec.quests.filter((q) => q.mission);
  const region = (id: string) => spec.regions.find((r) => r.id === id)?.name ?? id;
  const npc = (id: string) => spec.npcs.find((n) => n.id === id)?.name ?? "";
  const rival = spec.npcs[spec.npcs.length - 1];
  const finale = missions.find((q) => q.mission!.kind === "finale");
  return {
    premise: `${spec.brief.fantasy} ${spec.text.goal}`.trim(),
    player: { name: spec.player.name, want: spec.text.goal, flaw: "Trusts too easily." },
    rival: { name: rival?.name ?? "", want: rival?.bible.wants ?? "", method: "Works through others." },
    cast: spec.npcs.map((n) => ({ name: n.name, role: n.role, wants: n.bible.wants, relation: "Knows the player.", voice: n.bible.voice, region: region(n.region) })),
    acts: [1, 2, 3].map((a) => ({
      title: `Act ${a}`,
      intro: a === 1 ? "You start out at home." : a === 2 ? "The city opens up." : "Time to end it.",
      turn: "Things change.",
      missions: missions.filter((q) => q.mission!.kind === "story" && acts.get(q.id) === a).map((q) => ({ title: q.title, giver: npc(q.mission!.giver), beat: q.desc })),
      side: missions.filter((q) => (q.mission!.kind === "side" || q.mission!.kind === "activity") && acts.get(q.id) === a).map((q) => q.title),
    })),
    finale: { title: finale?.title ?? "The Finale", beat: finale?.desc ?? "" },
    choices: [],
    endings: [
      { id: "the_quiet_ending", title: "The Quiet Ending", text: "You walked away, and the streets forgot your name.", flag: "chose_walk_away", set: true },
      { id: "the_end", title: "The End", text: spec.win.text || "You won.", flag: "", set: true },
    ],
  };
}

/** An intake answer in the current schema: view and genre known, the rest guessed. */
export function fakeIntake(view: "side" | "top", over: Record<string, unknown> = {}, genre = view === "side" ? "action_platformer" : "top_down_adventure") {
  return {
    safety: "ok", refusal: "", summary: "A test game.", references: [], secondaryGenre: "none", toneWords: "hopeful", tags: ["boss"],
    known: { view, genre, combat: "", structure: "", progression: "", narrative: "", tone: "", length: "", difficulty: "" },
    guess: { view, genre, combat: "close", structure: "stages", progression: "abilities", narrative: "some", tone: "heroic", length: "standard", difficulty: "standard" },
    questions: [{ axis: "tone", text: "How should it feel?", options: [{ option: "heroic", label: "Bright", hint: "" }, { option: "spooky", label: "Spooky", hint: "" }] }],
    ...over,
  };
}

/** A real RGBA PNG: transparent with an opaque block in the middle, so sprite processing has something to trim. */
export function fakePng(w: number, h: number): Uint8Array {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 4 + 1) + 1 + x * 4;
      const inside = x > w / 4 && x < (3 * w) / 4 && y > h / 8;
      raw.set(inside ? [180, 90, 60, 255] : [0, 0, 0, 0], o);
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
