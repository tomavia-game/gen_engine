/**
 * K1 clarity: the opening lessons, how-to lines, the free-roam list (docs/FLESHOUT.md).
 *
 * - `ClarityHud` (mounted by OpenHud through FleshHud) shows the lesson on screen
 *   (state.open.tutorial) as a card low in the middle, with its controls drawn for the
 *   device in use. It never takes input: the game plays on under it.
 * - `StepExtras` is the how / progress / after block of the mission panel (OpenHud's
 *   MissionPanel uses it), sized for a phone: one how line, a count, one "Then" line.
 * - `TodoList` is the free-roam list (state.open.todo) with a Track button per mission,
 *   shown in the "What now?" panel and on the map screen.
 *
 * Every word comes from the sim; this file adds only layout and the control glyphs.
 */
import { useInsertionEffect, type ReactElement } from "react";
import type { GuideView, TodoView } from "@gen/spec";
import { useHud } from "../../context";
import { TokenText } from "../../TokenText";
import { formatDistance } from "../../waypoint";
import { injectStyles } from "../../styles";
import { MarkerBadge } from "../icons";
import { UI_ATTR } from "../../../input/dom";
import { NAV_ATTR } from "../../nav";

const uiAttr = { [UI_ATTR]: "" };
const css = String.raw;

export const CLARITY_CSS = css`
.gx-cl-lesson{position:absolute;left:0;right:0;margin-inline:auto;bottom:calc(var(--gx-eb) + 4.6em);width:max-content;max-width:min(30em,60cqw);
  display:flex;align-items:flex-start;gap:.6em;padding:.55em .9em;animation:gx-rise .25s ease both;pointer-events:none}
.gx-cl-lesson .gx-cl-k{flex:none;font-size:.68em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-accent);padding-top:.35em;white-space:nowrap}
.gx-cl-lesson .gx-cl-t{font-size:1em;font-weight:700;line-height:1.3}
.gx-ow[data-kind="touch"] .gx-cl-lesson{bottom:auto;top:56cqh;max-width:min(26em,52cqw);font-size:.9em}
.gx-cl-how{display:flex;gap:.4em;align-items:baseline;font-size:.86em;line-height:1.3;margin-top:.15em;color:var(--gx-ink)}
.gx-cl-how b{flex:none;font-size:.78em;letter-spacing:.12em;text-transform:uppercase;color:var(--gx-accent)}
/* #140: the "Then" line wraps instead of being cut at one line. Two lines at most so that a long next step
   cannot push the panel over the play area. The pause menu shows it whole (screens/Summary.tsx). */
.gx-cl-after{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:.8em;line-height:1.3;margin-top:.2em;color:var(--gx-ink-dim)}
.gx-cl-after b{font-size:.84em;letter-spacing:.12em;text-transform:uppercase;margin-right:.35em}
.gx-cl-count{font-size:.8em;font-weight:800;font-variant-numeric:tabular-nums;color:var(--gx-accent)}
.gx-cl-todo{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.3em}
.gx-cl-todo li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.2em .55em;align-items:center;padding:.35em .45em;border-radius:.5em;background:var(--gx-accent-soft)}
.gx-cl-todo li.is-tracked{outline:2px solid var(--gx-accent)}
.gx-cl-todo .gx-cl-tt{font-weight:800;font-size:.9em;line-height:1.2}
.gx-cl-todo .gx-cl-tx{grid-column:2 / 4;font-size:.78em;line-height:1.25;color:var(--gx-ink-dim)}
.gx-cl-todo .gx-cl-d{font-size:.75em;font-weight:700;color:var(--gx-ink-dim);font-variant-numeric:tabular-nums}
.gx-cl-todo .gx-btn{grid-row:1 / 3;grid-column:3;font-size:.78em;padding:.25em .6em;min-height:0}
.gx-cl-todo-h{font-size:.72em;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--gx-ink-dim);margin:.2em 0 .1em}
@container (max-height:520px){
  .gx-cl-how{font-size:.78em}
  .gx-cl-after{font-size:.74em}
  .gx-cl-lesson{font-size:.86em;bottom:calc(var(--gx-eb) + 3.6em)}
}
`;

const STYLE_ID = "gx-clarity-styles";

function injectClarityStyles(doc: Document | undefined = typeof document === "undefined" ? undefined : document): void {
  if (!doc) return;
  injectStyles(doc);
  const existing = doc.getElementById(STYLE_ID);
  if (existing) {
    if (existing.textContent !== CLARITY_CSS) existing.textContent = CLARITY_CSS;
    return;
  }
  const el = doc.createElement("style");
  el.id = STYLE_ID;
  el.textContent = CLARITY_CSS;
  doc.head.appendChild(el);
}

export function useClarityStyles(): void {
  useInsertionEffect(() => injectClarityStyles(), []);
}

/* ------------------------------------------------------------- the lesson */

export function ClarityHud({ quiet }: { quiet: boolean }): ReactElement | null {
  const { state, notices } = useHud();
  useClarityStyles();
  const l = state.open?.tutorial;
  // #29: one overlay teaches at a time; the lesson waits for the goal card, the act banner and a hint.
  if (quiet || !l || state.mode !== "playing" || notices.teachingBusy) return null;
  return (
    <div className="gx-chip gx-cl-lesson" role="status" aria-live="polite" key={l.about}>
      <span className="gx-cl-k">Tip {l.step}/{l.of}</span>
      <span className="gx-cl-t"><TokenText text={l.text} /></span>
    </div>
  );
}

/* ------------------------------------------------------ the step's extras */

/**
 * How, progress and what comes after, for the mission panel. `count` false leaves the
 * count to a bar the panel already draws. Nothing when the guide has none of them.
 */
export function StepExtras({ guide, count = true }: { guide: GuideView | null | undefined; count?: boolean }): ReactElement | null {
  useClarityStyles();
  if (!guide) return null;
  const how = guide.how?.trim();
  const after = guide.after?.find((x) => x.trim());
  const p = count ? guide.progress : undefined;
  if (!how && !after && !p) return null;
  return (
    <>
      {p && p.of > 1 ? <span className="gx-cl-count" aria-label={`${p.n} of ${p.of}`}>{Math.min(p.n, p.of)} of {p.of}</span> : null}
      {how ? <div className="gx-cl-how"><b>How</b><span><TokenText text={how} /></span></div> : null}
      {after ? <div className="gx-cl-after" title={after}><b>Then</b>{after}</div> : null}
    </>
  );
}

/* ---------------------------------------------------------- the free roam */

const TODO_ICON = new Set(["story", "finale", "side", "activity"]);

/** The free-roam list: what there is to do now, nearest first, with Track for missions. */
export function TodoList({ max = 6, heading = true }: { max?: number; heading?: boolean }): ReactElement | null {
  const { state, send, sound } = useHud();
  useClarityStyles();
  const list: TodoView[] = (state.open?.todo ?? []).slice(0, max);
  if (!list.length) return null;
  const track = (q: string) => {
    sound("ui_select");
    send({ type: "track", quest: q });
  };
  return (
    <div className="gx-cl-todo-wrap" {...uiAttr}>
      {heading ? <div className="gx-cl-todo-h">Also on offer</div> : null}
      <ul className="gx-cl-todo" aria-label="Things to do">
        {list.map((t) => (
          <li key={t.id} className={t.tracked ? "is-tracked" : ""}>
            {TODO_ICON.has(t.kind) ? <MarkerBadge icon={t.kind as "story"} /> : <span aria-hidden>•</span>}
            <span className="gx-cl-tt">{t.title}{t.dist < 100000 ? <span className="gx-cl-d"> · {formatDistance(t.dist)}</span> : null}</span>
            {t.quest ? (
              <button type="button" className="gx-btn" {...{ [NAV_ATTR]: "" }} aria-pressed={!!t.tracked} onClick={() => track(t.tracked ? "" : t.quest!)}>
                {t.tracked ? "Tracking" : "Track"}
              </button>
            ) : <span />}
            <span className="gx-cl-tx"><TokenText text={t.text} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
