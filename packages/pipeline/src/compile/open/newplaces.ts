import { newPlacesAt, PlaceReach } from "@gen/verify";
import type { GameSpec } from "@gen/spec";
import { stepPhrase } from "../../text/templates";
import { clip } from "../../util/text";
import { dropStage } from "./stagedrop";

type Fix = (m: string) => void;

export function settleNewPlaces(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const reach = new PlaceReach(spec);
  spec.quests.forEach((q, qi) => {
    for (let si = 0; si < q.stages.length; si++) {
      const at = newPlacesAt(spec, qi, si, reach);
      if (!at || at.asked <= at.sure) continue;
      const st = q.stages[si]!;
      reach.changed();
      const line = () => (st.text = clip(stepPhrase(spec, st.objective), 80));
      const why = `the rest are in ${at.shut.join(", ")}, still shut when it begins`;
      if (at.sure > 0) {
        st.objective.n = at.sure;
        line();
        fix(`mission ${q.id} stage ${si + 1}: discover asked for ${at.asked} new places and ${at.sure} can be new there (${why}); ${at.sure} now`);
      } else if (q.stages.length > 1) {
        dropStage(q, si, { rules: spec.rules, fix });
        fix(`mission ${q.id} stage ${si + 1}: discover asked for ${at.asked} new places and none is sure to be left (${why}); dropped`);
        si--;
      } else {
        const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
        const to = giver ? "" : q.mission?.at || spec.open?.home || "";
        if (!giver && !to) continue;
        st.objective = giver ? { type: "talk", ref: giver.id, to: "", n: 1 } : { type: "reach", ref: to, to: "", n: 1 };
        delete st.timer;
        delete st.fail;
        line();
        fix(`mission ${q.id}: its only stage asked for ${at.asked} new places and none is sure to be left (${why}); it is a ${st.objective.type} ${st.objective.ref}`);
      }
    }
  });
}
