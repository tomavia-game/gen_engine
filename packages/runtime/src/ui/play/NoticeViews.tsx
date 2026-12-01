/** Rendering of the notice lanes (see notices.ts for the queueing rules). */
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { actionForTopic } from "../labels";
import { ItemIcon } from "./Status";

export function Banners(): ReactElement {
  const { notices } = useHud();
  const major = notices.visible("major")[0];
  const quest = notices.visible("quest")[0];
  const action = major ? actionForTopic(major.about) : null;
  return (
    <div className="gx-center" aria-live="polite">
      {major ? (
        <div key={major.id} className={`gx-banner tone-${major.tone ?? "default"}`} role="status">
          {major.sub ? (
            <span className="gx-banner-sub" style={{ display: "inline-flex", alignItems: "center", gap: ".6em" }}>
              {major.sub}
              {action && action !== "move" ? <Glyph action={action} /> : null}
            </span>
          ) : null}
          <span className="gx-banner-title gx-display">{major.title}</span>
          {major.body ? <span className="gx-banner-body">{major.body}</span> : null}
        </div>
      ) : null}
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
            <span>{t.sub ? <b>{t.sub}: </b> : null}{t.title}{t.count > 1 ? <b> ×{t.count}</b> : null}</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function HintView(): ReactElement | null {
  const { notices } = useHud();
  const h = notices.visible("hint")[0];
  if (!h) return null;
  const action = actionForTopic(h.about);
  return (
    <div key={h.id} className="gx-chip gx-hint" role="status" aria-live="polite">
      {action ? <Glyph action={action} /> : <Icon name="sparkle" />}
      <span>{h.title}</span>
    </div>
  );
}

export function Bark(): ReactElement | null {
  const { notices } = useHud();
  const b = notices.visible("bark")[0];
  if (!b) return null;
  return <div key={b.id} className="gx-bark" role="status">{b.title}</div>;
}
