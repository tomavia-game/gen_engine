# What the blind judges saw and said

- `packets/<suite>/<item>-r<rep>/`: the brief exactly as the model received it (`brief.md`) and each model's output under a letter. Letters are shuffled per folder. `rubric.md` is the judges' whole instruction.
- `keys/<suite>.json`: which letter was which run. Judges never see this.
- `answers/<suite>/`: every judge's scores and one-line notes, as written.

The style references the image judges also saw (three library pictures of the same kind per sheet brief, the files at 20%, 50% and 80% of that kind's assets sorted by id in `library/manifest.json`) are not copied here; they are in `library/`. Packets are rebuilt by `pnpm --filter @gen/evals judge pack <suite>`; scores are folded into the run files by `judge merge`.
