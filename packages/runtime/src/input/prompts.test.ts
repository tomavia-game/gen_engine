/** G2: one prompt stack, at most one owner per control, and the option keys follow it. */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { Button, Flag, type EntityView, type NearbyView, type SimState } from "@gen/spec";
import { optionCommand, promptStack, promptText } from "./prompts";

const city = OPEN_FIXTURES.open_saltmarrow!;

const ent = (id: number, kind: EntityView["kind"], flags = 0, ref = "x"): EntityView =>
  ({ id, kind, ref, x: 0, y: 0, flags } as unknown as EntityView);

function st(open: Record<string, unknown>, entities: EntityView[] = []): SimState {
  return { mode: "playing", entities, player: { inventory: {} }, open: { markers: [], ...open } } as unknown as SimState;
}

const ped: NearbyView = { entity: 7, name: "Office worker", acts: [{ id: "talk", label: "Talk to the office worker" }, { id: "rob", label: "Rob the office worker" }, { id: "ask", label: "Ask the office worker along" }] };
const rook: NearbyView = { entity: 9, name: "Rook", acts: [{ id: "talk", label: "Talk to Rook" }, { id: "wait", label: "Tell Rook to wait here" }, { id: "dismiss", label: "Part ways with Rook" }] };
const ctrl = (s: ReturnType<typeof promptStack>) => s.entries.map((e) => [e.id, e.control]);

describe("prompt stack", () => {
  it("is empty outside an open world or outside play", () => {
    expect(promptStack({ ...st({}), open: undefined } as unknown as SimState, city).entries).toEqual([]);
    expect(promptStack({ ...st({ nearby: ped }, [ent(7, "ped")]), mode: "paused" } as unknown as SimState, city).entries).toEqual([]);
  });

  it("gives the first nearby act Interact and the next ones the two options", () => {
    const s = promptStack(st({ nearby: ped }, [ent(7, "ped")]), city);
    expect(s.title).toBe("Office worker");
    expect(ctrl(s)).toEqual([["life:talk", "interact"], ["life:rob", "option"], ["life:ask", "option2"]]);
    expect(s.padOptions).toBe(2);
    expect(optionCommand(s, 1)).toEqual({ type: "act", act: "rob" });
    expect(optionCommand(s, 2)).toEqual({ type: "act", act: "ask" });
  });

  it("lets the core keep Interact for a character it serves, and moves no act onto it", () => {
    const s = promptStack(st({ nearby: rook }, [ent(9, "npc", Flag.Interactable)]), city, { coreLabel: () => "Talk to Rook" });
    expect(ctrl(s)).toEqual([["core:9", "interact"], ["life:wait", "option"], ["life:dismiss", "option2"]]);
  });

  it("moves a displaced wild prompt to the first option, never two owners of Interact", () => {
    const s = promptStack(st({ needs: { prompt: { act: "feed", label: "{interact} Feed the goat" } } }, [ent(3, "npc", Flag.Interactable)]), city, { coreLabel: () => "Talk to Mara" });
    expect(ctrl(s)).toEqual([["core:3", "interact"], ["wild:feed", "option"]]);
    expect(s.entries[1]!.label).toBe("Feed the goat");
    expect(s.entries.filter((e) => e.control === "interact")).toHaveLength(1);
  });

  it("gives the explore climb Jump, and says so for the input layer", () => {
    const s = promptStack(st({ explore: { prompt: "climb", what: "the ladder", level: 0 } }), city);
    expect(ctrl(s)).toEqual([["explore:climb", "jump"]]);
    expect(s.jump).toBe(true);
    expect(s.entries[0]!.bit).toBe(Button.Jump);
    expect(promptText({ prompt: "climb", what: "the ladder", level: 1 } as never)!.text).toBe("Climb down the ladder");
  });

  it("offers a job and an affordable place as options, an unaffordable one as information", () => {
    const job = { job: "cab", name: "Cab Shift", kind: "taxi", instruction: "Pick up fares.", target: null, done: 0, earned: 0, timeLeft: -1, state: "offer", pay: 40 };
    const rich = promptStack(st({ job, money: 5000, properties: [{ id: "loft", name: "Quay Loft", owned: false, price: 900, income: 20, x: 0, y: 0, here: true }] }), city);
    expect(ctrl(rich)).toEqual([["city:buy:loft", "option"], ["city:start:cab", "option2"]]);
    const poor = promptStack(st({ money: 100, properties: [{ id: "loft", name: "Quay Loft", owned: false, price: 900, income: 0, x: 0, y: 0, here: true }] }), city);
    expect(poor.entries[0]!.info).toBe(true);
    expect(poor.entries[0]!.detail).toContain("800 more");
    expect(poor.padOptions).toBe(0);
  });

  it("keeps T for the place the guide says to buy with T while a companion stands beside the player (#153)", () => {
    const moss: NearbyView = { entity: 7, name: "Moss", acts: [{ id: "talk", label: "Talk to Moss" }, { id: "wait", label: "Tell Moss to wait here" }, { id: "dismiss", label: "Part ways with Moss" }] };
    const loft = { id: "drip_loft", name: "Drip Loft", owned: false, price: 400, income: 0, safehouse: true, x: 0, y: 0, here: true };
    const s = promptStack(
      { ...st({ nearby: moss, money: 663, properties: [loft] }, [ent(7, "npc")]), guide: { instruction: "Buy Drip Loft in Lantern Ring for 400 credits.", reason: "", target: null, how: "Stand at its door and press {option} to buy it." } } as unknown as SimState,
      city,
    );
    // The guide's {option} is T: T must buy, and no companion order may sit on it.
    expect(optionCommand(s, 1)).toEqual({ type: "buy_property", property: "drip_loft" });
    expect(ctrl(s)).toEqual([["life:talk", "interact"], ["city:buy:drip_loft", "option"], ["life:wait", "option2"], ["life:dismiss", null]]);
    // A running job's stop ("press {option} on foot to stop the job") keeps T the same way.
    const job = { job: "cab", name: "Cab Shift", kind: "taxi", instruction: "", target: null, done: 0, earned: 0, timeLeft: -1, state: "running" };
    expect(optionCommand(promptStack(st({ nearby: moss, job }, [ent(7, "npc")]), city), 1)).toEqual({ type: "job", job: "cab" });
  });

  it("leaves X and Y to the vehicle while driving", () => {
    const job = { job: "cab", name: "Cab Shift", kind: "taxi", instruction: "", target: null, done: 0, earned: 0, timeLeft: -1, state: "running" };
    const s = promptStack(st({ vehicle: { id: 1 }, job, nearby: ped }, [ent(7, "ped")]), city);
    expect(ctrl(s)).toEqual([["city:stop:cab", "option"]]);
    expect(s.padOptions).toBe(0);
  });
});
