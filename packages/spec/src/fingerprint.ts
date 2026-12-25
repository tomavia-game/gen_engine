export interface GameFingerprint {
  v: 1;
  view: string;
  open: boolean;
  signature: string;
  terms: string[];
  shape: string;
  verbs: string[];
  opening: string;
  ending: string;
  endings: number;
  bosses: string[][];
  layouts: string[];
  graph: string;
  lasting: string[];
  spoken: number;
  art: string;
  hud: string;
}
