import "./all";
import { registerMechanic } from "../systems";
import { powerAfterPlayer, powerBeforePlayer, powerEvent, powerFrozen, powerLoad, powerUses, powerView } from "./core";
import { powerImpl } from "./registry";

registerMechanic({
  id: "power",
  order: 10,
  on: (spec) => !!spec.signature && !!powerImpl(spec.signature.power) && (!spec.open || spec.signature.power === "pour"),
  load: powerLoad,
  prePlayer: powerBeforePlayer,
  postPlayer: powerAfterPlayer,
  frozen: powerFrozen,
  event: powerEvent,
  sync(g) {
    g.d.state.power = powerView(g);
    (g.d.state.tally ??= {}).powers = powerUses(g);
  },
});
