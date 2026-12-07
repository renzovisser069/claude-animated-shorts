#!/bin/bash
# cost.sh - what did making this cost? Vendored from ruflo's cost-tracker (MIT, github.com/ruvnet/ruflo): reads the
# local Claude Code logs only, sends nothing anywhere, prices at list price (an estimate, not the bill).
#   cost.sh start <short dir>    mark the start of a short (writes build/cost_start.txt)
#   cost.sh short <short dir>    cost since that mark (the price of this short so far)
#   cost.sh session              per-message breakdown of the current session (top 12 most expensive)
#   cost.sh advise               optimisation findings (context size per turn, cache discipline, ...)
#   cost.sh all [7d]             ledger over all sessions
D=$(cd "$(dirname "$0")/ruflo-cost-tracker/scripts" && pwd)
case "$1" in
  start) mkdir -p "$2/build" && date -u +%Y-%m-%dT%H:%M:%SZ > "$2/build/cost_start.txt" && echo "cost tracking from $(cat $2/build/cost_start.txt)";;
  short) node $D/ledger.mjs --since all --from "$(cat $2/build/cost_start.txt)" --to "$(date -u +%Y-%m-%dT%H:%M:%SZ)";;
  session) node $D/session.mjs --top ${2:-12};;
  advise) node $D/advise.mjs --since ${2:-30d};;
  all) node $D/ledger.mjs --since ${2:-7d};;
  *) sed -n '2,9p' "$0";;
esac
