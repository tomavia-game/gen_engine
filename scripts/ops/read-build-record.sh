#!/usr/bin/env bash
# Turns the "R: " lines the logs-request workflow printed for a job's build record back into JSON.
#
#   gh api repos/{owner}/{repo}/actions/jobs/<job id>/logs > run.log
#   scripts/ops/read-build-record.sh run.log > record.json
#
# A record holds a creator's game as written. Keep it out of the repository (write it to a scratch
# folder or to study-runs/, which git ignores) and delete it when the fault is understood.
set -euo pipefail
[ $# -eq 1 ] && [ -f "$1" ] || { echo "usage: $0 <log file from the logs-request run>" >&2; exit 2; }
lines=$(grep -c ' R: [A-Za-z0-9+/=]*$' "$1" || true)
[ "$lines" -gt 0 ] || { echo "no build record lines in $1 (was \"record\" in the request, and was a record stored?)" >&2; exit 1; }
grep -o ' R: [A-Za-z0-9+/=]*$' "$1" | cut -c5- | base64 -d | gunzip
