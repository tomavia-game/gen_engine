import type { Job, JobFailure } from "@gen/spec";

const LINES: Record<JobFailure["kind"], string> = {
  refused: "We can't make a game from this idea. Try a different idea.",
  timeout: "Making your game took too long and was stopped. Try again: the same idea often works the second time.",
  model: "The service that writes the game did not answer properly. Try again in a few minutes.",
  unproven: "We wrote a game from your idea, but our playtests could not finish it, so we did not keep it. Try again, or make the idea a little simpler.",
  engine: "Our own test player stopped working while it checked your game, so we could not find out whether it can be finished. The fault is ours. Try the same idea again later.",
  storage: "Your game was made but could not be saved. Try again in a few minutes.",
  internal: "Something went wrong on our side while making your game. Try again with the same idea or a new one.",
};

const CODE_LINES: Record<string, string> = {
  "choice.decides_nothing": "The game's final choice did not change how it ends, and we could not repair it. Try again, or ask for a different ending.",
};

export function failureLine(job: Pick<Job, "status" | "failure" | "error">): string | undefined {
  if (job.status !== "failed") return undefined;
  if (job.failure?.told && job.error?.trim()) return job.error;
  const code = job.failure?.codes?.find((c) => CODE_LINES[c]);
  if (code) return CODE_LINES[code];
  const kind = job.failure?.kind;
  return (kind && LINES[kind]) || job.error;
}
