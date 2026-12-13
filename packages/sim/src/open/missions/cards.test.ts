/**
 * Card equals outcome, for every mission of both reference games (issues #1, #6 and #15; tracker
 * check "what an offer card states equals what the sim does"):
 *
 * - the money on the offer card is the money the player gains when the mission passes, and the
 *   amount the "Mission passed" line names;
 * - a timed mission's card states the clock its timed step really gets: taken where the card was
 *   shown, the earlier steps finished where their targets are, the clock the stage arms is the one
 *   the card promised;
 * - an untimed mission's card names no time limit.
 *
 * Each mission is taken at its giver (or its place) with the missions it needs done, the way a
 * player meets it.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import type { Game } from "../../game";
import { completeStage } from "../../logic/quests";
import { run } from "../../testing";
import { openGame, openSpec, place } from "../core/test-helpers";
import { missions } from "./data";
import { openOffer } from "./offers";
import { landmarkPoint } from "./places";

const FIXTURES = ["open_saltmarrow", "open_sundered_vale"] as const;
/** Objectives a clock can time (a route to a place); verify reports a timer on any other (open.timer_not_route). */
const ROUTED = new Set(["race", "drive", "reach", "deliver", "steal", "escort", "chase", "destroy"]);

/** A game at the mission's giver, with the missions it needs done and the offer card open. */
function atOffer(spec: GameSpec, quest: string): Game {
  const g = openGame(structuredClone(spec));
  const qd = spec.quests.find((q) => q.id === quest)!;
  // Every mission it needs, and the ones those need, done.
  const done: Record<string, number> = {};
  const need = [quest];
  while (need.length) {
    const cur = need.pop();
    const q = spec.quests.find((x) => x.id === cur);
    for (const r of q?.mission?.requires ?? []) if (r.kind === "quest" && r.ref && done[r.ref] === undefined) (done[r.ref] = -1), need.push(r.ref);
  }
  g.inject({ quests: done, noTutorial: true, hour: 10 });
  const ms = qd.mission!;
  const sp = ms.giver ? g.area.spawns.find((s) => s.kind === "npc" && s.ref === ms.giver) : undefined;
  const pt = sp ?? (ms.at ? landmarkPoint(g, ms.at) : null);
  if (pt && (!("area" in pt) || pt.area === g.area.id)) place(g, pt.x + 1, pt.y);
  run(g, 1);
  g.drainEvents();
  openOffer(g, quest);
  run(g, 1);
  return g;
}

const money = (g: Game) => (g.spec.progression.currency ? g.state.player.inventory[g.spec.progression.currency] ?? 0 : 0);
const qstate = (g: Game, id: string) => g.state.quests.find((q) => q.id === id)!;

for (const id of FIXTURES) {
  const spec = openSpec(id);
  const list = spec.quests.filter((q) => q.mission);

  describe(`${id}: every mission's offer card is what the mission does`, () => {
    it("has missions to check", () => expect(list.length).toBeGreaterThan(3));

    for (const qd of list) {
      it(`${qd.id}: the money on the card is the money paid`, () => {
        const g = atOffer(spec, qd.id);
        const card = g.state.open!.offer!;
        expect(card.quest).toBe(qd.id);
        run(g, 1, { ui: { type: "accept" } });
        const before = money(g);
        // Finish every stage where its target is, as a player would.
        for (let k = 0; k < qd.stages.length && qstate(g, qd.id).state === "active"; k++) {
          const t = qstate(g, qd.id).target;
          if (t && t.area === g.area.id) place(g, t.x, t.y);
          completeStage(g, qd.id);
          g.inject({});
        }
        const ev = run(g, 3);
        expect(qstate(g, qd.id).state).toBe("done");
        expect(missions(g).passed[qd.id]).toBe(1);
        expect(money(g) - before, `${qd.id} paid`).toBe(card.reward);
        const passed = ev.find((e) => e.t === "mission" && e.quest === qd.id && e.state === "passed");
        expect(passed).toMatchObject({ reward: card.reward });
      });

      const timed = qd.stages.findIndex((st) => (st.timer ?? 0) > 0);
      // Every step with a route timed in turn (a copy of the mission), so the card is held to the clock of steps of every kind.
      for (let k = 0; k < qd.stages.length; k++) {
        if (k === timed || !ROUTED.has(qd.stages[k]!.objective.type)) continue;
        it(`${qd.id}, step ${k + 1} timed: the card states the clock it gets`, () => {
          const copy = structuredClone(spec);
          const st = copy.quests.find((q) => q.id === qd.id)!.stages;
          for (const x of st) delete x.timer;
          st[k]!.timer = 2;
          clockAsCard(copy, qd.id, k);
        });
      }
      if (timed < 0) {
        it(`${qd.id}: untimed, and the card says no time limit`, () => {
          const card = atOffer(spec, qd.id).state.open!.offer!;
          expect(card.timeLimit).toBeUndefined();
          expect(card.timeText).toBeUndefined();
        });
        continue;
      }
      it(`${qd.id}: step ${timed + 1} gets the clock the card states`, () => clockAsCard(spec, qd.id, timed));
    }
  });
}

/** Take the mission where its card is shown, finish the steps before the timed one where their targets are: the clock is the card's. */
function clockAsCard(spec: GameSpec, quest: string, timed: number): void {
        const qd = spec.quests.find((q) => q.id === quest)!;
        const g = atOffer(spec, qd.id);
        const card = g.state.open!.offer!;
        expect(card.timeLimit).toBeGreaterThan(0);
        expect(card.timeText).toMatch(new RegExp(`^(Timed|Step ${timed + 1} is timed): `));
        run(g, 1, { ui: { type: "accept" } });
        for (let k = 0; k < timed; k++) {
          const t = qstate(g, qd.id).target;
          if (t && t.area === g.area.id) place(g, t.x, t.y);
          completeStage(g, qd.id);
          g.inject({});
        }
        // The begin actions run and the clock arms where the player stands now.
        run(g, 2);
        const s = missions(g).stages[qd.id]!;
        expect(s.stage).toBe(timed);
        expect(s.limit).toBeGreaterThan(0);
        const armed = s.limit - s.t;
        // Within two seconds (the clock ran for the ticks above), or 5% of a long limit.
        expect(Math.abs(armed - card.timeLimit!), `${qd.id}: card ${card.timeLimit}s, stage ${armed.toFixed(1)}s`).toBeLessThanOrEqual(Math.max(2, card.timeLimit! * 0.05));
        expect(qstate(g, qd.id).timeLeft).toBeGreaterThan(0);
}
