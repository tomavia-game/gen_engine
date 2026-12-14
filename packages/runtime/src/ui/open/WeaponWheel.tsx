/**
 * The weapon wheel (menu "weapons"): the arsenal around a circle, the focused one
 * named in the middle with its ammo. Arrows or the stick move round the wheel, the
 * mouse hovers, a tap picks; choosing sends `select_weapon` and closes the wheel.
 */
import { useRef, useState, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { UI_ATTR } from "../../input/dom";
import { WeaponIcon } from "./common";
import { ammoLine, ammoWords } from "./ammo";

const navAttr = { [NAV_ATTR]: "" };

export function WeaponWheel({ active }: { active: boolean }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const a = state.open?.arsenal;
  const [focus, setFocus] = useState<number>(a?.current ?? 0);
  const close = () => {
    sound("ui_back");
    send({ type: "menu", menu: "" });
  };
  useMenu(ref, { active, onBack: close, horizontal: true, onMove: () => sound("ui_move") });
  if (!a) return null;
  const n = a.weapons.length;
  const fid = a.weapons[focus] ?? a.weapons[a.current] ?? "";
  const fw = spec.weapons.find((w) => w.id === fid);
  // #157: rounds for a gun, how many are left for a counted throwable, nothing for the rest.
  const line = ammoLine(spec, a, state.player.inventory, fid);
  const pick = (id: string) => {
    sound("ui_select");
    send({ type: "select_weapon", weapon: id });
    send({ type: "menu", menu: "" });
  };
  return (
    <div className="gx-screen gx-ow-wheelwrap" {...{ [UI_ATTR]: "" }} onClick={close}>
      <div className="gx-ow-wheel" ref={ref} role="dialog" aria-label="Weapon wheel" onClick={(e) => e.stopPropagation()}>
        <div className="gx-ow-wheel-ring" />
        {a.weapons.map((id, i) => {
          const ang = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
          const w = spec.weapons.find((x) => x.id === id);
          return (
            <button key={id} type="button" className={`gx-btn gx-ow-wslot${i === a.current ? " is-cur" : ""}`} {...navAttr}
              {...(i === a.current ? { "data-gx-autofocus": "" } : {})}
              style={{ left: `${50 + Math.cos(ang) * 38}%`, top: `${50 + Math.sin(ang) * 38}%` }}
              aria-label={[w?.name ?? id, ammoWords(ammoLine(spec, a, state.player.inventory, id))].filter(Boolean).join(", ")}
              onFocus={() => setFocus(i)} onClick={() => pick(id)}>
              <WeaponIcon id={id} />
              <span className="gx-ow-wname">{w?.name ?? id}</span>
            </button>
          );
        })}
        <div className="gx-ow-wheel-mid">
          <b className="gx-display">{fw?.name ?? fid}</b>
          {line?.kind === "rounds" && line.mag >= 0 ? <span>{line.mag} loaded · {line.reserve} spare</span>
            : line ? <span>{ammoWords(line)}</span> : null}
          <small><Glyph action="confirm" /> choose · <Glyph action="back" /> close</small>
        </div>
      </div>
    </div>
  );
}
