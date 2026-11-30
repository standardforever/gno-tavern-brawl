#!/usr/bin/env bash
# Run the Gno tests and linter for Tavern Brawl.
# The package paths contain YOUR_ADDRESS, which Gno rejects, so the tests run
# on a temporary copy with a valid test address put in.
# Usage: scripts/test.sh [-v]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TEST_ADDR="g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" # Gno's standard test1 address
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

cp -r "$ROOT/gno/." "$WORK/"
grep -rl "YOUR_ADDRESS" "$WORK" | xargs sed -i.bak "s/YOUR_ADDRESS/$TEST_ADDR/g"
find "$WORK" -name "*.bak" -delete

cd "$WORK"
echo "== rules package"
gno test ${1:-} ./p/brawlrules/
echo "== realm"
gno test ${1:-} ./r/tavernbrawl/
echo "== lint"
gno lint ./p/brawlrules/ ./r/tavernbrawl/
echo "All good."
