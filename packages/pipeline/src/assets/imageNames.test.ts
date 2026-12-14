/**
 * Protected names never reach the image model (stream B, m2 item 1). The asset job paints from the PREVIEW spec
 * (run.ts `startEarly`), before `renameProtected` runs on the compiled spec (stages/repair.ts), and a sprite's
 * slot text carries an item's or weapon's name. So every image prompt is scrubbed where it is sent
 * (assets/imagePrompt.ts `sendImage`), and carries the standing line that the picture shows nothing that exists.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import type { BriefOut } from "../authoring/schemas";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import type { ImageRequest } from "../providers/types";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost, fakePng } from "../testing/fake";
import { libraryManifest } from "../testing/stateArt";
import { editImage, type EarnedImage } from "../visuals/stateImages";
import { withContentPolicy } from "../prompts/mature";
import { scrubText } from "../protected";
import { AssetJob } from "./resolve";
import { entitySlots } from "./slots";
import { IMAGE_STANDING_LINE } from "./imagePrompt";

const NAMES = ["Master Sword", "Estus Flask", "Pikachu", "Geralt", "Triforce", "Hyrule", "Kirby", "Chocobo"];

const base: GameSpec = FIXTURES.side_emberwake!;
const spec: GameSpec = {
  ...base,
  meta: { ...base.meta, title: "Chocobo Rider", tagline: "Find the Triforce before Hyrule freezes." },
  player: { ...base.player, look: { ...base.player.look, tags: "small yellow mouse like Pikachu with red cheeks" } },
  // A full-name match (the item is named Estus Flask) and a name inside a phrase (the weapon).
  items: base.items.map((i, k) => (k === 0 ? { ...i, name: "Estus Flask", look: { tags: "green glass bottle with a cork" } } : i)),
  weapons: base.weapons.map((w, k) => (k === 0 ? { ...w, name: "Master Sword of dawn", look: { tags: "short steel sword with a blue hilt" } } : w)),
  npcs: base.npcs.map((n) => ({ ...n, name: "Geralt", role: "monster hunter like Geralt", look: { tags: "tall man with a grey cloak" } })),
};
const brief = {
  titleCard: "A small hero holds up the Triforce on a frozen hill above Hyrule.", fantasy: "", twist: "", tone: "Kirby cheer",
  player: { lookTags: "small yellow mouse like Pikachu with red cheeks" }, regions: [],
} as unknown as BriefOut;

function setup(mature = false) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const fake = new FakeModels(spec, clock, meter, {});
  const sent: ImageRequest[] = [];
  fake.image = async (req) => {
    sent.push(req);
    return { bytes: fakePng(64, 64), mime: `image/${req.format}` };
  };
  const models = mature ? withContentPolicy(fake, { themes: ["violence"], mature: true } as never) : fake;
  const { host } = fakeHost({ manifest: libraryManifest, env: { MAX_USD_PER_GAME: "100", MAX_IMAGES_PER_GAME: "12" } });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  return { run, sent, job: new AssetJob(run) };
}

const LOOKS = ["green glass bottle with a cork", "short steel sword with a blue hilt", "tall man with a grey cloak", "small yellow mouse"];

describe("image prompts carry no protected name", () => {
  it("scrubText keeps the rest of the text: a full-name match and a name inside a phrase", () => {
    const full = scrubText("Estus Flask green glass bottle with a cork");
    expect(full.toLowerCase()).not.toContain("estus");
    expect(full).toContain("green glass bottle with a cork");
    const inside = scrubText("Master Sword of dawn short steel sword");
    expect(inside.toLowerCase()).not.toContain("master sword");
    expect(inside).toMatch(/ of dawn short steel sword$/);
  });

  for (const mature of [false, true]) {
    it(`sprites (items, weapons, a named person, the hero), the title card and a state edit${mature ? ", under the mature wrapper" : ""}`, async () => {
      const { run, sent, job } = setup(mature);
      job.startTitleCard(brief);
      await job.titleCard;
      const needs = entitySlots(spec).filter((n) => !n.sameAs && ["player", "npc", "item", "weapon"].includes(n.key.split(":")[0]!));
      expect(needs.some((n) => n.key.startsWith("item:"))).toBe(true);
      expect(needs.some((n) => n.key.startsWith("weapon:"))).toBe(true);
      for (const _ of needs) expect(job.takeImage()).toBe(true);
      await job.generateNow(spec, needs);
      const e = { need: { state: "hurt", subject: "player" }, slot: "player", frame: "hurt", asset: {} } as unknown as EarnedImage;
      await editImage(run, spec, e, fakePng(64, 64));

      expect(sent.some((r) => r.label === "titlecard")).toBe(true);
      expect(sent.some((r) => r.label.startsWith("state:"))).toBe(true);
      expect(sent.length).toBe(needs.length + 2);
      for (const r of sent) {
        for (const name of NAMES) expect(r.prompt.toLowerCase(), `${r.label}: ${name}`).not.toContain(name.toLowerCase());
        expect(r.prompt, r.label).toContain(IMAGE_STANDING_LINE);
        expect(r.prompt.split(IMAGE_STANDING_LINE).length, `${r.label}: the standing line once`).toBe(2);
      }
      const all = sent.map((r) => r.prompt).join("\n");
      for (const look of LOOKS) expect(all).toContain(look);
      expect(sent.find((r) => r.label === "sprite:item:ember_boots")!.prompt).toContain("green glass bottle with a cork");
      expect(sent.find((r) => r.label === "sprite:weapon:watch_blade")!.prompt).toContain("of dawn short steel sword with a blue hilt");
    });
  }

  it("no call to models.image in packages/pipeline/src bypasses sendImage", () => {
    const root = join(__dirname, "..");
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.ts$/.test(f) && !/\.test\.ts$/.test(f)) {
          const src = readFileSync(p, "utf8");
          // Sending is allowed in the helper, in the providers that implement models.image, in the content-policy
          // wrapper (it composes Models, below the helper), and in the test fakes.
          if (/assets[/\\]imagePrompt\.ts$|[/\\]providers[/\\]|prompts[/\\]mature\.ts$|[/\\]testing[/\\]/.test(p)) continue;
          if (/models\.image\s*\(/.test(src)) hits.push(p);
        }
      }
    };
    walk(root);
    expect(hits).toEqual([]);
  });
});
