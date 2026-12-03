/**
 * Static checks of side jobs and property (city.ts): the city fixture with C1 content is
 * clean, and each targeted break fires its code at the path to edit.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec, Issue } from "@gen/spec";
import { cityAdditions } from "@gen/sim/open/city/test-helpers";
import { staticCheck } from "../static";
import { openFixture } from "./testkit";

const CITY_CODES = ["city.job_invalid", "city.property_invalid", "city.buy_unaffordable", "open.outside_open", "ref.missing"];

function check(mut?: (s: GameSpec) => void): Issue[] {
  const s = openFixture("open_saltmarrow");
  cityAdditions(s);
  mut?.(s);
  return staticCheck(s).issues;
}
const city = (issues: Issue[]) => issues.filter((i) => CITY_CODES.includes(i.code) && /jobs|properties|objective|give_property|owns|items/.test(i.path));

describe("side jobs and property: static checks", () => {
  it("the city fixture with jobs, a property and armour has no findings of its own", () => {
    expect(city(check())).toEqual([]);
  });

  it("flags a taxi without a vehicle, a vigilante not working for the law, a rampage against nobody", () => {
    const issues = check((s) => {
      s.jobs![0]!.vehicle = "";
      s.jobs![2]!.faction = "brass_gulls";
      s.jobs![4]!.faction = "nobody";
    });
    const paths = issues.filter((i) => i.code === "city.job_invalid").map((i) => i.path);
    expect(paths).toContain("jobs[0].vehicle");
    expect(paths).toContain("jobs[2].faction");
    expect(paths).toContain("jobs[4].faction");
  });

  it("flags a job place that is not a job landmark, and a vehicle job nobody can start", () => {
    const issues = check((s) => {
      s.jobs![0]!.at = "pier_four";
      s.jobs![1]!.at = "";
      s.jobs![1]!.vehicle = "watch_van";
    });
    expect(issues.find((i) => i.code === "city.job_invalid" && i.path === "jobs[0].at")?.severity).toBe("warn");
    expect(issues.find((i) => i.code === "city.job_invalid" && i.path === "jobs[1].at")?.message).toMatch(/nothing gives the player one/);
  });

  it("flags a property at the wrong kind of place and unknown refs in objectives and actions", () => {
    const issues = check((s) => {
      s.properties![0]!.at = "glass_plaza";
      s.quests[0]!.stages[0]!.objective = { ...s.quests[0]!.stages[0]!.objective, type: "buy", ref: "nowhere" };
    });
    expect(issues.find((i) => i.code === "city.property_invalid" && i.path === "properties[0].at")).toBeTruthy();
    expect(issues.find((i) => i.code === "ref.missing" && i.path === "quests[0].stages[0].objective.ref")).toBeTruthy();
  });

  it("a story mission that must buy a place the story cannot pay for is an error without jobs, a note with them", () => {
    const buyFirst = (s: GameSpec) => {
      s.properties![0]!.price = 5;
      const q = s.quests.find((x) => x.mission?.kind === "story")!;
      q.stages.unshift({ ...q.stages[0]!, text: "Buy the Quay Loft", objective: { ...q.stages[0]!.objective, type: "buy", ref: "quay_loft", n: 1, to: "" }, begin: [], fail: [], timer: 0 });
    };
    const withJobs = check(buyFirst).find((i) => i.code === "city.buy_unaffordable");
    expect(withJobs?.message).toMatch(/side-job runs/);
    const without = check((s) => {
      buyFirst(s);
      s.jobs = [];
      // The loft mission's own job stage goes with the jobs, or the story would not finish.
      for (const q of s.quests) q.stages = q.stages.filter((st) => st.objective.type !== "job");
      for (const r of s.regions) for (const l of r.landmarks) if (l.poi === "job") l.poi = "landmark";
    }).find((i) => i.code === "city.buy_unaffordable");
    expect(without?.severity).toBe("error");
  });

  it("jobs and property in a game without open settings are flagged", () => {
    const s = structuredClone(openFixture("open_saltmarrow"));
    cityAdditions(s);
    const lantern = staticCheck({ ...s, open: undefined } as GameSpec).issues;
    expect(lantern.some((i) => i.code === "open.outside_open" && i.path === "jobs")).toBe(true);
  });
});
