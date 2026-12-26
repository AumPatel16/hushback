#!/bin/sh
# Runs one test for each player count at the same time.  usage: sh tests/par.sh sim|strategies|fuzz [games]
cd "$(dirname "$0")/.." || exit 1
T=$(mktemp -d); [ "$1" = strategies ] && L="4 6 8" || L="4 5 6 7 8"
for n in $L; do sh tests/run.sh "$1" "${2:-2000}" $n > "$T/$n" 2>&1 & done; wait
for n in $L; do cat "$T/$n"; done; rm -r "$T"
