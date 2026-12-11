#!/bin/sh
set -eu

PORT="${PORT:-4173}"
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to serve the demo." >&2
  exit 1
fi

echo "NusaVault demo: http://localhost:${PORT}"
echo "Press Ctrl+C to stop."
cd "$ROOT"
exec python3 -m http.server "$PORT"
