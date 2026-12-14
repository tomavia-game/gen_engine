/** Player-facing failure (refusals, and the rare case where no playable game could be produced). */
export class PipelineError extends Error {
  /** Diagnostics for scripts (smoke runs): the last spec tried and the run's notes. Never shown to players. */
  detail?: { spec?: unknown; notes?: string[]; text?: unknown; ladder?: unknown; issues?: string[]; sections?: unknown; code?: string; reason?: string; tried?: string[] };
  constructor(message: string, readonly playerFacing = true) {
    super(message);
    this.name = "PipelineError";
  }
}
