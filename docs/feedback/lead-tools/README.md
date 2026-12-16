# The lead's scratch tools

Copies of the scripts the lead ran from its scratch folder during Milestone 2, kept at the pause of 2026-12-14. Paths to the scratch folder are replaced by `/path/to/scratch`; set them before use. They are reference copies, not maintained code.

- `stack-merge.sh <worktree> <sha> [keep-evals]`: merge a stream's tip into the integration worktree (refuses a dirty tree).
- `chk-f.sh <sha>`: install, typecheck, whole suite, then the open-world acceptance run, with a status file.
- `gate-f.sh <sha>`: the replay gate over the stored games and the compare against a kept table in `docs/feedback/replay/`.
- `flows3-run.sh <sha> <tag> <flow>...`: the eight browser flows (gallery, revise, evals, state, telemetry, difficulty, model, controls).
- `reverify-from.mts <repo root> <bundle or result>...`: runs verify on stored games and prints each playtest with where it started, the balance and the blocking issues. `reverify-run.mts`, `reverify-diff.mts`: the published-games check.
- `bis.sh <sha>...`, `try.sh <sha> <tag> <sed expression>`: verify two stored games per commit, or with one tuning constant changed.
- `one-replay.sh`, `live-replay.sh`, `hero-look.mjs`: single replays and the hero picture check.
