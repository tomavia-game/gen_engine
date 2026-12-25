import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HUD_AUTO_KITS, HUD_KIT_IDS, type GameSpec, type HudKitId, type MissionOfferView, type SimState } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { HudContext, type HudCtx } from "../context";
import { Notices } from "../notices";
import { pressGuarded } from "../nav";
import type { InputSource } from "../../contracts";
import { DeadScreen } from "../screens/Menus";
import { FailedCard } from "../open/MissionCards";
import { CAPTION_MS, CLASSIC_DEAD_GUARD_MS, Captions, OFFER_BANNER_MS, flowPlan, introStep, offerBanner, offerStep } from "./flow";
import { kitRuntime } from "./runtime";

const city = OPEN_FIXTURES.open_saltmarrow as GameSpec;
const side = FIXTURES.side_emberwake as GameSpec;
const AUTO = HUD_AUTO_KITS as readonly HudKitId[];
const kit = (id: HudKitId, spec: GameSpec = city) => kitRuntime(spec, { touch: false, force: id });

const offer: MissionOfferView = { quest: "m1", kind: "story", title: "The Van", giver: "Ines", desc: "", first: "", reward: 200, currency: "", extras: ["a pistol"] };

function state(patch: Partial<SimState> = {}): SimState {
  return {
    tick: 0, mode: "playing", areaId: "open", roomId: "", entities: [],
    player: { entity: 1, hp: 0, maxHp: 100, abilities: [], inventory: {}, weapons: { primary: "", secondary: "", special: "" }, cooldowns: { attack: 1, secondary: 1, special: 1, dash: 1 }, level: 1, xp: 0, xpNext: 10, upgrades: [], charges: {}, invuln: 0, combo: 0, grounded: true, aim: { x: 1, y: 0 } },
    quests: [], dialogue: null, draft: [], shop: null, boss: null, camera: { x: 0, y: 0, bounds: null }, flags: {}, vars: {}, wave: null,
    lighting: "day", weather: "none", music: "", timeScale: 1, stats: { ticks: 0, deaths: 1, kills: 0, damageDealt: 0, damageTaken: 0, itemsCollected: 0, secretsFound: 0 },
    timeLeft: -1, guide: null, ...patch,
  } as SimState;
}

function ctx(spec: GameSpec, s: SimState, id: HudKitId): HudCtx {
  const input = { kind: "keyboard", read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return {
    spec, assets: { base: "", slots: {}, assets: {} }, state: s, input, game: null, kind: "keyboard", view: spec.meta.view, notices: new Notices(() => 0),
    relevant: 0, paused: false, send: () => {}, store: { getState: () => s, drainEvents: () => [], subscribe: () => () => {} }, openHelp: () => {},
    sound: () => {}, kit: kitRuntime(spec, { touch: false, force: id }),
  };
}
const html = (c: HudCtx, el: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(HudContext.Provider, { value: c }, el));

describe("what stops play, per kit", () => {
  it("the six kits run the intro as captions, take an offer at once and accept a press sooner after a death", () => {
    for (const id of AUTO) expect(flowPlan(kit(id)), id).toEqual({ captions: true, instant: true, deadGuardMs: 350 });
    expect(flowPlan(kit("classic"))).toEqual({ captions: false, instant: false, deadGuardMs: CLASSIC_DEAD_GUARD_MS });
    expect(flowPlan(null)).toEqual({ captions: false, instant: false, deadGuardMs: CLASSIC_DEAD_GUARD_MS });
    for (const id of HUD_KIT_IDS) expect(flowPlan(kit(id)).deadGuardMs, id).toBeLessThanOrEqual(CLASSIC_DEAD_GUARD_MS);
  });

  it("a game that asks before a mission keeps its offer card in every kit", () => {
    for (const id of AUTO) {
      const asks = kitRuntime({ ...city, meta: { ...city.meta, hud: { kit: id, offers: "ask" } } }, { touch: false });
      expect(flowPlan(asks).instant, id).toBe(false);
      expect(flowPlan(asks).captions, id).toBe(true);
    }
  });
});

describe("the intro as captions", () => {
  it("starts play once when the intro opens, and is ready again after it", () => {
    let sent = false;
    const seen: boolean[] = [];
    for (const mode of ["title", "intro", "intro", "playing", "dead", "playing", "title", "intro"] as SimState["mode"][]) {
      const step = introStep(mode, true, sent);
      sent = step.sent;
      seen.push(step.start);
    }
    expect(seen).toEqual([false, true, false, false, false, false, false, true]);
  });

  it("leaves the intro pages alone in today's HUD", () => {
    expect(introStep("intro", false, false)).toEqual({ sent: false, start: false });
  });

  it("draws one line at a time over play and nothing on any other screen", () => {
    const lines = ["The forge is cold.", "Wake it."];
    const playing = html(ctx(side, state(), "ghost"), createElement(Captions, { lines }));
    expect(playing).toContain("The forge is cold.");
    expect(playing).not.toContain("Wake it.");
    expect(playing).toContain('role="status"');
    expect(html(ctx(side, state({ mode: "dead" }), "ghost"), createElement(Captions, { lines }))).toBe("");
    expect(html(ctx(side, state(), "ghost"), createElement(Captions, { lines: [] }))).toBe("");
    expect(CAPTION_MS).toBeLessThanOrEqual(4000);
  });
});

describe("a mission offer taken at once", () => {
  it("accepts each offer once and is ready for the next", () => {
    let taken = "";
    const run = (o: Pick<MissionOfferView, "quest"> | null, instant = true) => {
      const step = offerStep(o, instant, taken);
      taken = step.taken;
      return step.accept;
    };
    expect(run({ quest: "m1" })).toBe(true);
    expect(run({ quest: "m1" })).toBe(false);
    expect(run(null)).toBe(false);
    expect(run({ quest: "m1" })).toBe(true);
    expect(run({ quest: "m2" })).toBe(true);
    expect(run(null)).toBe(false);
    expect(run({ quest: "m3" }, false)).toBe(false);
    expect(taken).toBe("");
  });

  it("says in a banner what was taken, from whom and for what", () => {
    const b = offerBanner(city, offer);
    expect(b).toMatchObject({ key: "mission:start:m1", replace: true, title: "The Van", sub: "Story mission from Ines", ms: OFFER_BANNER_MS });
    expect(b.body).toMatch(/^Reward: .*200.*, a pistol$/);
    expect(offerBanner(city, { ...offer, giver: "", reward: 0, extras: [] })).toMatchObject({ sub: "Story mission", body: undefined });
    expect(OFFER_BANNER_MS).toBeLessThanOrEqual(3500);
  });
});

describe("death and a failed mission", () => {
  it("a press is ignored only inside the guard", () => {
    expect(pressGuarded(1000, 800, 350)).toBe(true);
    expect(pressGuarded(1150, 800, 350)).toBe(false);
    expect(pressGuarded(1000, 1000, undefined)).toBe(false);
    for (const id of AUTO) {
      const guard = flowPlan(kit(id)).deadGuardMs;
      expect(pressGuarded(guard, 0, guard), id).toBe(false);
      expect(pressGuarded(guard - 1, 0, guard), id).toBe(true);
    }
  });

  it("the six kits put the focus on Try again as the death screen opens; today's HUD does not", () => {
    const dead = state({ mode: "dead" });
    for (const id of AUTO) {
      const out = html(ctx(side, dead, id), createElement(DeadScreen, { active: true }));
      expect(out, id).toMatch(/<button[^>]*data-gx-autofocus[^>]*>.*Try again/s);
    }
    const classic = html(ctx(side, dead, "classic"), createElement(DeadScreen, { active: true }));
    expect(classic).toContain("Try again");
    expect(classic).not.toContain("data-gx-autofocus");
  });

  it("a failed mission opens with Retry focused, and with Abandon alone when it cannot be retried", () => {
    const failed = (canRetry: boolean) => state({ mode: "failed", open: { failed: { quest: "m1", title: "The Van", why: "The van was lost.", canRetry } } as SimState["open"] });
    for (const id of HUD_KIT_IDS) {
      const out = html(ctx(city, failed(true), id), createElement(FailedCard, { active: true }));
      expect(out, id).toMatch(/<button[^>]*data-gx-autofocus[^>]*>.*?Retry/s);
      expect(out.indexOf("Retry"), id).toBeLessThan(out.indexOf("Abandon"));
      const none = html(ctx(city, failed(false), id), createElement(FailedCard, { active: true }));
      expect(none, id).not.toContain("Retry");
      expect(none, id).toContain("Abandon");
    }
  });
});
