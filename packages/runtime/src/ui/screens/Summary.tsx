/** The goal, the next step and every active objective: shared by the help panel and the pause menu. */
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Icon } from "../icons";
import { activeQuests, goalText, nextStep, questLine } from "../objectives";

export function ObjectivesSummary({ compact }: { compact?: boolean }): ReactElement {
  const { spec, state, notices } = useHud();
  const goal = goalText(spec);
  const step = nextStep(state);
  const after = state.guide?.after?.find((x) => x.trim());
  // When the next step is the main quest's own stage, "Next" already says it.
  const quests = activeQuests(state.quests, notices.questFlash).filter((q) => !(q.main && step && !step.detour));
  return (
    <div className={`gx-summary${compact ? " is-compact" : ""}`} aria-label="Objectives">
      {goal ? (
        <div className="gx-sum-goal">
          <span className="gx-card-k"><Icon name="flag" />Your goal</span>
          <p>{goal}</p>
        </div>
      ) : null}
      {step ? (
        <div className="gx-sum-next">
          <span className="gx-card-k"><Icon name="crit" />Next</span>
          <p className="gx-sum-next-text">{step.instruction}</p>
          {step.reason ? <p className="gx-next-why">{step.reason}</p> : null}
          {/* The step after this one, whole: the play HUD's "Then" line shows two lines of it at most. */}
          {after ? <p className="gx-sum-then" data-testid="summary-then"><b>Then</b> {after}</p> : null}
        </div>
      ) : null}
      {quests.length ? (
        <ul className="gx-sum-quests">
          {quests.map((q) => (
            <li key={q.id} className={q.main ? "is-main" : ""}>
              <span className="gx-sum-qt"><Icon name={q.main ? "flag" : "scroll"} />{q.title}{q.goal > 1 ? <b>{Math.min(q.progress, q.goal)}/{q.goal}</b> : null}</span>
              <span>{questLine(q)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
