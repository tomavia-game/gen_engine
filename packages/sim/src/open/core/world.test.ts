/** Districts, the map and markers, menus and the waypoint. */
import { describe, expect, it } from "vitest";
import { OPEN, districtAt } from "@gen/spec";
import { memory } from "../../area";
import { input, run } from "../../testing";
import { core } from "./data";
import { decodeBits, encodeBits, isExplored } from "./map";
import { openGame, openSpec, place, quest, rule } from "./test-helpers";

describe("districts", () => {
  it("entering a district shows its banner once, fires enter_region and counts for reach and in_region", () => {
    const spec = openSpec("open_saltmarrow", true, (s) => {
      const target = s.regions.find((r) => r.layout === "top_open" && r.id !== "old_quarter")!.id;
      s.rules = [
        rule({ id: "in", on: "enter_region", ref: target, n: 0, if: [{ test: "in_region", ref: target, op: "is", n: 0 }], do: [{ do: "set_flag", ref: "entered", n: 0, at: "", text: "" }], once: true }),
      ];
      s.quests = [quest({ id: "go", title: "Go", main: true, auto: true, stages: [{ text: "Go there", objective: { type: "reach", ref: target } }] })];
    });
    const g = openGame(spec);
    const target = spec.rules[0]!.ref;
    const d = g.area.open!.districts.find((x) => x.regionId === target)!;
    expect(g.state.open!.region).toBe(g.area.regionId);
    place(g, d.center.x, d.center.y);
    const ev = run(g, 2);
    expect(g.state.open!.region).toBe(target);
    expect(ev.filter((e) => e.t === "banner" && e.text === d.name)).toHaveLength(1);
    expect(g.state.flags.entered).toBe(true);
    expect(g.d.quests.find((q) => q.id === "go")!.state).toBe("done");
    // Back and forth: no second banner.
    const start = g.area.anchors.start!;
    place(g, start.x, start.y);
    run(g, 2);
    place(g, d.center.x, d.center.y);
    expect(run(g, 2).filter((e) => e.t === "banner")).toHaveLength(0);
  });

  it("a district is cleared when every enemy the world placed in it is defeated", () => {
    const spec = openSpec("open_sundered_vale", true);
    const g = openGame(spec, { camps: 3 });
    const a = g.area;
    const target = a.open!.districts.find((d) => a.spawns.some((sp) => sp.kind === "enemy" && districtAt(a, sp.x, sp.y) === d.regionId))!;
    spec.quests.push(quest({ id: "clear", title: "Clear", stages: [{ text: "Clear it", objective: { type: "clear", ref: target.regionId } }] }));
    g.inject({ quests: { clear: 0 } });
    place(g, target.center.x, target.center.y);
    run(g, 2);
    expect(g.d.quests.find((q) => q.id === "clear")!.state).toBe("active");
    const mem = memory(g, a.id);
    for (const sp of a.spawns) if (sp.kind === "enemy" && districtAt(a, sp.x, sp.y) === target.regionId) mem.gone.push(sp.uid);
    run(g, 2);
    expect(g.d.quests.find((q) => q.id === "clear")!.state).toBe("done");
  });
});

describe("map", () => {
  it("explores chunks around the player and discovers points of interest once", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const o = g.area.open!;
    const cols = Math.ceil(g.area.w / o.chunk);
    const here = Math.floor(g.player.y / o.chunk) * cols + Math.floor(g.player.x / o.chunk);
    run(g, OPEN.streamEvery + 1);
    expect(isExplored(g, here)).toBe(true);
    expect(isExplored(g, cols * cols - 1)).toBe(false);
    const far = o.pois.find((p) => Math.hypot(p.x - g.player.x, p.y - g.player.y) > 60)!;
    place(g, far.x + 2, far.y);
    const ev = run(g, OPEN.streamEvery + 1);
    expect(ev.filter((e) => e.t === "discover" && e.poi === far.id)).toHaveLength(1);
    expect(g.state.open!.markers.some((m) => m.id === `poi:${far.id}`)).toBe(true);
    expect(run(g, OPEN.streamEvery * 2).filter((e) => e.t === "discover" && e.poi === far.id)).toHaveLength(0);
    // The explored bitset round trips through base64.
    const bits = decodeBits(g.state.open!.explored, Math.ceil((cols * cols) / 8));
    expect(encodeBits(bits)).toBe(g.state.open!.explored);
  });

  it("a tower reveals the map around it; map full and the explore injection reveal everything", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const o = g.area.open!;
    const tower = o.pois.find((p) => p.kind === "tower")!;
    const cols = Math.ceil(g.area.w / o.chunk);
    place(g, tower.x, tower.y);
    run(g, OPEN.streamEvery + 1);
    const count = () => [...Array(cols * cols).keys()].filter((i) => isExplored(g, i)).length;
    const n = count();
    expect(n).toBeGreaterThan(9);
    const h = openGame(openSpec("open_saltmarrow", true, (s) => (s.open!.map = "full")));
    expect([...Array(cols * cols).keys()].every((i) => isExplored(h, i))).toBe(true);
    g.inject({ explore: true });
    expect(count()).toBe(cols * cols);
    expect(core(g).found.length).toBe(o.pois.length);
  });

  it("markers: home always, the active target pinned, the waypoint, and mark / unmark", () => {
    const spec = openSpec("open_saltmarrow", true, (s) => {
      s.rules = [
        rule({ id: "m", on: "game_start", ref: "", n: 0, if: [], do: [{ do: "mark", ref: "", n: 0, at: "pier_four", text: "The drop" }], once: true }),
        rule({ id: "u", on: "flag_set", ref: "done", n: 0, if: [], do: [{ do: "unmark", ref: "", n: 0, at: "pier_four", text: "" }], once: true }),
      ];
    });
    const g = openGame(spec);
    const m = () => g.state.open!.markers;
    expect(m().some((x) => x.icon === "home")).toBe(true);
    expect(m().find((x) => x.id === "mark:pier_four")?.label).toBe("The drop");
    g.step(input({ ui: { type: "waypoint", x: 100, y: 120 } }));
    expect(g.state.open!.waypoint).toEqual({ x: 100, y: 120 });
    expect(m().find((x) => x.id === "waypoint")?.pin).toBe(true);
    g.step(input({ ui: { type: "waypoint", x: 0, y: 0, clear: true } }));
    expect(g.state.open!.waypoint).toBeNull();
    g.inject({ flags: { done: true } });
    expect(m().some((x) => x.id === "mark:pier_four")).toBe(false);
  });
});

describe("menus", () => {
  it("a menu freezes the world until it closes", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    run(g, 10);
    const t = g.d.playTime;
    const h = core(g).hour;
    g.step(input({ ui: { type: "menu", menu: "map" } }));
    expect(g.state.mode).toBe("menu");
    expect(g.state.open!.menu).toBe("map");
    run(g, 120, { moveX: 1 });
    expect(g.d.playTime).toBe(t);
    expect(core(g).hour).toBe(h);
    g.step(input({ ui: { type: "close" } }));
    expect(g.state.mode).toBe("playing");
    expect(g.state.open!.menu).toBeNull();
  });
});

describe("interiors", () => {
  it("time keeps running inside, the interior keeps its lighting, and the world streams back on return", () => {
    const g = openGame(openSpec("open_saltmarrow", true));
    const o = g.area.open!;
    const poi = o.pois.find((p) => p.interior)!;
    g.inject({ hour: 22 });
    run(g, OPEN.streamEvery + 1);
    expect(g.state.lighting).toBe("night");
    const outside = new Set(g.state.entities.filter((e) => e.uid).map((e) => e.uid));
    g.inject({ area: poi.interior!, anchor: "from:open" });
    expect(g.area.id).toBe(poi.interior);
    expect(g.state.open!.region).toBe(g.area.regionId);
    const h = core(g).hour;
    run(g, 120);
    expect(core(g).hour).toBeGreaterThan(h);
    expect(g.state.lighting).toBe(g.area.lighting);
    expect(g.state.open!.markers.some((m) => m.area === "open")).toBe(true);
    g.inject({ area: "open", anchor: `door:${poi.id}` });
    run(g, 2);
    expect(g.area.id).toBe("open");
    expect(g.state.lighting).toBe("night");
    const uids = g.state.entities.filter((e) => e.uid).map((e) => e.uid);
    expect(new Set(uids).size).toBe(uids.length);
    expect(uids.some((u) => outside.has(u))).toBe(true);
  });
});
