#!/usr/bin/env bash
# Play a full boss fight on a local Gno chain (gnodev), with the house bot
# playing the boss. Uses throwaway local keys; nothing touches Onyx.
#
# Usage: scripts/local-boss-fight.sh [stage] [player move]
#   e.g. scripts/local-boss-fight.sh rusty punch
set -euo pipefail

STAGE="${1:-rusty}"
MOVE="${2:-punch}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REALM="gno.land/r/g163c3f80xdvfdxu6vzzx94hxrs42jesd4md8wnd/tavernbrawl/v2"
REMOTE="127.0.0.1:26657"
KEYS="$(mktemp -d)"
PASS="local-only"
# Never send local chain traffic through an HTTP proxy.
export NO_PROXY="127.0.0.1,localhost${NO_PROXY:+,$NO_PROXY}" no_proxy="127.0.0.1,localhost${no_proxy:+,$no_proxy}"

# Gno's public dev account test1 deploys the packages in gnodev, so it is the
# realm's admin and house. A fresh "alice" key is the player.
T1="source bonus chronic canvas draft south burst lottery vacant surface solve popular case indicate oppose farm nothing bullet exhibit title speed wink action roast"
printf '%s\n%s\n%s\n' "$T1" "$PASS" "$PASS" | gnokey add test1 --recover --insecure-password-stdin -home "$KEYS" >/dev/null 2>&1
printf '%s\n%s\n' "$PASS" "$PASS" | gnokey add alice --insecure-password-stdin -home "$KEYS" >/dev/null 2>&1
ALICE="$(gnokey list -home "$KEYS" | sed -n 's/.*alice (local) - addr: \(g1[a-z0-9]*\).*/\1/p')"
HOUSE="g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5"

if curl -sf --noproxy "*" -m 1 "http://$REMOTE/status" >/dev/null; then
  echo "Something is already running on $REMOTE. Stop it first (e.g. pkill -x gnodev)." >&2
  exit 1
fi

echo "Starting a local chain…"
(cd "$ROOT/gno" && exec gnodev local -no-web -add-account "$ALICE=1000000000ugnot" ./p/brawlrules ./r/tavernbrawl >"$KEYS/gnodev.log" 2>&1) &
DEV=$!
trap 'kill $DEV 2>/dev/null; wait $DEV 2>/dev/null; rm -rf "$KEYS"' EXIT
for _ in $(seq 1 90); do curl -sf --noproxy "*" -m 1 "http://$REMOTE/status" >/dev/null && break; sleep 1; done

alice() {
  printf '%s\n' "$PASS" | gnokey maketx call -pkgpath "$REALM" -func "$1" "${@:2}" \
    -gas-fee 1000000ugnot -gas-wanted 20000000 -broadcast -chainid dev -remote "$REMOTE" \
    -insecure-password-stdin -home "$KEYS" alice >/dev/null 2>"$KEYS/last-error" || { cat "$KEYS/last-error"; exit 1; }
}
bot() {
  HOUSE_KEY=test1 HOUSE_ADDRESS="$HOUSE" HOUSE_PASSWORD="$PASS" GNOKEY_HOME="$KEYS" \
  GNO_REMOTE="$REMOTE" GNO_CHAIN_ID=dev REALM="$REALM" SALT_FILE="$KEYS/salts.json" \
    node "$ROOT/house-bot/bot.mjs" --once
}
fight() {
  gnokey query vm/qeval -data "$REALM.FightJSON($1)" -remote "$REMOTE" \
    2>/dev/null | sed -n 's/^data: ("\(.*\)" string)$/\1/p' | sed 's/\\"/"/g'
}
field() { sed -n "s/.*\"$1\":\([^,}]*\).*/\1/p" | tr -d '"'; }

alice StartBoss -args "$STAGE"
ID=1
echo "Fight #$ID: alice vs the $STAGE boss. Alice plays $MOVE every round."
for round in $(seq 1 40); do
  bot                               # the house seals the boss's move
  [ "$(fight $ID | field phase)" = "done" ] && break
  alice Play -args "$ID" -args "$MOVE"
  bot                               # the house opens its seal; the round resolves
  F="$(fight $ID)"
  echo "  round $round: alice $(echo "$F" | field hpA) HP, boss $(echo "$F" | field hpB) HP"
  [ "$(echo "$F" | field phase)" = "done" ] && break
done
F="$(fight $ID)"
case "$(echo "$F" | field winner)" in
  0) echo "Alice wins ($(echo "$F" | field reason))." ;;
  1) echo "The boss wins ($(echo "$F" | field reason))." ;;
  *) echo "Draw or unfinished: $(echo "$F" | field reason)" ;;
esac
