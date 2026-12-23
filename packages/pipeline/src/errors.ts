export class PipelineError extends Error {
  detail?: { spec?: unknown; notes?: string[]; text?: unknown; ladder?: unknown; issues?: string[]; sections?: unknown; code?: string; reason?: string; tried?: string[] };
  constructor(message: string, readonly playerFacing = true) {
    super(message);
    this.name = "PipelineError";
  }
}
