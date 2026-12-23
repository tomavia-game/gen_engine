import type { GameSpec } from "@gen/spec";
import { useHud } from "./context";
import { Director, type ScreenText } from "./director";
import type { Notices } from "./notices";

const adopted = new WeakMap<Notices, Director>();

export function directorFor(notices: Notices, spec: GameSpec, given?: Director): Director {
  if (given) return given;
  let d = adopted.get(notices);
  if (!d) adopted.set(notices, (d = new Director({ spec, now: () => 0, density: "full", notices })));
  return d;
}

export function useDirector(): Director {
  const { director, notices, spec } = useHud();
  return directorFor(notices, spec, director);
}

export function useScreen(): ScreenText {
  const { state } = useHud();
  return useDirector().screen(state);
}
