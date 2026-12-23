export const END_GUARD = { ms: 1500, frames: 10 } as const;

export interface ConfirmKey {
  code: string;
  at: number;
  repeat: boolean;
}

export class EndGate {
  private openedAt = -1;
  private frames = 0;

  constructor(private readonly guard: { ms: number; frames: number } = END_GUARD) {}

  open(now: number): void {
    this.openedAt = now;
    this.frames = 0;
  }

  frame(): void {
    this.frames++;
  }

  allows(now: number, key: ConfirmKey | null): boolean {
    if (this.openedAt < 0) return false;
    const ready = this.openedAt + this.guard.ms;
    if (now < ready || this.frames < this.guard.frames) return false;
    if (!key) return true;
    return !key.repeat && key.at >= ready;
  }
}
