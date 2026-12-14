/**
 * Builds the text of `subjects.json` from `@gen/evals/subjects`. Used only by the generator script
 * and the test that keeps the JSON current; pages read the JSON, so the Next build never loads the
 * pipeline's price table through this.
 */
import { SUBJECTS } from "@gen/evals/subjects";
import type { ExpectedSubject } from "./rank";

export function expectedSubjects(): ExpectedSubject[] {
  return SUBJECTS.map((s) => ({ id: s.id, label: s.label, kind: s.kind, provider: s.provider, models: s.models }));
}

export const expectedSubjectsJson = () => JSON.stringify(expectedSubjects(), null, 1) + "\n";
