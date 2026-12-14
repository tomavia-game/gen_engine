#!/usr/bin/env python3
"""Was anything lost in a merge?

For a merged tree and the tips that were merged into it: every line a tip's own commits added, that the
tip still holds, and that the merged tree lacks. A conflict settled the wrong way, or a clean merge that
dropped one side's change, shows up here as a missing line; a line the same stream changed again later
shows up too, so every hit is read (`git log <merge>..<merged> -- <file>` names the commit that changed
it) before it is called a loss. Documents, JSON, tables and images are skipped; a line counts when it has
24 characters or more.

  scripts/lost-lines.py <repo> <merged sha> --since <base ref>         every merge on the first-parent
                                                                       chain of <merged sha> after <base ref>
  scripts/lost-lines.py <repo> <merged sha> <name>=<base>..<tip> ...   named ranges (base: the branch the tip
                                                                       was merged into, just before the merge)

Used by the lead before a release push (docs/FEEDBACK.md, 2026-12-14): 24 merges, no loss.
"""
import subprocess, sys, re, collections
repo, merged = sys.argv[1], sys.argv[2]
def git(*a):
    return subprocess.run(["git", "-C", repo, *a], capture_output=True, text=True, errors="replace").stdout
def show(sha, path):
    r = subprocess.run(["git", "-C", repo, "show", f"{sha}:{path}"], capture_output=True, text=True, errors="replace")
    return r.stdout if r.returncode == 0 else None
skip = re.compile(r"^(docs/|evals/|library/|telemetry/|.*\.(json|tsv|md|webp|png|snap)$)")
specs = sys.argv[3:]
if specs[:1] == ["--since"]:
    specs = []
    for m in git("rev-list", "--first-parent", "--merges", f"{sys.argv[4]}..{merged}").split():
        subj = re.sub(r"[ =]", "_", git("log", "-1", "--format=%s", m).strip())[:40]
        specs.append(f"{subj}={git('rev-parse', '--short=8', m + '^1').strip()}..{git('rev-parse', '--short=8', m + '^2').strip()}")
for spec in specs:
    name, rng = spec.split("=")
    base, tip = rng.split("..")
    commits = git("log", "--no-merges", "--format=%H", f"{base}..{tip}").split()
    added = collections.defaultdict(list)
    for c in commits:
        out = git("show", "--format=", "--unified=0", c)
        path = None
        for line in out.splitlines():
            if line.startswith("+++ b/"):
                path = line[6:]
            elif line.startswith("+++ "):
                path = None
            elif line.startswith("+") and not line.startswith("+++") and path and not skip.match(path):
                t = line[1:].strip()
                if len(t) >= 24:
                    added[path].append(t)
    lost = collections.defaultdict(list)
    for path, lines in added.items():
        tipv = show(tip, path)
        if tipv is None:
            continue
        tipset = set(l.strip() for l in tipv.splitlines())
        mv = show(merged, path)
        mset = set(l.strip() for l in mv.splitlines()) if mv is not None else set()
        seen = set()
        for t in lines:
            if t in seen: continue
            seen.add(t)
            if t in tipset and t not in mset:
                lost[path].append(t)
        if mv is None and any(t in tipset for t in lines):
            lost[path].insert(0, "<<file missing in the merged tree>>")
    n = sum(len(v) for v in lost.values())
    print(f"== {name}: {len(commits)} own commits, {len(added)} code files touched, {n} lines of its tip not in {merged[:8]} ({len(lost)} files)")
    for path, ls in sorted(lost.items()):
        print(f"  {path}: {len(ls)}")
        for t in ls[:6]:
            print(f"      {t[:170]}")
