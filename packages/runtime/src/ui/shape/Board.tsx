import { useRef, useState, type ReactElement } from "react";
import type { SimState } from "@gen/spec";
import { useHud } from "../context";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { NAV_ATTR, useMenu } from "../nav";
import { Dress } from "../kits/made/Dress";
import { CaseBoard, ClockBoard, HeistBoard, HoldBoard, PeopleBoard } from "./boards";
import { BOARD_NAME, peopleShown } from "./words";

const navAttr = { [NAV_ATTR]: "" };

export function hasBoard(state: Pick<SimState, "shape" | "regard">): boolean {
  return !!state.shape || peopleShown(state.regard).length > 0;
}

export function boardName(state: Pick<SimState, "shape">): string {
  return state.shape ? BOARD_NAME[state.shape.kind] : "People";
}

export function BoardPanel({ onClose }: { onClose(): void }): ReactElement | null {
  const { state, sound, kind } = useHud();
  const v = state.shape;
  const people = peopleShown(state.regard).length > 0;
  const [tab, setTab] = useState<"shape" | "people">(v ? "shape" : "people");
  const ref = useRef<HTMLDivElement>(null);
  const close = () => {
    sound("ui_back");
    onClose();
  };
  useMenu(ref, { onBack: close, onPause: close, horizontal: true, onMove: () => sound("ui_move") });
  if (!v && !people) return null;
  const page = v && tab === "shape" ? v : null;
  return (
    <div className="gx-screen gx-scrim sb-wrap" style={{ zIndex: 3 }}>
      <div className="gx-panel gx-modal sb-board" data-board={page?.kind ?? "people"} ref={ref} role="dialog" aria-label={page ? BOARD_NAME[page.kind] : "People"}>
        <Dress at="board" />
        <div className="gx-modal-head">
          <h2 className="gx-modal-title gx-display">{page ? BOARD_NAME[page.kind] : "People"}</h2>
          <div className="sb-tabs">
            {v && people ? (
              <>
                <button type="button" className={`sb-tab${tab === "shape" ? " is-on" : ""}`} {...navAttr} onClick={() => setTab("shape")}>{BOARD_NAME[v.kind]}</button>
                <button type="button" className={`sb-tab${tab === "people" ? " is-on" : ""}`} {...navAttr} onClick={() => setTab("people")}>People</button>
              </>
            ) : null}
            <button type="button" className="sb-tab sb-close" {...navAttr} onClick={close}><Icon name="close" />Close{kind === "touch" ? null : <Glyph action="back" />}</button>
          </div>
        </div>
        <div className="sb-page" data-gx-scroll="">
          {!page ? <PeopleBoard />
            : page.kind === "heist" ? <HeistBoard v={page} onDone={onClose} />
            : page.kind === "clock" ? <ClockBoard v={page} onDone={onClose} />
            : page.kind === "case" ? <CaseBoard v={page} onDone={onClose} />
            : <HoldBoard v={page} onDone={onClose} />}
        </div>
      </div>
    </div>
  );
}
