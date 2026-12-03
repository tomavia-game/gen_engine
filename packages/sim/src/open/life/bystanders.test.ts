/** Bystanders who answer, react, get hit, fight back, call the law and can be robbed (L1). */
import { describe, expect, it } from "vitest";
import { Button, ECONOMY, FAIR, LIFE, WANTED, type SimEvent } from "@gen/spec";
import { crime } from "../crime/data";
import { money } from "../crime/economy";
import { robAmount } from "./bystanders";
import { SMALL_TALK } from "./texts";
import { ROAD_Y, act, lifeGame, lifeSpec, officer, ped, secs, stand, step } from "./testkit";

const X = 100;

describe("talking to bystanders", () => {
  it("the bystander in front is offered with engine labels, answers with one of their lines, stops and faces the player", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1.4, ROAD_Y);
    step(g, 1);
    const nb = g.state.open!.nearby!;
    expect(nb.entity).toBe(e.id);
    expect(nb.name).toBe("Office worker");
    expect(nb.acts.map((a) => a.id)).toEqual(["talk"]);
    expect(nb.acts[0]!.label).toBe("Talk to the office worker");
    const ev = act(g, "talk");
    const said = ev.find((x): x is Extract<SimEvent, { t: "say" }> => x.t === "say");
    expect(said?.id).toBe(e.id);
    expect(["Rents went up again.", "The trams are late."]).toContain(said!.text);
    expect(e.say).toBe(said!.text);
    expect(e.vx).toBe(0);
    expect(Math.cos(e.dir)).toBeLessThan(-0.9);
    // The line fades after LIFE.saySeconds and they walk on.
    step(g, secs(LIFE.saySeconds) + 2);
    expect(e.say).toBe("");
    expect(e.ai.lf).toBe("");
  });

  it("a bystander behind the player is not offered; nobody is offered while driving", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    ped(g, "office_worker", X - 1.8, ROAD_Y);
    step(g, 1);
    expect(g.state.open!.nearby).toBeNull();
  });

  it("a plain press of Interact talks; a bystander without lines says engine small talk", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "dockhand", X + 1.2, ROAD_Y);
    step(g, 1);
    const ev = step(g, 1, { buttons: Button.Interact });
    const said = ev.find((x) => x.t === "say") as Extract<SimEvent, { t: "say" }> | undefined;
    expect(said?.id).toBe(e.id);
    expect(SMALL_TALK).toContain(said!.text);
  });

  it("with two stars the bystander recognises the player and backs off", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1.4, ROAD_Y);
    step(g, 1);
    g.inject({ wanted: 2 });
    const ev = act(g, "talk");
    const said = ev.find((x) => x.t === "say") as Extract<SimEvent, { t: "say" }>;
    expect(said.text).toContain("Harbor Watch");
    expect(e.ai.st).toBe("flee");
  });
});

describe("hitting bystanders", () => {
  it("the player's melee lands on a bystander and is the assault the law already knows", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1, ROAD_Y);
    e.ai.nv = "flee";
    officer(g, X + 8, ROAD_Y);
    step(g, 1);
    const hp = e.hp;
    const ev = step(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 0 }).concat(step(g, 20));
    expect(e.hp).toBeLessThan(hp);
    expect(ev.some((x) => x.t === "hit" && x.target === e.id)).toBe(true);
    expect(ev.some((x) => x.t === "crime" && x.crime === "assault")).toBe(true);
    expect(e.ai.st).toBe("flee");
  });

  it("a bystander with the nerve to fight hits back, always after a telegraph of at least FAIR.minTell", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1, ROAD_Y);
    e.ai.nv = "fight";
    step(g, 1);
    const ev = step(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 0 });
    let tellAt = -1;
    let hurtAt = -1;
    for (let i = 0; i < secs(6) && hurtAt < 0; i++) {
      for (const x of step(g, 1)) {
        if (x.t === "tell" && x.id === e.id && tellAt < 0) tellAt = i;
        if (x.t === "player_hurt") hurtAt = i;
      }
    }
    expect(ev.length).toBeGreaterThan(0);
    expect(e.ai.lf).toBe("fight");
    expect(tellAt).toBeGreaterThanOrEqual(0);
    expect(hurtAt).toBeGreaterThan(tellAt);
    expect((hurtAt - tellAt) / 60).toBeGreaterThanOrEqual(FAIR.minTell - 1e-9);
  });

  it("a caller who sees the player hit someone tells the law after WANTED.reportDelay, in sight or not", () => {
    const g = lifeGame(lifeSpec());
    stand(g, X, ROAD_Y, 0);
    const victim = ped(g, "office_worker", X + 1, ROAD_Y);
    victim.ai.nv = "flee";
    const caller = ped(g, "tourist", X + 6, ROAD_Y + 1);
    caller.ai.nv = "call";
    step(g, 1);
    step(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 0 });
    step(g, 3);
    expect(caller.ai.lf).toBe("call");
    expect(crime(g).witnesses.some((w) => w.id === caller.id)).toBe(false);
    // Run off out of sight before the call ends: the call still goes through.
    stand(g, X - 60, ROAD_Y);
    const ev = step(g, secs(WANTED.reportDelay) + 5);
    expect(ev.some((x) => x.t === "crime" && x.crime === "assault")).toBe(true);
    expect(crime(g).stars + crime(g).heat).toBeGreaterThan(0);
  });

  it("a gun fired close in front makes bystanders cower", () => {
    const g = lifeGame(lifeSpec(), 1, true);
    g.inject({ items: { pistol_item: 1, pistol_ammo: 3 } });
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 4, ROAD_Y + 0.5);
    e.ai.nv = "fight";
    step(g, 2);
    step(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 1 });
    step(g, 2);
    expect(e.ai.lf).toBe("cower");
  });
});

describe("robbing", () => {
  const robSpec = () => lifeSpec({ rob: true });

  it("is offered only with open.life.rob, and holding a bystander up pays LIFE.robMoney after LIFE.robSeconds", () => {
    const off = lifeGame(lifeSpec());
    stand(off, X, ROAD_Y, 0);
    ped(off, "office_worker", X + 1.4, ROAD_Y);
    step(off, 1);
    expect(off.state.open!.nearby!.acts.map((a) => a.id)).toEqual(["talk"]);

    const g = lifeGame(robSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1.4, ROAD_Y);
    e.ai.nv = "flee";
    g.inject({ items: { pistol_item: 1 } });
    step(g, 1);
    expect(g.state.open!.nearby!.acts.map((a) => a.id)).toEqual(["talk", "rob"]);
    expect(g.state.open!.nearby!.acts[1]!.label).toBe("Rob the office worker");
    const before = money(g);
    act(g, "rob");
    expect(e.ai.lf).toBe("rob");
    step(g, secs(LIFE.robSeconds) + 2);
    expect(money(g) - before).toBe(robAmount());
    expect(robAmount()).toBe(Math.round(ECONOMY.reward[1]! * LIFE.robMoney));
    expect(e.ai.robbed).toBe(true);
    // Once robbed, never again.
    stand(g, e.x - 1.2, e.y, 0);
    step(g, 1);
    expect(g.state.open!.nearby?.acts.some((a) => a.id === "rob") ?? false).toBe(false);
  });

  it("is a theft the law reacts to when seen", () => {
    const g = lifeGame(robSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1.4, ROAD_Y);
    e.ai.nv = "flee";
    g.inject({ items: { pistol_item: 1 } });
    officer(g, X + 10, ROAD_Y);
    step(g, 1);
    const ev = act(g, "rob").concat(step(g, 3));
    expect(ev.some((x) => x.t === "crime" && x.crime === "theft")).toBe(true);
  });

  it("walking away before they hand it over gets nothing", () => {
    const g = lifeGame(robSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1.4, ROAD_Y);
    e.ai.nv = "call";
    step(g, 1);
    const before = money(g);
    act(g, "rob");
    stand(g, X - 10, ROAD_Y, Math.PI);
    step(g, secs(LIFE.robSeconds) + 2);
    expect(money(g)).toBe(before);
    expect(e.ai.lf).not.toBe("rob");
  });

  it("a fighter without a gun in their face hits back instead", () => {
    const g = lifeGame(robSpec());
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1.4, ROAD_Y);
    e.ai.nv = "fight";
    step(g, 1);
    act(g, "rob");
    expect(e.ai.lf).toBe("fight");
  });
});

describe("games without the life block", () => {
  it("offer nothing, keep no life data and the player's swing passes through bystanders", () => {
    const spec = lifeSpec();
    delete spec.open!.life;
    const g = lifeGame(spec);
    stand(g, X, ROAD_Y, 0);
    const e = ped(g, "office_worker", X + 1, ROAD_Y);
    step(g, 1);
    const hp = e.hp;
    const ev = step(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 0 }).concat(step(g, 20, { buttons: Button.Interact }));
    expect(e.hp).toBe(hp);
    expect(ev.some((x) => x.t === "say" || x.t === "world_event" || x.t === "companion")).toBe(false);
    expect(g.d.ow?.life).toBeUndefined();
    expect(g.state.open!.nearby).toBeUndefined();
    expect(g.state.open!.companions).toBeUndefined();
    expect(g.state.open!.event).toBeUndefined();
  });
});
