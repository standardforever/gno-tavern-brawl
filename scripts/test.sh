#!/usr/bin/env bash
# Run the Gno tests and linter for Tavern Brawl.
# Usage: scripts/test.sh [-v]
set -euo pipefail
cd "$(dirname "$0")/../gno"
echo "== rules package"
gno test ${1:-} ./p/brawlrules/
echo "== realm"
gno test ${1:-} ./r/tavernbrawl/
echo "== lint"
gno lint ./p/brawlrules/ ./r/tavernbrawl/
echo "All good."
