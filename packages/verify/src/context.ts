import type { GameSpec, Issue, Severity } from "@gen/spec";
import { CODES, type IssueCode } from "./codes";

type Spec = GameSpec;
type Elem<T> = T extends readonly (infer U)[] ? U : never;

export interface Index {
  regions: Map<string, Elem<Spec["regions"]>>;
  weapons: Map<string, Elem<Spec["weapons"]>>;
  enemies: Map<string, Elem<Spec["enemies"]>>;
  bosses: Map<string, Elem<Spec["bosses"]>>;
  npcs: Map<string, Elem<Spec["npcs"]>>;
  items: Map<string, Elem<Spec["items"]>>;
  upgrades: Map<string, Elem<Spec["upgrades"]>>;
  objects: Map<string, Elem<Spec["objects"]>>;
  quests: Map<string, Elem<Spec["quests"]>>;
  dialogues: Map<string, Elem<Spec["dialogues"]>>;
  behaviors: Map<string, Elem<Spec["behaviors"]>>;
  landmarks: Map<string, string[]>;
  dialogueOwners: Map<string, string[]>;
}

const byId = <T extends { id: string }>(xs: readonly T[]): Map<string, T> => {
  const m = new Map<string, T>();
  for (const x of xs) if (!m.has(x.id)) m.set(x.id, x);
  return m;
};

export function buildIndex(spec: Spec): Index {
  const landmarks = new Map<string, string[]>();
  for (const r of spec.regions) {
    for (const l of r.landmarks) {
      const list = landmarks.get(l.id) ?? [];
      list.push(r.id);
      landmarks.set(l.id, list);
    }
  }
  const dialogueOwners = new Map<string, string[]>();
  for (const n of spec.npcs) {
    if (!n.dialogue) continue;
    const list = dialogueOwners.get(n.dialogue) ?? [];
    list.push(n.id);
    dialogueOwners.set(n.dialogue, list);
  }
  return {
    regions: byId(spec.regions),
    weapons: byId(spec.weapons),
    enemies: byId(spec.enemies),
    bosses: byId(spec.bosses),
    npcs: byId(spec.npcs),
    items: byId(spec.items),
    upgrades: byId(spec.upgrades),
    objects: byId(spec.objects),
    quests: byId(spec.quests),
    dialogues: byId(spec.dialogues),
    behaviors: byId(spec.behaviors),
    landmarks,
    dialogueOwners,
  };
}

export interface TextHit {
  match: string;
  note?: string;
}
export type TextFinder = (text: string) => TextHit[];

export interface StaticOptions {
  textFinder?: TextFinder;
  maxStates?: number;
  gifts?: boolean;
}

export class Ctx {
  readonly issues: Issue[] = [];
  private index: Index | null = null;
  readonly notes = new Map<string, unknown>();

  constructor(public spec: Spec, public readonly options: StaticOptions = {}) {}

  get ix(): Index {
    return (this.index ??= buildIndex(this.spec));
  }

  invalidate(): void {
    this.index = null;
  }

  add(code: IssueCode, path: string, message: string, hint?: string, severity?: Severity): Issue {
    const issue: Issue = { code, severity: severity ?? CODES[code].severity, path, message };
    if (hint) issue.hint = hint;
    this.issues.push(issue);
    return issue;
  }

  fixed(code: IssueCode, path: string, message: string, hint?: string, severity: Severity = "warn"): Issue {
    const issue = this.add(code, path, message, hint, severity);
    issue.fixed = true;
    return issue;
  }
}

export function removeAt<T>(arr: T[], indices: Iterable<number>): void {
  const sorted = [...new Set(indices)].sort((a, b) => b - a);
  for (const i of sorted) arr.splice(i, 1);
}

export const list = (xs: readonly string[], max = 6): string =>
  xs.length <= max ? xs.join(", ") : `${xs.slice(0, max).join(", ")} and ${xs.length - max} more`;
