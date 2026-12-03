/**
 * The city layer's prompt key and the shop's Sell list: the key buys here when the money
 * is there, else starts the job offered, else stops the running job; the Sell list uses
 * the sim's own offers.
 */
import { describe, expect, it } from "vitest";
import type { JobView, PropertyView } from "@gen/spec";
import { sellOffers } from "@gen/sim/open/city/sell";
import { citySpec } from "@gen/sim/open/city/test-helpers";
import { cityCommand } from "./CityHud";

const job = (state: "offer" | "running"): JobView => ({ job: "cab_fares", name: "Cab Fares", kind: "taxi", instruction: "", target: null, done: 0, earned: 0, timeLeft: -1, state });
const loft = (owned: boolean): PropertyView => ({ id: "quay_loft", name: "Quay Loft", owned, price: 400, income: 40, x: 0, y: 0, here: true });

describe("city prompt key", () => {
  it("buys when affordable, starts an offered job, stops a running one", () => {
    expect(cityCommand(null, loft(false), 500)).toEqual({ type: "buy_property", property: "quay_loft" });
    expect(cityCommand(job("offer"), loft(false), 100)).toEqual({ type: "job", job: "cab_fares" });
    expect(cityCommand(job("running"), undefined, 0)).toEqual({ type: "job", job: "cab_fares" });
    // At a place for sale, the key never stops the job by surprise.
    expect(cityCommand(job("running"), loft(false), 100)).toBeNull();
    expect(cityCommand(null, loft(true), 1000)).toBeNull();
  });

  it("the Sell list is the sim's offers", () => {
    const spec = citySpec();
    const offers = sellOffers(spec, { medkit: 2, gull_crate: 1 }, spec.npcs.find((n) => n.id === "rook_tamsin")!.shop);
    expect(offers).toEqual([{ item: "medkit", n: 2, price: 8 }]);
  });
});
