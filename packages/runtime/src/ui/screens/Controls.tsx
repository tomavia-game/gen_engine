/**
 * Pause, Controls: any player rebinds the actions of this game for keyboard and mouse or a
 * controller, picks a preset, sets the touch layout, or goes back to the game's controls;
 * the game's creator can also save what is in force as the game's own controls
 * (docs/feedback/streams/d-controls.md). Reads and writes only through `useHud().controls`
 * (`ControlsChoice`); the editing itself is pure (`../controlsEdit.ts`).
 *
 * Hooks for headless checks: `data-gx-ctl` on the panel (its value is the tab; `data-gx-ctl-capture`
 * names the action while a press is awaited), `data-gx-ctl-tab`, `data-gx-ctl-row` (action id) with
 * `data-gx-ctl-change`, `data-gx-ctl-add`, `data-gx-ctl-remove` ("action:input"), `data-gx-ctl-status`,
 * `data-gx-ctl-preset`, `data-gx-ctl-reset`, `data-gx-ctl-stick`, `data-gx-ctl-size`, `data-gx-ctl-save`,
 * `data-gx-ctl-back`, `data-gx-ctl-undo` (in the status line after a rebind, a removed key or a preset).
 */
import { useEffect, useReducer, useRef, useState, type ReactElement } from "react";
import { CONTROL_PRESETS, matchingPreset, mergeControls, type ControlDevice, type ControlIssue } from "@gen/spec";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { UI_ATTR, SCROLL_ATTR } from "../../input/dom";
import {
  TAB_NAMES, canAdd, capturePrompt, controlRows, focusAfterEdit, rebind, setTouch, tabFor, unbindAll, presetEdit, undoEdit, undoFor, usedActions,
  type ControlRow, type ControlsEdit, type ControlsTab, type ControlsUndo,
} from "../controlsEdit";

const nav = { [NAV_ATTR]: "" };
const FACE = new Set(["A", "B", "X", "Y"]);

/** One key cap or pad button, in the HUD's glyph look. */
export function Cap({ device, label }: { device: ControlDevice; label: string }): ReactElement {
  if (device === "gamepad") return FACE.has(label) ? <span className="gx-padb" data-b={label}>{label}</span> : <span className="gx-padpill">{label}</span>;
  return <span className="gx-key">{label}</span>;
}

interface Status {
  text: string;
  bad?: boolean;
}

export interface ControlsScreenProps {
  onBack(): void;
  /** Start on this tab (default: the device in use). */
  tab?: ControlsTab;
  /** Tests and the dev page: open showing a capture or a status line. */
  initial?: { capture?: { action: string; slot: number }; status?: Status };
}

export function ControlsScreen({ onBack, tab: startTab, initial }: ControlsScreenProps): ReactElement | null {
  const { controls, kind, sound, spec, relevant } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<ControlsTab>(() => startTab ?? tabFor(kind));
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [capture, setCapture] = useState<{ action: string; slot: number } | null>(initial?.capture ?? null);
  const [status, setStatus] = useState<Status | null>(initial?.status ?? null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Status | null>(null);
  // Undo of the last change (a rebind, a removed key, a preset), until the next change.
  const [undo, setUndo] = useState<ControlsUndo | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);
  // The button that had the focus is gone after a capture (the row shows "Press a key" while
  // it waits) or after its key is removed: give the focus back to the row, or the next arrow
  // key would start again at the top of a long list.
  const [refocus, setRefocus] = useState<string[] | null>(null);
  useEffect(() => {
    if (!refocus) return;
    const el = refocus.map((sel) => ref.current?.querySelector<HTMLElement>(sel)).find((x) => !!x);
    el?.focus({ preventScroll: true });
    setRefocus(null);
  }, [refocus]);

  useEffect(() => controls?.subscribe(bump), [controls]);
  useEffect(() => () => cancelRef.current?.(), []);

  const stopCapture = (text = "Nothing changed.") => {
    cancelRef.current?.();
    cancelRef.current = null;
    if (capture) setRefocus(focusAfterEdit(capture.action, capture.slot));
    setCapture(null);
    setStatus({ text });
  };
  useMenu(ref, {
    onBack: () => {
      sound("ui_back");
      if (capture) stopCapture();
      else onBack();
    },
    onMove: () => sound("ui_move"),
  });
  if (!controls) return null;

  /** Apply an edit; `undoable` edits (a rebind, a removed key, a preset) offer Undo until the next change. */
  const apply = (e: ControlsEdit, undoable = false) => {
    const before = controls.player();
    const issues: ControlIssue[] = e.issues.length ? e.issues : controls.set(e.player);
    if (issues.length) {
      sound("ui_back");
      setStatus({ text: issues[0]!.message, bad: true });
      return;
    }
    sound("ui_select");
    setSaved(null);
    setUndo(undoable ? undoFor(controls.kind, controls.game(), before, e) : null);
    setStatus({ text: e.message });
  };

  const startCapture = (device: ControlDevice, action: string, slot: number) => {
    cancelRef.current?.();
    sound("ui_select");
    setCapture({ action, slot });
    setStatus({ text: capturePrompt(device, action) });
    cancelRef.current = controls.capture(device, (input) => {
      cancelRef.current = null;
      setCapture(null);
      setRefocus(focusAfterEdit(action, slot));
      if (input === null) setStatus({ text: "Nothing changed." });
      else apply(rebind(controls.kind, controls.game(), controls.player(), device, action, slot, input), true);
    });
  };

  const switchTab = (t: ControlsTab) => {
    if (capture) stopCapture();
    sound("ui_move");
    setTab(t);
  };

  const k = controls.kind;
  const merged = mergeControls(controls.game(), controls.player());
  const resolved = controls.resolved();
  const changed = Object.keys(controls.player()).length > 0;

  const row = (device: ControlDevice, r: ControlRow) => {
    const waiting = capture?.action === r.id;
    return (
      <div key={r.id} className={`gx-ctrl-row gx-ctl-row${waiting ? " is-capture" : ""}`} data-gx-ctl-row={r.id} data-gx-ctl-editable={r.editable ? "1" : "0"}>
        <span className="gx-ctl-name">
          {r.name}
          {r.note ? <small>{r.note}</small> : null}
        </span>
        <span className="gx-ctrl-keys">
          {waiting ? (
            <em className="gx-ctl-wait" data-gx-ctl-waiting="">{device === "keyboard" ? "Press a key" : "Press a button"}</em>
          ) : r.labels.length ? (
            r.labels.map((l, i) => (
              <span key={`${l}:${i}`} className="gx-glyph gx-ctl-cap">
                {i > 0 ? <em>or</em> : null}
                <Cap device={device} label={l} />
                {r.editable && (r.capInputs?.[i] ?? []).length ? (
                  <button
                    type="button"
                    className="gx-ctl-x"
                    {...nav}
                    data-gx-ctl-remove={`${r.id}:${r.capInputs![i]!.join("+")}`}
                    aria-label={`Remove ${l} from ${r.name}`}
                    onClick={() => {
                      setRefocus(focusAfterEdit(r.id, 0));
                      apply(unbindAll(k, controls.game(), controls.player(), device, r.id, r.capInputs![i]!), true);
                    }}
                  >
                    <Icon name="close" />
                  </button>
                ) : null}
              </span>
            ))
          ) : (
            <em>{device === "keyboard" ? "No key" : "No button"}</em>
          )}
          {r.editable && !waiting ? (
            <>
              <button
                type="button"
                className="gx-btn gx-ctl-btn"
                {...nav}
                data-gx-ctl-change={r.id}
                aria-label={`Change ${r.name}`}
                onClick={() => startCapture(device, r.id, 0)}
              >
                Change
              </button>
              {canAdd(r.inputs) ? (
                <button
                  type="button"
                  className="gx-btn gx-ctl-btn"
                  {...nav}
                  data-gx-ctl-add={r.id}
                  aria-label={`Add a ${device === "keyboard" ? "key" : "button"} for ${r.name}`}
                  onClick={() => startCapture(device, r.id, r.inputs.length)}
                >
                  <Icon name="plus" />
                </button>
              ) : null}
            </>
          ) : null}
        </span>
      </div>
    );
  };

  const deviceBody = (device: ControlDevice) => {
    const groups = controlRows(k, device, resolved, usedActions(spec, relevant));
    const match = matchingPreset(k, device, merged);
    return (
      <>
        <div className="gx-ctl-presets" role="group" aria-label="Layouts">
          {CONTROL_PRESETS.filter((p) => p.device === device).map((p) => (
            <button
              key={p.id}
              type="button"
              className="gx-btn gx-ctl-chip"
              {...nav}
              data-gx-ctl-preset={p.id}
              aria-pressed={match === p.id}
              {...(match === p.id ? { "data-on": "" } : {})}
              title={p.hint}
              onClick={() => apply(presetEdit(k, controls.game(), controls.player(), p.id), true)}
            >
              {match === p.id ? <Icon name="check" /> : null}
              {p.name}
            </button>
          ))}
        </div>
        <div className="gx-ctl-list" {...{ [SCROLL_ATTR]: "" }}>
          {groups.map((g) => (
            <section key={g.id} className="gx-ctl-group" data-gx-ctl-group={g.id}>
              <div className="gx-ow-ctitle">{g.title}</div>
              {g.rows.map((r) => row(device, r))}
            </section>
          ))}
        </div>
      </>
    );
  };

  const touchBody = () => {
    const t = resolved.touch;
    const opt = <T extends string>(attr: string, value: T, on: boolean, label: string, patch: Parameters<typeof setTouch>[3]) => (
      <button
        key={value}
        type="button"
        className="gx-btn gx-ctl-chip"
        {...nav}
        {...{ [attr]: value }}
        aria-pressed={on}
        {...(on ? { "data-on": "" } : {})}
        onClick={() => apply(setTouch(k, controls.game(), controls.player(), patch))}
      >
        {on ? <Icon name="check" /> : null}
        {label}
      </button>
    );
    return (
      <div className="gx-ctl-touch">
        <p className="gx-ctl-line">On a touch screen the stick moves you and the buttons do the rest.</p>
        <div className="gx-ctl-opt" role="group" aria-label="Stick side">
          <span>Stick side</span>
          {opt("data-gx-ctl-stick", "left", t.stick === "left", "Left", { stick: "left" })}
          {opt("data-gx-ctl-stick", "right", t.stick === "right", "Right", { stick: "right" })}
        </div>
        <div className="gx-ctl-opt" role="group" aria-label="Button size">
          <span>Button size</span>
          {opt("data-gx-ctl-size", "small", t.size === "small", "Small", { size: "small" })}
          {opt("data-gx-ctl-size", "medium", t.size === "medium", "Medium", { size: "medium" })}
          {opt("data-gx-ctl-size", "large", t.size === "large", "Large", { size: "large" })}
        </div>
      </div>
    );
  };

  const save = controls.saveAsGame;
  return (
    <div className="gx-screen gx-scrim" style={{ zIndex: 3 }}>
      <div
        className="gx-panel gx-modal gx-pause gx-ctl"
        ref={ref}
        role="dialog"
        aria-label="Controls"
        data-gx-ctl={tab}
        {...(capture ? { "data-gx-ctl-capture": capture.action } : {})}
        {...{ [UI_ATTR]: "" }}
      >
        <div className="gx-modal-head">
          <h2 className="gx-modal-title gx-display">Controls</h2>
          <span className="gx-modal-sub" style={{ display: "inline-flex", alignItems: "center", gap: ".4em" }}>
            <Glyph action="back" /> {capture ? "stop" : "back"}
          </span>
        </div>
        <div className="gx-ctl-tabs" role="tablist" aria-label="Device">
          {(["keyboard", "gamepad", "touch"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              className="gx-btn gx-ctl-chip"
              {...nav}
              data-gx-ctl-tab={t}
              aria-selected={tab === t}
              {...(tab === t ? { "data-on": "" } : {})}
              {...(tab === t && !capture ? { "data-gx-autofocus": "" } : {})}
              onClick={() => switchTab(t)}
            >
              {TAB_NAMES[t]}
              {tabFor(kind) === t ? <small className="gx-ctl-now">in use</small> : null}
            </button>
          ))}
        </div>
        <div className="gx-ctl-statusline">
          <p className={`gx-ctl-status${status?.bad ? " is-bad" : ""}`} role="status" aria-live="polite" data-gx-ctl-status={status?.bad ? "bad" : "ok"}>
            {status?.text ?? (tab === "touch" ? "Choose where the stick sits and how big the buttons are." : "Choose Change on a row, then press the new key.")}
          </p>
          {undo && !capture ? (
            <button
              type="button"
              className="gx-btn gx-ctl-btn"
              {...nav}
              data-gx-ctl-undo=""
              aria-label="Undo the last change"
              onClick={() => {
                setRefocus(["[data-gx-ctl-tab][data-on]"]);
                apply(undoEdit(k, controls.game(), undo));
              }}
            >
              <Icon name="restart" /> Undo
            </button>
          ) : null}
        </div>
        {tab === "touch" ? touchBody() : deviceBody(tab)}
        <div className="gx-ctl-foot">
          <button
            type="button"
            className="gx-btn"
            {...nav}
            data-gx-ctl-reset=""
            aria-disabled={!changed}
            onClick={() => {
              if (!changed) return;
              if (capture) stopCapture();
              apply({ player: {}, issues: [], message: "Back to this game's controls." });
            }}
          >
            <Icon name="restart" /> Reset to this game's controls
          </button>
          {save ? (
            <div className="gx-ctl-save">
              <button
                type="button"
                className="gx-btn"
                {...nav}
                data-gx-ctl-save={saving ? "busy" : ""}
                aria-disabled={saving}
                aria-busy={saving}
                onClick={() => {
                  if (saving) return;
                  sound("ui_select");
                  setSaving(true);
                  setSaved({ text: "Saving..." });
                  save.call(controls).then(
                    (r) => setSaved({ text: r.message, bad: !r.ok }),
                    () => setSaved({ text: "The controls could not be saved. Try again.", bad: true }),
                  ).finally(() => setSaving(false));
                }}
              >
                <Icon name="flag" /> {saving ? "Saving..." : "Save as this game's controls"}
              </button>
              <small className="gx-ctl-line">Everyone who plays this game gets these controls. It makes a new version of the game.</small>
              {saved ? <small className={`gx-ctl-line${saved.bad ? " is-bad" : ""}`} data-gx-ctl-saved={saved.bad ? "bad" : "ok"} role="status">{saved.text}</small> : null}
            </div>
          ) : null}
          <button type="button" className="gx-btn" {...nav} data-gx-ctl-back="" onClick={() => { sound("ui_back"); if (capture) stopCapture(); onBack(); }}>
            Back <Glyph action="back" />
          </button>
        </div>
      </div>
    </div>
  );
}
