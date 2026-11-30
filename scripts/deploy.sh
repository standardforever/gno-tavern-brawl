#!/usr/bin/env bash
# Deploy Tavern Brawl to the Gno.land Onyx testnet.
# Usage: scripts/deploy.sh <your g1 address> <gnokey key name>
set -euo pipefail

ADDR="${1:?give your g1 address}"
KEY="${2:?give your gnokey key name}"
CHAIN="onyx-1"
RPC="https://rpc.onyx.testnets.gno.land:443"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD="$(mktemp -d)"

# Copy the packages and put your address into every path.
cp -r "$ROOT/gno/p" "$ROOT/gno/r" "$BUILD/"
grep -rl "YOUR_ADDRESS" "$BUILD" | xargs sed -i.bak "s/YOUR_ADDRESS/$ADDR/g"
find "$BUILD" -name "*.bak" -delete

echo "Testing…"
(cd "$BUILD/p/brawlrules" && gno test .)

echo "Publishing the rules package…"
gnokey maketx addpkg \
  -pkgpath "gno.land/p/$ADDR/brawlrules/v0" \
  -pkgdir "$BUILD/p/brawlrules" \
  -gas-fee 1000000ugnot -gas-wanted 20000000 \
  -broadcast -chainid "$CHAIN" -remote "$RPC" "$KEY"

echo "Publishing the realm…"
gnokey maketx addpkg \
  -pkgpath "gno.land/r/$ADDR/tavernbrawl/v0" \
  -pkgdir "$BUILD/r/tavernbrawl" \
  -gas-fee 1000000ugnot -gas-wanted 40000000 \
  -broadcast -chainid "$CHAIN" -remote "$RPC" "$KEY"

echo "Done. Open: https://onyx.testnets.gno.land/r/$ADDR/tavernbrawl/v0"
