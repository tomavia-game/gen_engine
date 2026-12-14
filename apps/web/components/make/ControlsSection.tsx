"use client";

/**
 * The design sheet's Controls section (docs/feedback/streams/d-controls.md): folded like
 * "More options", with a tab per device, presets, every action of the kind of game the
 * sheet is about to make, and rebinding by pressing the new key or button. The logic is in
 * `lib/controls.ts`; this component holds only the capture listeners and the markup.
 */
import { useEffect, useId, useRef, useState } from "react";
import { CONTROL_PRESETS, type ControlDevice, type ControlsSpec, type Job } from "@gen/spec";
import {
  CONTROL_SELECTOR, inputLabel, applyPreset, controlRows, controlsSummaryLine, fitControls, issueLines, keyCapture, matchingPreset, padCapture, pointerCapture, resetControls,
  setTouch, sheetKind, slotCount, touchOptions, tryAssign, tryClear, type Captured, type ControlRow, type ControlsTab,
} from "../../lib/controls";
import styles from "./controls.module.css";

const TABS: { id: ControlsTab; label: string }[] = [
  { id: "keyboard", label: "Keyboard and mouse" },
  { id: "gamepad", label: "Controller" },
  { id: "touch", label: "Touch" },
];

interface Capture {
  action: string;
  slot: number;
  device: ControlDevice;
}

export function ControlsSection({
  job,
  answers,
  value,
  disabled,
  onChange,
}: {
  job: Pick<Job, "questions">;
  answers: Record<string, string>;
  value: ControlsSpec;
  disabled: boolean;
  onChange(next: ControlsSpec): void;
}) {
  const kind = sheetKind(job, answers);
  const [tab, setTab] = useState<ControlsTab>("keyboard");
  const [capture, setCapture] = useState<Capture | null>(null);
  const [status, setStatus] = useState("");
  // One step of undo for a rebind or a removed key: the controls as they were before it. Any other change drops it.
  const [undo, setUndo] = useState<ControlsSpec | null>(null);
  const change = (next: ControlsSpec, undoTo: ControlsSpec | null = null) => {
    setUndo(undoTo);
    onChange(next);
  };
  const issues = issueLines(kind, value);
  const ids = useId();
  // A press on the slot that is capturing stops the capture; its click must not start it again.
  const skipClick = useRef(false);

  // The creator changed the kind of game: keep only what fits it.
  const lastKind = useRef(kind);
  useEffect(() => {
    if (lastKind.current === kind) return;
    lastKind.current = kind;
    const fitted = fitControls(kind, value);
    if (JSON.stringify(fitted) !== JSON.stringify(value)) {
      setUndo(null);
      onChange(fitted);
      setStatus("The kind of game changed, so controls it does not have were dropped.");
    }
    setCapture(null);
  }, [kind, value, onChange]);

  // While capturing: the next key, mouse button (held-button actions only) or pad button.
  useEffect(() => {
    if (!capture) return;
    const finish = (r: Captured) => {
      if (!r) return;
      setCapture(null);
      if ("cancel" in r) {
        setStatus("Nothing changed.");
        return;
      }
      const res = tryAssign(kind, value, capture.device, capture.action, capture.slot, r.input);
      if (res.ok) change(res.controls, value);
      setStatus(res.message);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Tab") {
        setCapture(null);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (capture.device === "gamepad") {
        if (e.code === "Escape") finish({ cancel: true });
        return;
      }
      const r = keyCapture(e);
      if (!r) setStatus("That key can't be used. Press another, or Escape to stop.");
      finish(r);
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const v = pointerCapture({
        device: capture.device,
        action: capture.action,
        pointerType: e.pointerType,
        button: e.button,
        onSlot: !!target?.closest?.('[aria-pressed="true"]'),
        onControl: !!target?.closest?.(CONTROL_SELECTOR),
      });
      if (v.do === "bind") {
        e.preventDefault();
        e.stopPropagation();
        finish({ input: v.input });
        return;
      }
      // The slot's own click must not start the capture again; any other control keeps its click.
      if (v.do === "stop") skipClick.current = true;
      setCapture(null);
      setStatus("Nothing changed.");
    };
    const noMenu = (e: Event) => e.preventDefault();
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("contextmenu", noMenu, true);
    let raf = 0;
    if (capture.device === "gamepad" && typeof navigator !== "undefined" && navigator.getGamepads) {
      const pressed = () => {
        const pad = [...navigator.getGamepads()].find((p) => p && p.connected);
        return pad ? pad.buttons.map((b) => b.pressed) : [];
      };
      let was = pressed();
      const poll = () => {
        const now = pressed();
        const r = padCapture(was, now);
        was = now;
        if (r) finish(r);
        else raf = requestAnimationFrame(poll);
      };
      raf = requestAnimationFrame(poll);
    }
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("contextmenu", noMenu, true);
      cancelAnimationFrame(raf);
    };
  }, [capture, kind, value, onChange]);

  const startCapture = (row: ControlRow, slot: number, device: ControlDevice) => {
    setCapture({ action: row.action.id, slot, device });
    setStatus(
      device === "gamepad"
        ? `Press a button on your controller for ${row.action.name}, or Escape to stop.`
        : `Press a key${row.action.type === "button" ? " or mouse button" : ""} for ${row.action.name}, or Escape to stop.`,
    );
  };

  const device: ControlDevice | null = tab === "touch" ? null : tab;
  const presets = device ? CONTROL_PRESETS.filter((p) => p.device === device) : [];
  const current = device ? matchingPreset(kind, device, value) : null;
  const touch = touchOptions(value);

  return (
    <details className={styles.controls} data-testid="controls-section" data-kind={kind}>
      <summary className={styles.summary}>
        Controls <small data-testid="controls-summary">{controlsSummaryLine(kind, value)}</small>
      </summary>
      <p className={styles.help}>The keys and buttons your game starts with. Players can still change them for themselves in the game.</p>

      <div className={styles.tabs} role="tablist" aria-label="Device">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${ids}-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`${ids}-panel`}
            className={styles.tab}
            data-testid={`controls-tab-${t.id}`}
            onClick={() => {
              setCapture(null);
              setTab(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${tab}`} className={styles.panel}>
        {device ? (
          <>
            <fieldset className={styles.presets}>
              <legend className={styles.label}>Layout</legend>
              {presets.map((p) => (
                <label key={p.id} className="chip">
                  <input
                    type="radio"
                    name={`${ids}-preset-${device}`}
                    checked={current === p.id}
                    disabled={disabled}
                    data-testid={`controls-preset-${p.id}`}
                    onChange={() => {
                      change(applyPreset(kind, value, p.id));
                      setStatus(`${p.name}: ${p.hint}`);
                    }}
                  />
                  <span>
                    {p.name}
                    <small>{p.hint}</small>
                  </span>
                </label>
              ))}
            </fieldset>

            {controlRows(kind, device, value).map((g) => (
              <section key={g.id} className={styles.group} aria-label={g.label}>
                <h3 className={styles.groupName}>{g.label}</h3>
                {g.note ? <p className={styles.rowNote}>{g.note}</p> : null}
                <ul className={styles.rows}>
                  {g.rows.map((row) => (
                    <li key={row.action.id} className={styles.row} data-testid={`controls-row-${row.action.id}`} data-changed={row.changed || undefined}>
                      <span className={styles.name}>
                        {row.action.name}
                        {row.note ? <small>{row.note}</small> : null}
                      </span>
                      <span className={styles.slots}>
                        {row.editable
                          ? Array.from({ length: slotCount(row) }, (_, slot) => {
                              const input = row.inputs[slot];
                              // Each slot names its own key ("Left Shift", "Right Shift"); never a raw code.
                              const label = input ? inputLabel(device, input) : "";
                              const on = capture?.action === row.action.id && capture.slot === slot && capture.device === device;
                              return (
                                <span key={slot} className={styles.slot}>
                                  <button
                                    type="button"
                                    className={input ? styles.cap : styles.add}
                                    aria-pressed={on}
                                    aria-label={input ? `Change ${row.action.name}: ${label}` : `Add a ${device === "keyboard" ? "key" : "button"} for ${row.action.name}`}
                                    disabled={disabled}
                                    data-testid={`controls-slot-${row.action.id}-${slot}`}
                                    onClick={() => {
                                      if (skipClick.current) {
                                        skipClick.current = false;
                                        return;
                                      }
                                      if (on) setCapture(null);
                                      else startCapture(row, slot, device);
                                    }}
                                  >
                                    {on ? "Press…" : input ? label : "+ Add"}
                                  </button>
                                  {input && !on ? (
                                    <button
                                      type="button"
                                      className={styles.clear}
                                      aria-label={`Remove ${label} from ${row.action.name}`}
                                      disabled={disabled}
                                      data-testid={`controls-clear-${row.action.id}-${slot}`}
                                      onClick={() => {
                                        const res = tryClear(kind, value, device, row.action.id, input);
                                        if (res.ok) change(res.controls, value);
                                        setStatus(res.message);
                                      }}
                                    >
                                      ×
                                    </button>
                                  ) : null}
                                </span>
                              );
                            })
                          : row.labels.map((l) => (
                              <span key={l} className={styles.fixed}>
                                {l}
                              </span>
                            ))}
                        {!row.editable && !row.labels.length ? <span className={styles.none}>None</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        ) : (
          <>
            <fieldset className={styles.presets}>
              <legend className={styles.label}>Stick</legend>
              {(["left", "right"] as const).map((s) => (
                <label key={s} className="chip">
                  <input
                    type="radio"
                    name={`${ids}-stick`}
                    checked={touch.stick === s}
                    disabled={disabled}
                    data-testid={`controls-stick-${s}`}
                    onChange={() => change(setTouch(kind, value, { stick: s }))}
                  />
                  <span>{s === "left" ? "Stick on the left" : "Stick on the right"}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className={styles.presets}>
              <legend className={styles.label}>Button size</legend>
              {(["small", "medium", "large"] as const).map((s) => (
                <label key={s} className="chip">
                  <input
                    type="radio"
                    name={`${ids}-size`}
                    checked={touch.size === s}
                    disabled={disabled}
                    data-testid={`controls-size-${s}`}
                    onChange={() => change(setTouch(kind, value, { size: s }))}
                  />
                  <span>{s.charAt(0).toUpperCase() + s.slice(1)}</span>
                </label>
              ))}
            </fieldset>
          </>
        )}
      </div>

      <p className={styles.status} role="status" aria-live="polite" data-testid="controls-status">
        {status}
        {undo && !capture ? (
          <>
            {" "}
            <button
              type="button"
              className={styles.undo}
              disabled={disabled}
              data-testid="controls-undo"
              onClick={() => {
                onChange(undo);
                setUndo(null);
                setStatus("Undone. The controls are as they were.");
              }}
            >
              Undo
            </button>
          </>
        ) : null}
      </p>
      {issues.length ? (
        <div className={styles.issues} data-testid="controls-issues">
          <p>Fix these before you start:</p>
          <ul>
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <button
        type="button"
        className={`btn btn-quiet ${styles.reset}`}
        disabled={disabled}
        data-testid="controls-reset"
        onClick={() => {
          setCapture(null);
          change(resetControls(value));
          setStatus("Back to the usual controls.");
        }}
      >
        Reset to the usual controls
      </button>
    </details>
  );
}
