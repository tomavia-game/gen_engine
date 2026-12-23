# What the blind judges saw and said

- `packets/<suite>/<item>-r<rep>/`: the brief exactly as the model received it (`brief.md`) and each model's output under a letter. Letters are shuffled per folder. `rubric.md` is the judges' whole instruction. A sheet folder of the image suite also holds `refs.md`: the paths of three library pictures of the same kind (the files at 20%, 50% and 80% of that kind's assets sorted by id in `library/manifest.json`), which the judge opens in `library/` as style references.
- `keys/<suite>.json`: which letter was which run. Judges never see this: a key is committed only after that round's answers are in.
- `answers/<suite>/<date>/judge-<n>-r<rep>.json`: one judge's scores and one-line notes for one repetition, as written. Every picture has two judges. A dated folder is one round of judging; the packets and the key are those of the newest round.

A judge is a Claude session of its own that is given one repetition's folders and the rubric. Packets are rebuilt by `pnpm --filter @gen/evals judge pack <suite>`; scores are folded into the run files by `judge merge <suite> <answer files>`. How to run a round: `packages/evals/README.md`, "Judged columns".
