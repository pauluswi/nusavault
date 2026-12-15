#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ANVIL_PORT="${ANVIL_PORT:-8545}"
WEB_PORT="${PORT:-4173}"
BACKEND_PORT="${NUSAVAULT_API_PORT:-8080}"
RPC_URL="http://127.0.0.1:${ANVIL_PORT}"
WEB_ORIGIN="http://127.0.0.1:${WEB_PORT}"
DEPLOYMENT_FILE="$ROOT/contracts/deployments/anvil.json"
FORGE_BIN="${FORGE_BIN:-forge}"
ANVIL_BIN="${ANVIL_BIN:-anvil}"
MVN_BIN="${MVN_BIN:-mvn}"
NPM_BIN="${NPM_BIN:-npm}"
START_BACKEND="${START_BACKEND:-0}"
FRONTEND_DEPLOYMENT_FILE="$ROOT/frontend/public/contracts/deployments/anvil.json"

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

if ! command -v "$NPM_BIN" >/dev/null 2>&1; then
  echo "npm is required for the React local dashboard. Install Node.js 20.19+ and npm." >&2
  exit 1
fi
if [ ! -x "$ROOT/frontend/node_modules/.bin/vite" ]; then
  echo "React frontend dependencies are not installed. Run: npm --prefix frontend install" >&2
  exit 1
fi

if [ "$START_BACKEND" = "1" ]; then
  if ! command -v "$MVN_BIN" >/dev/null 2>&1; then
    for candidate in "$HOME"/.m2/wrapper/dists/apache-maven-*-bin/*/apache-maven-*/bin/mvn; do
      if [ -x "$candidate" ]; then
        MVN_BIN="$candidate"
        break
      fi
    done
  fi
  if ! command -v "$MVN_BIN" >/dev/null 2>&1 && [ ! -x "$MVN_BIN" ]; then
    echo "Maven not found. Install Maven, add it to PATH, or set MVN_BIN." >&2
    exit 1
  fi
  if ! command -v java >/dev/null 2>&1; then
    echo "Java 21 or newer is required to start the backend." >&2
    exit 1
  fi
fi

ANVIL_PID=""
BACKEND_PID=""
WEB_PID=""
cleanup() {
  if [ -n "$WEB_PID" ]; then
    kill "$WEB_PID" 2>/dev/null || true
    wait "$WEB_PID" 2>/dev/null || true
  fi
  if [ -n "$BACKEND_PID" ]; then
    kill "$BACKEND_PID" 2>/dev/null || true
    wait "$BACKEND_PID" 2>/dev/null || true
  fi
  if [ -n "$ANVIL_PID" ]; then
    kill "$ANVIL_PID" 2>/dev/null || true
    wait "$ANVIL_PID" 2>/dev/null || true
  fi
  rm -f "$DEPLOYMENT_FILE"
  rm -f "$FRONTEND_DEPLOYMENT_FILE"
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
  NUSAVAULT_API_URL="http://127.0.0.1:$BACKEND_PORT" \
  "$FORGE_BIN" script script/DeployAnvil.s.sol:DeployAnvil --rpc-url "$RPC_URL" \
  --unlocked --sender "$ANVIL_ACCOUNT" --broadcast)

echo "Validating generated deployment addresses and local RPC..."
python3 "$ROOT/scripts/validate-anvil-deployment.py" "$DEPLOYMENT_FILE"

mkdir -p "$(dirname "$FRONTEND_DEPLOYMENT_FILE")"
cp "$DEPLOYMENT_FILE" "$FRONTEND_DEPLOYMENT_FILE"

if [ "$START_BACKEND" = "1" ]; then
  echo "Starting the in-memory backend and Anvil event indexer on port $BACKEND_PORT..."
  (cd "$ROOT" && NUSAVAULT_ANVIL_INDEXER_ENABLED=true \
    NUSAVAULT_API_PORT="$BACKEND_PORT" \
    NUSAVAULT_DEPLOYMENT_FILE="$DEPLOYMENT_FILE" \
    NUSAVAULT_CORS_ORIGINS="$WEB_ORIGIN,http://localhost:$WEB_PORT" \
    "$MVN_BIN" --batch-mode --no-transfer-progress -f backend/pom.xml spring-boot:run) &
  BACKEND_PID=$!
  attempt=0
  while [ "$attempt" -lt 80 ]; do
    if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
      echo "Backend stopped before its API became ready." >&2
      exit 1
    fi
    if python3 -c '
import json, sys, urllib.request
try:
    result = json.load(urllib.request.urlopen(sys.argv[1], timeout=1))
    sys.exit(0 if result.get("state") in {"WAITING_FOR_DEPLOYMENT", "SYNCING", "CONNECTED", "RETRYING"} else 1)
except Exception:
    sys.exit(1)
' "http://127.0.0.1:$BACKEND_PORT/api/v1/indexer/status" 2>/dev/null; then
      break
    fi
    attempt=$((attempt + 1))
    sleep 0.25
  done
  if [ "$attempt" -ge 80 ]; then
    echo "Backend API did not become ready at http://127.0.0.1:$BACKEND_PORT" >&2
    exit 1
  fi
  echo "Backend event indexer: http://127.0.0.1:$BACKEND_PORT/api/v1/indexer/status"
fi

echo "NusaVault local contracts: $ROOT/contracts/deployments/anvil.json"
echo "Dashboard connected to Anvil: $WEB_ORIGIN"
echo "Press Ctrl+C to stop the dashboard and local chain."
cd "$ROOT"
("$NPM_BIN" --prefix "$ROOT/frontend" run dev -- --port "$WEB_PORT" --strictPort) &
WEB_PID=$!
attempt=0
while [ "$attempt" -lt 40 ]; do
  if ! kill -0 "$WEB_PID" 2>/dev/null; then
    echo "React dashboard stopped before its web server became ready." >&2
    exit 1
  fi
  if python3 -c '
import sys, urllib.request
try:
    response = urllib.request.urlopen(sys.argv[1], timeout=1)
    sys.exit(0 if response.status == 200 else 1)
except Exception:
    sys.exit(1)
' "$WEB_ORIGIN" 2>/dev/null; then
    break
  fi
  attempt=$((attempt + 1))
  sleep 0.25
done
if [ "$attempt" -ge 40 ]; then
  echo "React dashboard did not become ready at $WEB_ORIGIN" >&2
  exit 1
fi
wait "$WEB_PID"
