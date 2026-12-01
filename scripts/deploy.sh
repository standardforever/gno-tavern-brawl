#!/usr/bin/env bash
# Publish Tavern Brawl to the Gno.land Onyx testnet.
# Usage: scripts/deploy.sh <gnokey key name>
# The packages are published under the address in their gnomod.toml files,
# so the key must belong to that address.
set -euo pipefail

KEY="${1:?give your gnokey key name, e.g. tavernkeeper}"
CHAIN="onyx-1"
RPC="https://rpc.onyx.testnets.gno.land:443"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

modpath() { sed -n 's/^module = "\(.*\)"/\1/p' "$1/gnomod.toml"; }
RULES_DIR="$ROOT/gno/p/brawlrules"
REALM_DIR="$ROOT/gno/r/tavernbrawl"
RULES_PATH="$(modpath "$RULES_DIR")"
REALM_PATH="$(modpath "$REALM_DIR")"

echo "Testing first…"
"$ROOT/scripts/test.sh"

# Is this package already on the chain? (Published packages can't be replaced;
# a new version gets a new path, e.g. v1.)
exists() {
  gnokey query vm/qfile -data "$1" -remote "$RPC" 2>/dev/null | grep -q "gnomod.toml"
}

publish() {
  if exists "$1"; then
    echo "Already on Onyx, skipping: $1"
    return
  fi
  echo "Publishing $1 …"
  gnokey maketx addpkg \
    -pkgpath "$1" -pkgdir "$2" \
    -gas-fee 200000ugnot -gas-wanted 100000000 \
    -broadcast -chainid "$CHAIN" -remote "$RPC" "$KEY"
}

publish "$RULES_PATH" "$RULES_DIR"
publish "$REALM_PATH" "$REALM_DIR"

echo
echo "Done. New packages on Onyx can wait for an approval check before they go live."
echo "Game page: https://onyx.testnets.gno.land/${REALM_PATH#gno.land/}"
