/**
 * G2 HUD completeness: map markers for doors, found secrets, companions and owned places;
 * the busted banner and the street event result; the ending's title; the 2D fallback's
 * marks for doors, secrets and job places.
 */
import { describe, expect, it } from "vitest";
import { Container } from "pixi.js";
import type { EntityView, GameSpec, MapMarker, SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { fleshMarkers, restyleMarkers } from "../fleshMarkers";
import { markerStyle } from "../markers";
import { handleOpenEvents } from "../status";
import { Notices } from "../../notices";
import { MarkLayer } from "../../../render2d/open/marks";

const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
spec.open!.explore = { interiors: 3, roofs: 3, secrets: 3, collectible: "", loot: [] };
const area = buildWorld(spec, 1).areas.open!;
const o = area.open!;

function state(open: Record<string, unknown>, entities: EntityView[] = []): SimState {
  return { mode: "playing", areaId: "open", entities, player: { inventory: {} }, open: { markers: [], ...open } } as unknown as SimState;
}

describe("map markers of the new systems", () => {
  it("marks each enterable door, each found secret and each companion, with a legend name", () => {
    const secret = (o.secrets ?? []).find((s) => s.area === area.id)!;
    expect(secret).toBeTruthy();
    const s = state(
      { explore: { foundIds: [secret.id] }, companions: [{ npc: "rook", name: "Rook", entity: 5, hp: 1, maxHp: 1, state: "follow" }] },
      [{ id: 5, kind: "npc", x: 3, y: 4 } as EntityView],
    );
    const ms = fleshMarkers(s, area);
    const doors = o.buildings.filter((b) => b.door && b.interior && !b.poi).length;
    expect(doors).toBeGreaterThan(0);
    expect(ms.filter((m) => m.icon === "door")).toHaveLength(doors);
    expect(ms.filter((m) => m.icon === "secret_found").map((m) => m.id)).toEqual([`secret:${secret.id}`]);
    expect(ms.find((m) => m.icon === "companion")).toMatchObject({ entity: 5, label: "Rook" });
    for (const icon of ["door", "secret_found", "companion", "owned", "property", "job"]) expect(markerStyle(icon)).not.toBe(markerStyle("custom"));
  });

  it("tells an owned place from one for sale", () => {
    const ms: MapMarker[] = [
      { id: "poi:a", icon: "property", area: "open", x: 1, y: 1, label: "Quay Loft", pin: false },
      { id: "poi:b", icon: "property", area: "open", x: 2, y: 2, label: "For sale: Mill Flat (500)", pin: false },
    ];
    const s = state({ properties: [{ id: "loft", name: "Quay Loft", owned: true, price: 900, income: 0, x: 1, y: 1 }] });
    expect(restyleMarkers(ms, s).map((m) => m.icon)).toEqual(["owned", "property"]);
  });
});

describe("notices", () => {
  it("shows a busted banner and the result of a street event", () => {
    const n = new Notices(() => 0);
    handleOpenEvents(n, [{ t: "busted", cost: 40 }, { t: "world_event", kind: "mugging", state: "done", text: "You stopped the thief.", x: 0, y: 0 }], spec, 0);
    // #134: the arrest card says what happened and what it cost.
    const card = n.visible("major").find((x) => x.key === "busted");
    expect(card?.title).toBe("You were arrested");
    expect(card?.body).toMatch(/^It cost you 40 \S+\./);
    const minor = n.visible("minor").find((x) => x.title === "You stopped the thief.");
    expect(minor?.sub).toBe("Street event done");
    handleOpenEvents(n, [{ t: "world_event", kind: "mugging", state: "start", text: "A thief.", x: 0, y: 0 }], spec, 0);
    expect(n.visible("minor").some((x) => x.title === "A thief.")).toBe(false);
  });

  it("keeps the ending's title from the end event", () => {
    const n = new Notices(() => 0);
    n.handle([{ t: "end", result: "won", text: "The Gulls run the harbor with you.", title: "Queen of the Docks" }], spec);
    expect(n.endTitle).toBe("Queen of the Docks");
    expect(n.endText).toBe("The Gulls run the harbor with you.");
  });
});

describe("2D fallback marks", () => {
  it("draws door mats and secret glints, hides found secrets and follows job markers", () => {
    const layer = new Container();
    const marks = new MarkLayer(area, layer);
    const secrets = (o.secrets ?? []).filter((s) => s.area === area.id);
    expect(marks.count).toBe(secrets.length);
    const found = secrets[0]!.id;
    const job: MapMarker = { id: "poi:j", icon: "job", area: "open", x: 4, y: 4, label: "Cab Shift", pin: false };
    expect(() => marks.sync(state({ explore: { foundIds: [found] }, markers: [job] }), 1.5)).not.toThrow();
    const hidden = layer.children.filter((c) => !c.visible);
    expect(hidden).toHaveLength(1);
    marks.destroy();
  });
});
