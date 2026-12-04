import type { ModelChoice } from "@gen/spec";
import { modelTag } from "../lib/models";
import styles from "./ModelTag.module.css";

/**
 * A quiet tag naming the model a job runs on ("Written with SubQ Savant"). Renders
 * nothing for a default job. `tone` matches the surface: the night room or parchment.
 */
export function ModelTag({ model, tone, className }: { model: ModelChoice | undefined; tone: "ink" | "parchment"; className?: string }) {
  const text = modelTag(model);
  if (!text) return null;
  return (
    <span className={className ? `${styles.tag} ${className}` : styles.tag} data-tone={tone} data-testid="model-tag">
      {text}
    </span>
  );
}
