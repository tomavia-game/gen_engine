import { caseOf, clockOf, heistOf, holdOf, type Action, type GameSpec } from "@gen/spec";
import type { SiteKit } from "../open/refs";
import type { RefKind } from "../refs";

type Holder = Record<string, unknown>;

export function shapeSites(spec: GameSpec, kit: Omit<SiteKit, "gate">): void {
  const { site, clearDrop, removeDrop } = kit;
  const actions = (list: readonly unknown[], path: string) => kit.actions(list as Action[], path);
  const need = (o: object, key: string, path: string, kind: RefKind) => site(o as Holder, key, `${path}.${key}`, kind, false);
  const may = (o: object, key: string, path: string, kind: RefKind, what: string, region?: string) =>
    site(o as Holder, key, `${path}.${key}`, kind, true, { drop: clearDrop(o as Holder, key, what), region });

  const heist = heistOf(spec);
  if (heist) {
    need(heist, "target", "shape", "item");
    need(heist, "place", "shape", "region");
    need(heist, "out", "shape", spec.open ? "region_or_landmark" : "region");
    heist.approaches.forEach((a, i) => {
      may(a, "item", `shape.approaches[${i}]`, "item", "the item this way in needs");
      actions(a.do, `shape.approaches[${i}].do`);
    });
    heist.intel.forEach((x, i) => {
      need(x, "region", `shape.intel[${i}]`, "region");
      may(x, "from", `shape.intel[${i}]`, "npc_or_object", "who or what tells it");
      may(x, "at", `shape.intel[${i}]`, "landmark", "the landmark it lies at", x.region);
      actions(x.do, `shape.intel[${i}].do`);
    });
    actions(heist.trouble.do, "shape.trouble.do");
  }

  clockOf(spec)?.moments.forEach((m, i) => actions(m.do, `shape.moments[${i}].do`));

  const mystery = caseOf(spec);
  if (mystery) {
    need(mystery, "hearer", "shape", "npc");
    need(mystery, "culprit", "shape", "npc");
    mystery.suspects.forEach((id, i) => kit.push({
      path: `shape.suspects[${i}]`, kind: "npc", value: id, optional: false,
      set: (v) => { mystery.suspects[i] = v; }, ...(mystery.suspects.length > 3 ? { drop: removeDrop(mystery.suspects, i, "the suspect") } : {}),
    }));
    mystery.clues.forEach((c, i) => {
      const path = `shape.clues[${i}]`;
      need(c, "region", path, "region");
      need(c, "ref", path, c.from === "person" ? "npc" : c.from === "thing" ? "object" : "landmark");
      may(c, "points", path, "npc", "who the clue points at");
      c.clears.forEach((id, k) => kit.push({ path: `${path}.clears[${k}]`, kind: "npc", value: id, optional: false, set: (v) => { c.clears[k] = v; }, drop: removeDrop(c.clears, k, "who the clue clears") }));
    });
  }

  const hold = holdOf(spec);
  if (hold) {
    need(hold, "heart", "shape", "object");
    need(hold, "region", "shape", "region");
    need(hold, "material", "shape", "item");
  }
}
