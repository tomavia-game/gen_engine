import type { ReactElement } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { useDirector } from "../screenText";

export function ObjectivesSummary({ compact }: { compact?: boolean }): ReactElement {
  const { state } = useHud();
  const { goal, next, quests } = useDirector().summary(state);
  return (
    <div className={`gx-summary${compact ? " is-compact" : ""}`} aria-label="Objectives">
      {goal ? (
        <div className="gx-sum-goal">
          <span className="gx-card-k"><Icon name="flag" />Your goal</span>
          <p>{goal}</p>
        </div>
      ) : null}
      {next ? (
        <div className="gx-sum-next">
          <span className="gx-card-k"><Icon name="crit" />Next</span>
          <p className="gx-sum-next-text">{next.text}</p>
          {next.why ? <p className="gx-next-why">{next.why}</p> : null}
          {next.then ? <p className="gx-sum-then" data-testid="summary-then"><b>Then</b> {next.then}</p> : null}
        </div>
      ) : null}
      {quests.length ? (
        <ul className="gx-sum-quests">
          {quests.map((q) => (
            <li key={q.id} className={q.main ? "is-main" : ""}>
              <span className="gx-sum-qt"><Icon name={q.main ? "flag" : "scroll"} />{q.title}{q.progress ? <b>{q.progress.n}/{q.progress.of}</b> : null}</span>
              <span>{q.line}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
