import { useEffect, useRef, useState, type ReactElement } from "react";
import { useHud } from "../../context";
import { useMenu, useNavHandler } from "../../nav";
import { SCROLL_ATTR } from "../../../input/dom";
import { formatDistance } from "../../waypoint";
import type { Pt } from "../geo";
import { MarkerBadge } from "../icons";
import { TodoList } from "../flesh/ClarityHud";
import { MenuTabs } from "../Tabs";
import { useMapModel, type MapViewProps, type MapItem } from "./model";
import { CloseButton, LegendRows, MapCanvas, distanceOf, navAttr, uiAttr } from "./parts";
import { stepOf } from "./spatial";

export type Pane = "" | "menu" | "places" | "key";

export function GridMap({ active, ink, start = "" }: MapViewProps & { start?: Pane }): ReactElement {
  const { spec, send } = useHud();
  const [cur, setCur] = useState<Pt | null>(null);
  const [pane, setPane] = useState<Pane>(start);
  const win = useRef<HTMLDivElement>(null);
  const CELL = ink.grid ?? 16;
  const m = useMapModel({
    active, ink,
    tap: (world) => {
      setCur(near(world, CELL)?.at ?? world);
      setPane("menu");
    },
  });
  const me = m.mv?.player ?? null;
  const at = cur ?? me;

  function near(p: Pt, px: number, ahead?: readonly [number, number]): MapItem | null {
    const s = m.project(p);
    if (!s) return null;
    let best: MapItem | null = null;
    let d = px;
    for (const it of m.items) {
      const q = m.project(it.at);
      if (!q) continue;
      if (ahead && at && (it.at.x - at.x) * ahead[0] + (it.at.y - at.y) * ahead[1] <= 0) continue;
      const k = Math.hypot(q.x - s.x, q.y - s.y);
      if (k <= d) {
        d = k;
        best = it;
      }
    }
    return best;
  }

  const move = (dir: readonly [number, number]) => {
    const c = m.canvasRef.current, scale = m.scale();
    const s = at ? m.project(at) : null;
    if (!c || !at || !s || !m.area || scale <= 0) return;
    const raw = { x: Math.max(0, Math.min(m.area.w, at.x + (dir[0] * CELL) / scale)), y: Math.max(0, Math.min(m.area.h, at.y + (dir[1] * CELL) / scale)) };
    const next = near(raw, CELL * 0.75, dir)?.at ?? raw;
    const nx = s.x + dir[0] * CELL, ny = s.y + dir[1] * CELL, edge = CELL * 1.5;
    if (nx < edge || ny < edge || nx > c.clientWidth - edge || ny > c.clientHeight - edge) m.pan((dir[0] * CELL) / c.clientWidth, (dir[1] * CELL) / c.clientHeight);
    m.sound("ui_move");
    setCur(next);
  };

  useNavHandler((n) => {
    const dir = stepOf(n);
    if (dir) move(dir);
    else if (n === "confirm") {
      m.sound("ui_select");
      setPane("menu");
    } else m.close();
    return true;
  }, active && pane === "");
  useMenu(win, { active: active && pane !== "", onBack: () => setPane(pane === "menu" ? "" : "menu"), onMove: () => m.sound("ui_move") });
  useEffect(() => {
    if (!pane) return;
    const root = win.current;
    (root?.querySelector<HTMLElement>("[data-gx-autofocus]") ?? root?.querySelector<HTMLElement>("[data-gx-nav]"))?.focus({ preventScroll: true });
  }, [pane]);

  const goal = m.items[0]?.follow ? m.items[0] : null;
  const under = at ? near(at, CELL * 0.6) : null;
  const onMe = !!at && !!me && Math.hypot(at.x - me.x, at.y - me.y) * m.scale() < CELL * 0.6;
  const away = at && me ? formatDistance(Math.hypot(at.x - me.x, at.y - me.y)) : "";
  const reading = under
    ? [under.title, under.sub, distanceOf(under)].filter(Boolean).join(" · ")
    : onMe
      ? ["You are here", m.district].filter(Boolean).join(" · ")
      : at ? [m.placeAt(at) || "Open ground", away].filter(Boolean).join(" · ") : "";
  const spot = at ? m.project(at) : null;
  const canvas = m.canvasRef.current;
  const shown = !!spot && !!canvas && spot.x >= 0 && spot.y >= 0 && spot.x <= canvas.clientWidth && spot.y <= canvas.clientHeight;
  const go = (it: MapItem) => {
    setCur(it.at);
    m.centre(it.at);
    setPane("");
  };
  const open = (menu: "inventory" | "craft") => {
    m.sound("ui_move");
    send({ type: "menu", menu });
  };
  const row = (label: string, act: () => void, first = false) => (
    <button type="button" className="gx-btn gm-row" {...navAttr} {...(first ? { "data-gx-autofocus": "" } : {})} onClick={act}>{label}</button>
  );
  const how = m.kind === "touch"
    ? "Tap the map to move the cursor."
    : m.kind === "gamepad"
      ? "Press A to open the menu."
      : "The arrow keys move the cursor and Enter opens the menu.";

  return (
    <div className="gx-screen gx-ow-mapwrap" {...uiAttr}>
      <div className="gx-ow-map gm-grid" role="dialog" aria-label="Map">
        <header className="gm-titlebar">
          <b className="gx-display">Map</b>
          <MenuTabs current="map" />
          <CloseButton m={m} bare />
        </header>
        <div className="gm-field">
          <MapCanvas m={m} />
          {shown ? <i className="gm-cursor" aria-hidden style={{ left: `${Math.round(spot!.x)}px`, top: `${Math.round(spot!.y)}px` }} /> : null}
          {pane ? (
            <div className="gm-cmd" ref={win} role="menu" {...{ [SCROLL_ATTR]: "" }}>
              {pane === "menu" ? (
                <>
                  {under?.follow ? null : row("Set waypoint", () => { if (at) m.setWaypoint(under?.at ?? at); setPane(""); }, true)}
                  {m.open.waypoint ? row("Clear waypoint", () => { m.clearWaypoint(); setPane(""); }, !!under?.follow) : null}
                  {row("Places", () => setPane("places"), !!under?.follow && !m.open.waypoint)}
                  {row("Zoom in", () => m.zoom(1.35))}
                  {row("Zoom out", () => m.zoom(1 / 1.35))}
                  {me ? row("Find me", () => { setCur(me); m.centre(me); setPane(""); }) : null}
                  {row("Key", () => setPane("key"))}
                  {row("Bag", () => open("inventory"))}
                  {spec.recipes?.length ? row("Crafting", () => open("craft")) : null}
                  {row("Close map", m.close)}
                </>
              ) : null}
              {pane === "places" ? (
                <div className="gx-ow-list">
                  {m.items.map((e, i) => (
                    <button key={e.key} type="button" className={`gx-btn gm-row gx-ow-entry${e.follow ? " is-goal" : ""}`} {...navAttr} {...(i === 0 ? { "data-gx-autofocus": "" } : {})} onClick={() => go(e)}>
                      <MarkerBadge icon={e.icon} /><span>{e.title}</span><i className="gk-num">{distanceOf(e)}</i>
                    </button>
                  ))}
                  {!m.items.length ? <p className="gx-ow-empty">Nothing is marked yet. Explore to find places and people with jobs.</p> : null}
                  <TodoList max={4} />
                  {row("Back", () => setPane("menu"))}
                </div>
              ) : null}
              {pane === "key" ? <><LegendRows m={m} className="gm-key" />{row("Back", () => setPane("menu"), true)}</> : null}
            </div>
          ) : null}
        </div>
        <footer className="gm-statusline">
          <span className="gm-st-cur" role="status">{reading}</span>
          {goal ? <span className="gm-st-goal">Next step: {[goal.title, distanceOf(goal)].filter(Boolean).join(", ")}</span> : null}
          <span className="gm-st-how">{how}</span>
        </footer>
      </div>
    </div>
  );
}
