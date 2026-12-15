#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
FORGE_BIN="${FORGE_BIN:-forge}"
SLITHER_BIN="${SLITHER_BIN:-slither}"

if ! command -v "$FORGE_BIN" >/dev/null 2>&1; then
  echo "Forge not found. Install Foundry or set FORGE_BIN." >&2
  exit 1
fi
if ! command -v "$SLITHER_BIN" >/dev/null 2>&1; then
  echo "Slither not found. Install slither-analyzer==0.11.6 or set SLITHER_BIN." >&2
  exit 1
fi
SLITHER_VERSION=$("$SLITHER_BIN" --version)
case "$SLITHER_VERSION" in
  *0.11.6*) ;;
  *) echo "Slither 0.11.6 is required; found: $SLITHER_VERSION" >&2; exit 1 ;;
esac

cd "$ROOT"
"$FORGE_BIN" fmt --check
"$FORGE_BIN" build
"$FORGE_BIN" lint --severity high med
"$SLITHER_BIN" . --exclude-dependencies --fail-high
