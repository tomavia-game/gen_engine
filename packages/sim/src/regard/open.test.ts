import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REGARD, type GameSpec, type SimEvent } from "@gen/spec";
import type { Game } from "../game";
import { recruit } from "../open/life/companions";
import { openGame, openSpec } from "../open/core/test-helpers";
import { setMissionDeps } from "../open/missions/deps";
import { offerable, startMission } from "../open/missions/offers";
import { abandonMission, failStage, retryStage } from "../open/missions/stages";
import { run } from "../testing";
import { npcRefuses, regardDeed, regardOfNpc } from "./index";
import { data } from "./state";

let restore: (() => void) | null = null;
beforeEach(() => (restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false })));
afterEach(() => restore?.());

const MEMORY = { minds: [], tells: [], leaves: false, gift: "", lines: [] };

function game(): { g: Game; story: GameSpec["quests"][number]; side: GameSpec["quests"][number]; friend: string } {
  let friend = "";
  const spec = openSpec("open_saltmarrow", false, (s) => {
    const side = s.quests.find((q) => q.mission?.kind === "side" && q.mission.giver)!;
    const main = s.quests.find((q) => q.mission?.kind === "story" && q.mission.giver)!;
    main.mission!.requires = [];
    side.mission!.requires = [];
    if (s.quests.some((q) => q !== side && q.mission?.giver === side.mission!.giver)) side.mission!.giver = s.npcs.find((n) => !s.quests.some((q) => q.mission?.giver === n.id))!.id;
    const [a, b] = [side.mission!.giver, main.mission!.giver];
    const far = s.npcs.find((n) => n.id !== a && n.id !== b && n.region !== s.npcs.find((x) => x.id === a)!.region)!;
    friend = far.id;
    for (const n of s.npcs) if ([a, b, far.id].includes(n.id)) (n.memory = structuredClone(MEMORY)), (n.faction = n.id === b ? "" : s.factions![0]!.id);
  });
  const g = openGame(spec);
  const by = (kind: string) => g.spec.quests.find((q) => q.mission?.kind === kind && q.mission.giver && q.mission.requires.length === 0 && g.spec.npcs.find((n) => n.id === q.mission!.giver)!.memory)!;
  return { g, story: by("story"), side: by("side"), friend };
}
const because = (ev: SimEvent[]) => ev.flatMap((e) => (e.t === "remember" ? [e.because] : []));

describe("people remember across an open world", () => {
  it("failing costs a little once, walking out costs more, and finishing makes it up", () => {
    const { g, side } = game();
    const who = side.mission!.giver;
    startMission(g, side.id);
    for (let i = 0; i < 3; i++) (failStage(g, side.id, "time ran out."), retryStage(g));
    expect(data(g).people[who]!.v).toBe(REGARD.open.failed);
    abandonMission(g);
    expect(regardOfNpc(g, who)).toBe(REGARD.open.failed + REGARD.open.walkedOut);
    expect(because(run(g, 1))).toContain(`You gave up on ${side.title}.`);
    regardDeed(g, who, "help");
    expect(regardOfNpc(g, who)).toBe(-1);
  });

  it("the word reaches a friend in another district, later the farther they live", () => {
    const { g, side, friend } = game();
    startMission(g, side.id);
    abandonMission(g);
    run(g, 60 * (REGARD.tellSeconds - 2));
    expect(regardOfNpc(g, friend)).toBe(0);
    run(g, 60 * 120);
    expect(regardOfNpc(g, friend)).toBeLessThan(0);
  });

  it("a side giver who hates the player keeps the job back; one the story needs never does", () => {
    const { g, side, story } = game();
    expect([offerable(g, side), offerable(g, story)]).toEqual([true, true]);
    for (const q of [side, story]) (regardDeed(g, q.mission!.giver, "theft"), regardDeed(g, q.mission!.giver, "harm"));
    expect([npcRefuses(g, side.mission!.giver), npcRefuses(g, story.mission!.giver)]).toEqual([true, false]);
    expect([offerable(g, side), offerable(g, story)]).toEqual([false, true]);
  });

  it("nobody travels with a player they hate", () => {
    const g = openGame(openSpec("open_saltmarrow", true, (x) => (x.npcs[0]!.memory = structuredClone(MEMORY))));
    const friend = g.spec.npcs[0]!.id;
    for (const deed of ["theft", "harm"] as const) regardDeed(g, friend, deed);
    expect(recruit(g, friend)).toBe(false);
    expect(run(g, 1).some((e) => e.t === "toast" && e.text.endsWith("will not come with you."))).toBe(true);
  });
});
