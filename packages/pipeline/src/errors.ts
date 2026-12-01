/** Player-facing failure (refusals, and the rare case where no playable game could be produced). */
export class PipelineError extends Error {
  constructor(message: string, readonly playerFacing = true) {
    super(message);
    this.name = "PipelineError";
  }
}
