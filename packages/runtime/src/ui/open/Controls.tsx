/**
 * The controls list of an open world for "What now?" and the pause menu: the input
 * layer's `openControlGroups` (on foot, driving, building, menus; what the player is
 * doing now first), drawn like the classic list.
 */
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { ACTION_ICON, type GlyphAction } from "../Glyph";
import { openControlGroups } from "../../input/reference";

const FACE = new Set(["A", "B", "X", "Y"]);

export function OpenControls(): ReactElement {
  const { kind, view, relevant, spec, state, game, camera } = useHud();
  const twin = !!game?.twinStick || (view === "top" && spec.player.aim === "twin_stick");
  const groups = openControlGroups(spec, state, kind, view, relevant, twin, camera?.().mode);
  const device = kind === "gamepad" ? "Controller" : kind === "touch" ? "Touch" : "Keyboard and mouse";
  return (
    <div className="gx-controls gx-ow-controls" aria-label="Controls">
      <div className="gx-controls-head"><Icon name={kind === "touch" ? "hand" : kind === "gamepad" ? "crit" : "sparkle"} />{device}</div>
      {groups.map((g) => (
        <section key={g.title} className={`gx-ow-cgroup${g.current ? " is-now" : ""}`}>
          <div className="gx-ow-ctitle">{g.title}{g.current ? <small>now</small> : null}</div>
          {g.rows.map((r) => (
            <div key={`${g.title}:${r.action}`} className="gx-ctrl-row">
              <span>{r.name}</span>
              <span className="gx-ctrl-keys">
                {kind === "touch" ? (
                  r.action === "move" || r.action === "steer" ? <em>left side, drag</em>
                    : <span className="gx-tokchip gx-ow-tchip"><span className="gx-tapicon"><Icon name={ACTION_ICON[r.action as GlyphAction] ?? "hand"} /></span>{r.labels[0]}</span>
                ) : (
                  r.labels.map((l, i) => (
                    <span key={i} className="gx-glyph">
                      {i > 0 ? <em>or</em> : null}
                      {kind === "gamepad"
                        ? FACE.has(l) ? <span className="gx-padb" data-b={l}>{l}</span> : <span className="gx-padpill">{l}</span>
                        : <span className="gx-key">{l}</span>}
                    </span>
                  ))
                )}
              </span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
