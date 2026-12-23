import { SUBJECTS } from "@gen/evals/subjects";
import type { ExpectedSubject } from "./rank";

export function expectedSubjects(): ExpectedSubject[] {
  return SUBJECTS.map((s) => ({ id: s.id, label: s.label, kind: s.kind, provider: s.provider, models: s.models }));
}

export const expectedSubjectsJson = () => JSON.stringify(expectedSubjects(), null, 1) + "\n";
