#!/bin/bash
# Play every fixture and sample spec across seeds with the mid-skill bot; one line per run.
#   bash packages/worldgen/scripts/bots.sh [seed ...]
cd "$(dirname "$0")/../../verify" || exit 1
seeds=${*:-"1 2 7 42 1234"}
for g in side_emberwake top_lanternfox ../pipeline/examples/boss_rush_four_seasons/bundle.json ../pipeline/examples/cozy_mole_post_office/bundle.json ../pipeline/examples/metroidvania_clockwork_city/bundle.json; do
  for s in $seeds; do
    line=$(timeout 300 npx tsx scripts/playtest.ts "$g" --seed "$s" 2>&1 | grep -m1 -E "WON|LOST|STUCK|TIMEOUT|stuck|seed $s")
    echo "$(basename "$(dirname "$g")")/$(basename "$g") seed $s: $line"
  done
done
