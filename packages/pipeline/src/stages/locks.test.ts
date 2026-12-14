/**
 * Locks on the regional ladder (#67): the narrow open leaves other regions' locks alone, and no
 * rung that opens locks leaves a key to nothing or a line promising one.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { goneNames, staleNameIssues, staticCheck } from "@gen/verify";
import { openFix, spineFix } from "./fixes";
import { deadLocks, openRegionsFix } from "./locks";
import { tidyAfterCut } from "./tidy";
import { refreshText } from "../text/stale";
import { creatorChanges } from "./changes";
import { coreLost, coreOf } from "./core";

const clone = (s: GameSpec): GameSpec => JSON.parse(JSON.stringify(s));
const errors = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail");
const gates = (s: GameSpec) => [...s.regions.flatMap((r) => r.connections.filter((c) => c.gate && c.gate.kind !== "boss").map((c) => `${r.id}->${c.to}`)), ...s.objects.filter((o) => o.gate && o.gate.kind !== "boss").map((o) => o.id)];
const keyIds = (s: GameSpec) => s.items.filter((i) => i.kind === "key").map((i) => i.id);
/** What may still ask for a key: a gate, or a quest step that collects or delivers it. */
const keyUses = (s: GameSpec) => new Set([...s.regions.flatMap((r) => r.connections.map((c) => c.gate?.ref)), ...s.objects.map((o) => o.gate?.ref), ...s.quests.flatMap((q) => q.stages.map((st) => st.objective.ref))].filter(Boolean));

describe("the narrow open (#67)", () => {
  it("opens only the locks of the region the failure names; the key doors elsewhere stay", () => {
    const s = clone(FIXTURES.side_emberwake!);
    expect(gates(s)).toEqual(["pinewood->frozen_stair", "frozen_stair->summit", "summit_gate"]);
    const out = openRegionsFix(["pinewood"]).apply(s);
    expect(gates(out.spec)).toEqual(["frozen_stair->summit", "summit_gate"]);
    expect(out.spec.regions.find((r) => r.id === "frozen_stair")!.beats.some((b) => b.beat === "key_door")).toBe(true);
    expect(keyIds(out.spec)).toContain("beacon_key");
    expect(errors(out.spec)).toEqual([]);
  });

  it("does nothing when no region is named", () => {
    const s = FIXTURES.side_emberwake!;
    expect(openRegionsFix([]).apply(s).changes).toEqual([]);
  });
});

describe("no key to nothing after a rung that opens locks (#67)", () => {
  for (const [name, rung] of [["open", (s: GameSpec) => openFix.apply(s).spec], ["spine", (s: GameSpec) => tidyAfterCut(s, spineFix(false).apply(s).spec).spec]] as const) {
    for (const fx of ["side_emberwake", "top_lanternfox"] as const) {
      it(`${name} on ${fx}: every key left opens a lock, and no line names a removed key`, () => {
        const authored = clone(FIXTURES[fx]!);
        expect(keyIds(authored).length).toBeGreaterThan(0);
        const out = rung(clone(authored));
        const uses = keyUses(out);
        for (const k of keyIds(out)) expect(uses.has(k), k).toBe(true);
        const goneKeys = authored.items.filter((i) => i.kind === "key" && !out.items.some((x) => x.id === i.id)).map((i) => i.name);
        // Lanternfox's keys open only doors; Emberwake's is also a step of the main quest, so it stays.
        if (fx === "top_lanternfox") expect(goneKeys.length).toBeGreaterThan(0);
        refreshText(out, authored);
        const stale = staleNameIssues(out, goneNames(authored, out));
        expect(stale.filter((i) => goneKeys.some((n) => i.message.includes(n)))).toEqual([]);
        expect(errors(out)).toEqual([]);
      });
    }
  }

  it("a plate whose door opens by hand goes with its rule and its push block", () => {
    const s = clone(FIXTURES.side_emberwake!);
    const region = s.regions[0]!.id;
    s.objects.push(
      { ...s.objects.find((o) => o.type === "door")!, id: "sluice_door", region, gate: undefined } as GameSpec["objects"][number],
      { ...s.objects.find((o) => o.type === "door")!, id: "sluice_plate", type: "pressure_plate", region, flag: "sluice_drained", gate: undefined } as GameSpec["objects"][number],
      { ...s.objects.find((o) => o.type === "door")!, id: "bookcase", type: "push_block", region, gate: undefined } as GameSpec["objects"][number],
    );
    for (const o of s.objects.slice(-3)) delete (o as { gate?: unknown }).gate;
    s.rules.push({ id: "sluice_opens", on: "flag_set", ref: "sluice_drained", n: 0, if: [], do: [{ do: "open", ref: "sluice_door", n: 0, at: "", text: "" }, { do: "toast", ref: "", n: 0, at: "", text: "The sluice is open." }], once: true } as GameSpec["rules"][number]);
    const out = deadLocks(s).spec;
    expect(out.objects.some((o) => o.id === "sluice_plate" || o.id === "bookcase")).toBe(false);
    expect(out.rules.some((r) => r.id === "sluice_opens")).toBe(false);
    expect(out.objects.some((o) => o.id === "sluice_door")).toBe(true);
  });

  it("the creator reads which locks opened and which keys went", () => {
    const authored = clone(FIXTURES.top_lanternfox!);
    const out = openFix.apply(clone(authored)).spec;
    const changes = creatorChanges(authored, out);
    // The opened lock is said once, by lockLines (#48); the key that went with it has its own line (#67).
    expect(changes).toContainEqual('The way to "The Mill Cellars" no longer needs the Cellar Key: it was opened to make the game playable.');
    expect(changes.filter((l) => /Mill Cellars/.test(l) && /no longer needs/.test(l))).toHaveLength(1);
    expect(changes).toContainEqual(expect.stringMatching(/^Keys? (was|were) cut because no lock needs (it|them) any more: .+\.$/));
  });

  it("locks are core when the request names keys: the full open loses the core, the narrow one does not", () => {
    const s = clone(FIXTURES.side_emberwake!);
    s.brief.checklist.push({ id: "c_keys", text: "A Beacon Key opens the locked Summit Gate.", check: "has_item_kind", ref: "key", n: 0 } as GameSpec["brief"]["checklist"][number]);
    const core = coreOf(s, { genre: "action_platformer" });
    expect(core.locks).toBe(true);
    expect(coreLost(core, openFix.apply(s).spec)).toContain("no locked door is left for its keys");
    expect(coreLost(core, openRegionsFix(["pinewood"]).apply(s).spec)).toEqual([]);
    expect(coreOf(FIXTURES.side_emberwake!, { genre: "action_platformer" }).locks).toBeUndefined();
  });
});

describe("one sentence per lost key promise (#67 with stages/promises.ts)", () => {
  it("a key line of the request that goes unmet is said once, by the promise note", () => {
    const authored = clone(FIXTURES.top_lanternfox!);
    authored.brief.checklist.push({ id: "c_keys", text: "Keys open the mill's locked doors.", check: "has_item_kind", ref: "key", n: 0 } as GameSpec["brief"]["checklist"][number]);
    const out = openFix.apply(clone(authored)).spec;
    const changes = creatorChanges(authored, out);
    expect(changes.filter((c) => c.startsWith("You asked for")).length).toBe(1);
    expect(changes.filter((c) => c.includes("Cellar Key")).length).toBe(1);
    expect(new Set(changes).size).toBe(changes.length);
  });
});
