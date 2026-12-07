/** Rendering of the notice lanes (see notices.ts for the queueing rules). */
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { actionForTopic } from "../labels";
import { ItemIcon } from "./Status";
import { TokenText } from "../TokenText";
import { hasTokens } from "../tokens";
import { goalText, nextStep } from "../objectives";
import type { Notice } from "../notices";
import { UI_ATTR } from "../../input/dom";
import { HelpGlyph } from "../HelpGlyph";

const uiAttr = { [UI_ATTR]: "" };

/** The opening card: the game's goal and the first step. Read live, so "First" follows the guide. */
function Briefing({ id }: { id: number }): ReactElement {
  const { notices, spec, state, kind } = useHud();
  const goal = goalText(spec);
  const first = nextStep(state)?.instruction ?? "";
  return (
    <div className="gx-panel gx-brief" role="status" {...uiAttr} onClick={() => notices.dismiss(id)}>
      <span className="gx-card-k"><Icon name="flag" />Your goal</span>
      <p className="gx-brief-goal">{goal}</p>
      {first ? <p className="gx-brief-first"><b>First</b><span>{first}</span></p> : null}
      <span className="gx-brief-foot">
        {kind === "touch"
          ? <>Tap to close · <HelpGlyph /> shows this again</>
          : <><Glyph action="confirm" /> close · <HelpGlyph /> what now?</>}
      </span>
    </div>
  );
}

function ObjectiveCard({ n }: { n: Notice }): ReactElement {
  const done = n.tone === "good";
  return (
    <div className={`gx-panel gx-objcard${done ? " is-done" : ""}`} role="status">
      <span className="gx-card-k"><Icon name={done ? "check" : "flag"} />{n.sub}</span>
      <span className="gx-objcard-text">{n.title}</span>
      {n.body ? <span className="gx-objcard-quest">{n.body}</span> : null}
    </div>
  );
}

export function Banners(): ReactElement {
  const { notices } = useHud();
  const major = notices.held ? undefined : notices.visible("major")[0];
  const quest = notices.visible("quest")[0];
  const action = major ? actionForTopic(major.about) : null;
  let card: ReactElement | null = null;
  // An open world's act banner is drawn by the story layer (open/flesh/StoryHud.tsx), in its own place.
  if (major?.kind === "act") card = null;
  else if (major?.kind === "briefing") card = <Briefing key={major.id} id={major.id} />;
  else if (major?.kind === "objective") card = <ObjectiveCard key={major.id} n={major} />;
  else if (major) {
    card = (
      <div key={major.id} className={`gx-banner tone-${major.tone ?? "default"}`} role="status">
        {major.sub ? (
          <span className="gx-banner-sub" style={{ display: "inline-flex", alignItems: "center", gap: ".6em" }}>
            {major.sub}
            {action && action !== "move" ? <Glyph action={action} /> : null}
          </span>
        ) : null}
        <span className="gx-banner-title gx-display">{major.title}</span>
        {major.body ? <span className="gx-banner-body"><TokenText text={major.body} /></span> : null}
      </div>
    );
  }
  return (
    <div className="gx-center" aria-live="polite">
      {card}
      {quest ? (
        <div key={quest.id} className={`gx-chip gx-questnote tone-${quest.tone ?? "default"}`} role="status">
          <Icon name={quest.tone === "good" ? "check" : "flag"} />
          <span>
            <small>{quest.sub}</small>
            <span className="gx-display">{quest.title}</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function Toasts(): ReactElement | null {
  const { notices } = useHud();
  const list = notices.visible("minor");
  if (!list.length) return null;
  return (
    <div className="gx-toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="gx-chip gx-toast" role="status">
          {t.item ? <span style={{ width: "1.3em", height: "1.3em", display: "inline-flex" }}><ItemIcon item={t.item} /></span> : null}
          {t.tone === "good" && !t.item ? <Icon name="check" /> : null}
          {t.format === "pickup" ? (
            <span><b>+{t.count}</b> {t.title}</span>
          ) : (
            <span>{t.sub ? <b>{t.sub}: </b> : null}<TokenText text={t.title} />{t.count > 1 ? <b> ×{t.count}</b> : null}</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function HintView(): ReactElement | null {
  const { notices } = useHud();
  const h = notices.laneHeld("hint") ? undefined : notices.visible("hint")[0];
  if (!h) return null;
  // Text that names its controls inline needs no leading glyph.
  const action = hasTokens(h.title) ? null : actionForTopic(h.about);
  return (
    <div key={h.id} className="gx-chip gx-hint" role="status" aria-live="polite">
      {action ? <Glyph action={action} /> : <Icon name="sparkle" />}
      <TokenText text={h.title} />
    </div>
  );
}

export function Bark(): ReactElement | null {
  const { notices } = useHud();
  const b = notices.visible("bark")[0];
  if (!b) return null;
  return <div key={b.id} className="gx-bark" role="status">{b.title}</div>;
}
