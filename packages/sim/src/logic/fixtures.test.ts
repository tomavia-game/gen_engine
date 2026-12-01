/** Quest, dialogue and rule flows for both reference games, on hand-built worlds. */
import { describe, expect, it } from "vitest";
import { Button, type SimEvent } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Entity } from "../entity";
import { Game } from "../game";
import { damage } from "../combat/damage";
import { asciiWorld, run, until } from "../testing";

const ev = (list: SimEvent[], t: SimEvent["t"]) => list.filter((e) => e.t === t);
const npc = (ref: string) => ({ spawn: { kind: "npc" as const, ref } });
const ent = (g: Game, pred: (e: Entity) => boolean) => (g.state.entities as Entity[]).find(pred);

/** Walk horizontally until next to x, then press Interact. Returns the events. */
function talkAt(g: Game, x: number): SimEvent[] {
  const dir = Math.sign(x - g.player.x);
  const out: SimEvent[] = [];
  for (let i = 0; i < 600 && Math.abs(g.player.x - x) > 1.0; i++) out.push(...run(g, 1, { moveX: dir }));
  out.push(...run(g, 10));
  out.push(...run(g, 1, { buttons: Button.Interact }));
  out.push(...run(g, 1));
  return out;
}

function walkTo(g: Game, pred: () => boolean, dir: number, max = 900): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < max && !pred(); i++) out.push(...run(g, 1, { moveX: dir }));
  return out;
}

function killBoss(g: Game): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < 8; i++) {
    const b = ent(g, (e) => e.kind === "boss" && e.alive);
    if (!b) break;
    out.push(...run(g, 90));
    const bb = ent(g, (e) => e.kind === "boss" && e.alive);
    if (bb) damage(g, bb, bb.maxHp * 0.5, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    out.push(...g.drainEvents());
  }
  return out.concat(run(g, 200));
}

describe("Emberwake (side)", () => {
  const map = (row: string) => `
    ########################################
    #......................................#
    #......................................#
    ${row}
    ########################################`;
  const world = asciiWorld({
    start: "pinewood",
    areas: {
      pinewood: {
        view: "side",
        map: map("#.P.....T.......C......................#"),
        legend: { T: npc("old_tamsin"), C: { spawn: { kind: "object", ref: "chest", objectType: "chest", props: { item: "ember_boots" } } } },
        exits: [{ id: "up", rect: { x: 37, y: 1, w: 2, h: 3 }, toArea: "frozen_stair", toAnchor: "start", gate: { kind: "ability", ref: "dash", n: 1 } }],
      },
      frozen_stair: {
        view: "side",
        map: map("#.P.......K............................#"),
        legend: { K: { spawn: { kind: "pickup", ref: "beacon_key" } } },
        exits: [{ id: "up", rect: { x: 37, y: 1, w: 2, h: 3 }, toArea: "summit", toAnchor: "start" }],
      },
      summit: {
        view: "side",
        map: map("#.P...A.......................B.........#"),
        legend: { A: { spawn: { kind: "object", ref: "beacon" } }, B: { spawn: { kind: "boss", ref: "rime_warden" } } },
      },
    },
  });

  it("plays from the title to the win through quests, dialogue and rules", () => {
    const g = new Game({ spec: FIXTURES.side_emberwake!, world, seed: 3 });
    expect(g.state.mode).toBe("title");
    run(g, 1, { ui: { type: "start" } });
    expect(g.state.mode).toBe("intro");
    expect(g.state.dialogue?.text).toContain("nine nights");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.dialogue?.text).toContain("frost climbs");
    let all = run(g, 1, { ui: { type: "start" } });
    expect(g.state.mode).toBe("playing");
    g.d.pl.godMode = true;
    const main = () => g.state.quests.find((q) => q.id === "wake_the_flame")!;
    expect(main().state).toBe("active");
    expect(main().text).toBe("Find a way up the Frozen Stair");
    all = all.concat(run(g, 1));
    expect(ev(all, "banner").some((e) => e.t === "banner" && e.text === "The Pinewood")).toBe(true);

    // Talk to Tamsin: conditional start, choices, node actions.
    talkAt(g, 8.5);
    expect(g.state.mode).toBe("dialogue");
    expect(g.state.dialogue).toMatchObject({ who: "old_tamsin", name: "Old Tamsin", emote: "smug" });
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.dialogue?.choices.map((c) => c.enabled)).toEqual([true, true]);
    run(g, 1, { ui: { type: "dialogue_advance" } }); // needs a choice: stays
    expect(g.state.dialogue?.choices.length).toBe(2);
    run(g, 1, { ui: { type: "dialogue_choice", index: 0 } });
    expect(g.state.flags.met_tamsin).toBe(true);
    expect(g.state.player.inventory.warm_tea).toBe(1);
    expect(g.state.player.quickItem).toBe("warm_tea");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.quests.find((q) => q.id === "old_flames")?.state).toBe("active");
    const closed = run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.mode).toBe("playing");
    expect(closed.some((e) => e.t === "dialogue" && e.state === "close")).toBe(true);
    talkAt(g, 8.5);
    expect(g.state.dialogue?.text).toContain("Still here");
    run(g, 1, { buttons: Button.Interact });
    run(g, 2);
    expect(g.state.mode).toBe("playing");

    // The exit needs dash; the chest gives the boots.
    all = walkTo(g, () => g.player.x > 36.5, 1, 400);
    expect(g.state.areaId).toBe("pinewood");
    all = talkAt(g, 16.5);
    expect(g.state.player.abilities).toContain("dash");
    expect(all.some((e) => e.t === "ability" && e.ability === "dash")).toBe(true);
    expect(all.some((e) => e.t === "hint" && e.about === "dash" && e.text === "Press {dash} to dash through the air.")).toBe(true);
    all = walkTo(g, () => g.state.areaId === "frozen_stair" && g.state.mode === "playing", 1);
    all = all.concat(run(g, 2));
    expect(main().text).toBe("Find the Beacon Key");
    all = all.concat(walkTo(g, () => main().text !== "Find the Beacon Key", 1));
    expect(g.state.player.inventory.beacon_key).toBe(1);
    expect(main().text).toBe("Defeat the Rime Warden");

    // Summit: a rule banner, the boss fight, the beacon.
    all = walkTo(g, () => g.state.areaId === "summit" && g.state.mode === "playing", 1);
    all = all.concat(run(g, 2));
    expect(all.some((e) => e.t === "banner" && e.text === "Something waits in the cold.")).toBe(true);
    all = walkTo(g, () => !!g.state.boss, 1, 600);
    expect(g.state.boss?.name).toBe("The Rime Warden");
    all = killBoss(g);
    expect(all.some((e) => e.t === "boss" && e.state === "phase" && e.bark === "Then freeze with it!")).toBe(true);
    expect(all.some((e) => e.t === "boss" && e.state === "defeated")).toBe(true);
    expect(g.state.flags.boss_down).toBe(true);
    expect(g.state.weather).toBe("embers");
    expect(main().text).toBe("Relight the beacon");
    all = talkAt(g, 6.5).concat(run(g, 5));
    expect(g.state.lighting).toBe("dusk");
    expect(main().state).toBe("done");
    expect(g.state.mode).toBe("won");
    expect(all.some((e) => e.t === "end" && e.result === "won")).toBe(true);
  });
});

describe("The Last Lantern Route (top)", () => {
  const map = (row: string) => `
    ########################################
    #......................................#
    ${row}
    #......................................#
    ########################################`;
  const world = asciiWorld({
    start: "lowmarsh",
    areas: {
      lowmarsh: {
        view: "top",
        map: map("#.P.....O.....F........................#"),
        legend: { O: npc("postmaster_ode"), F: npc("baker_fen") },
        exits: [{ id: "e", rect: { x: 37, y: 1, w: 2, h: 3 }, toArea: "marsh_road", toAnchor: "start" }],
      },
      marsh_road: {
        view: "top",
        map: map("#.P.....S..............................#"),
        legend: { S: npc("hermit_sedge") },
        exits: [{ id: "e", rect: { x: 37, y: 1, w: 2, h: 3 }, toArea: "mill_cellars", toAnchor: "start", gate: { kind: "key", ref: "cellar_key", n: 1 } }],
      },
      mill_cellars: {
        view: "top",
        map: map("#.P.....M.............................U#"),
        legend: { M: npc("miller_ghost"), U: { spawn: { kind: "boss", ref: "the_unread" } } },
      },
    },
  });

  it("delivers the letters, shops, makes choices and wins", () => {
    const g = new Game({ spec: FIXTURES.top_lanternfox!, world, seed: 5, autostart: true });
    g.d.pl.godMode = true;
    const route = () => g.state.quests.find((q) => q.id === "the_route")!;
    expect(route().text).toBe("Collect the mail from Postmaster Ode");

    talkAt(g, 8.5);
    expect(g.state.dialogue?.who).toBe("postmaster_ode");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.mode).toBe("playing");
    expect(g.state.player.inventory).toMatchObject({ letter_fen: 1, letter_sedge: 1, letter_miller: 1 });
    expect(route().text).toBe("Deliver Fen's letter");

    // Fen: delivery on interact, dialogue, then her shop.
    talkAt(g, 14.5);
    expect(g.state.player.inventory.letter_fen).toBeUndefined();
    expect(route().text).toBe("Deliver Sedge's letter on the Marsh Road");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.mode).toBe("shop");
    expect(g.state.player.inventory.glim).toBe(10);
    expect(g.state.shop?.items).toEqual([
      { item: "heart_bun", price: 5, affordable: true },
      { item: "flare_kit", price: 20, affordable: false },
    ]);
    run(g, 1, { ui: { type: "shop_buy", item: "flare_kit" } });
    expect(g.state.player.inventory.glim).toBe(10);
    run(g, 1, { ui: { type: "shop_buy", item: "heart_bun" } });
    expect(g.state.player.inventory.glim).toBe(5);
    run(g, 1, { ui: { type: "close" } });
    expect(g.state.mode).toBe("playing");

    // Marsh road: Sedge's choice.
    walkTo(g, () => g.state.areaId === "marsh_road" && g.state.mode === "playing", 1);
    run(g, 2);
    talkAt(g, 8.5);
    expect(route().text).toBe("Find who the unaddressed letter is for");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    run(g, 1, { ui: { type: "dialogue_choice", index: 1 } });
    expect(g.state.flags.chose_doubt).toBe(true);
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.player.inventory.cellar_key).toBe(1);
    walkTo(g, () => g.state.areaId === "mill_cellars" && g.state.mode === "playing", 1);
    run(g, 2);
    expect(g.state.player.inventory.cellar_key).toBeUndefined();
    expect(route().text).toBe("Deliver the unaddressed letter");

    // The miller: a choice that only exists after doubting.
    talkAt(g, 8.5);
    expect(route().text).toBe("Face what waits below");
    run(g, 1, { ui: { type: "dialogue_advance" } });
    expect(g.state.dialogue?.choices.map((c) => c.enabled)).toEqual([true, true]);
    let all = run(g, 1, { ui: { type: "dialogue_choice", index: 1 } });
    expect(g.state.dialogue?.who).toBe("narrator");
    all = all.concat(run(g, 1, { ui: { type: "dialogue_advance" } }));
    expect(all.some((e) => e.t === "toast" && e.text === "The Unread is weakened.")).toBe(true);
    expect(g.state.flags.letter_read).toBe(true);

    // The boss: the phase-1 rule fires at the start of the fight.
    all = walkTo(g, () => !!g.state.boss, 1, 600);
    all = all.concat(run(g, 2));
    expect(all.some((e) => e.t === "banner" && e.text === "The words reach it.")).toBe(true);
    expect(g.state.boss?.phases).toBe(3);
    all = killBoss(g);
    expect(all.filter((e) => e.t === "boss" && e.state === "phase").length).toBe(2);
    expect(route().state).toBe("done");
    expect(g.state.mode).toBe("won");
  });

  it("talking again uses the later conditional entry point", () => {
    const g = new Game({ spec: FIXTURES.top_lanternfox!, world, seed: 5, autostart: true });
    g.state.flags.got_mail = true;
    talkAt(g, 8.5);
    expect(g.state.dialogue?.text).toContain("Still here?");
  });
});
