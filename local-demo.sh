#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ANVIL_PORT="${ANVIL_PORT:-8545}"
WEB_PORT="${PORT:-4173}"
RPC_URL="http://127.0.0.1:${ANVIL_PORT}"
WEB_ORIGIN="http://127.0.0.1:${WEB_PORT}"
DEPLOYMENT_FILE="$ROOT/contracts/deployments/anvil.json"
FORGE_BIN="${FORGE_BIN:-forge}"
ANVIL_BIN="${ANVIL_BIN:-anvil}"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to serve the demo." >&2
  exit 1
fi

if ! command -v "$FORGE_BIN" >/dev/null 2>&1 && [ -x "$HOME/.foundry/bin/forge" ]; then
  FORGE_BIN="$HOME/.foundry/bin/forge"
fi
if ! command -v "$ANVIL_BIN" >/dev/null 2>&1 && [ -x "$HOME/.foundry/bin/anvil" ]; then
  ANVIL_BIN="$HOME/.foundry/bin/anvil"
fi
if ! command -v "$FORGE_BIN" >/dev/null 2>&1; then
  echo "Forge not found. Add ~/.foundry/bin to PATH or set FORGE_BIN." >&2
  exit 1
fi
if ! command -v "$ANVIL_BIN" >/dev/null 2>&1; then
  echo "Anvil not found. Add ~/.foundry/bin to PATH or set ANVIL_BIN." >&2
  exit 1
fi
if [ ! -d "$ROOT/contracts/lib/openzeppelin-contracts/contracts" ]; then
  echo "OpenZeppelin dependency is missing. Run:" >&2
  echo "  (cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)" >&2
  exit 1
fi

ANVIL_PID=""
cleanup() {
  if [ -n "$ANVIL_PID" ]; then
    kill "$ANVIL_PID" 2>/dev/null || true
    wait "$ANVIL_PID" 2>/dev/null || true
  fi
  rm -f "$DEPLOYMENT_FILE"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

rm -f "$DEPLOYMENT_FILE"
"$ANVIL_BIN" --host 127.0.0.1 --port "$ANVIL_PORT" --chain-id 31337 --accounts 10 \
  --allow-origin "$WEB_ORIGIN" >/dev/null 2>&1 &
ANVIL_PID=$!

ANVIL_ACCOUNT=""
attempt=0
while [ "$attempt" -lt 40 ]; do
  if ! kill -0 "$ANVIL_PID" 2>/dev/null; then
    echo "Anvil stopped before its RPC endpoint became ready." >&2
    exit 1
  fi
  ANVIL_ACCOUNT=$(python3 -c '
import json, sys, urllib.request
request = urllib.request.Request(sys.argv[1], data=b"{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_accounts\",\"params\":[]}", headers={"content-type":"application/json"})
try:
    accounts = json.load(urllib.request.urlopen(request, timeout=1))["result"]
    print(accounts[0] if accounts else "")
except Exception:
    pass
' "$RPC_URL" 2>/dev/null || true)
  if [ -n "$ANVIL_ACCOUNT" ]; then
    break
  fi
  attempt=$((attempt + 1))
  sleep 0.25
done

if [ -z "$ANVIL_ACCOUNT" ]; then
  echo "Could not connect to Anvil at $RPC_URL" >&2
  exit 1
fi

echo "Deploying NusaVault to local Anvil (chain 31337)..."
(cd "$ROOT/contracts" && ANVIL_ACCOUNT="$ANVIL_ACCOUNT" ANVIL_RPC_URL="$RPC_URL" \
  "$FORGE_BIN" script script/DeployAnvil.s.sol:DeployAnvil --rpc-url "$RPC_URL" \
  --unlocked --sender "$ANVIL_ACCOUNT" --broadcast)

echo "NusaVault local contracts: $ROOT/contracts/deployments/anvil.json"
echo "Dashboard connected to Anvil: $WEB_ORIGIN"
echo "Press Ctrl+C to stop the dashboard and local chain."
cd "$ROOT"
python3 -m http.server "$WEB_PORT" --bind 127.0.0.1
