# NusaVault

[![CI](https://github.com/pauluswi/nusavault/actions/workflows/ci.yml/badge.svg)](https://github.com/pauluswi/nusavault/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity&logoColor=white)
![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)

## Introduction

NusaVault is an educational Web3 portfolio project that demonstrates a tokenized vault built around the ERC-4626 standard. It brings together Solidity contracts, a React dashboard, and an optional Spring Boot API to show how deposits become vault shares, how vault assets can move through a strategy, and how contract events can become searchable operational data.

The project offers two local experiences: a quick in-memory preview with `demo.sh`, and a React dashboard connected to a locally deployed Solidity vault on Anvil with `local-demo.sh`. The optional backend indexes Anvil events into memory and provides metrics, health, indexer status, and audit-fingerprint verification. MockUSDC, simulated yield, and local chain state are for demonstration only; the project does not connect to Sepolia, manage real assets, or claim to be audited or production-ready. See the [requirements](docs/REQUIREMENT.md) and [architecture notes](docs/arc42.md) for the broader product direction.

## Business Objective

NusaVault's objective is to demonstrate and develop practical engineering capability across a complete, locally runnable Web3 application. The project aims to:

- Model ERC-4626 deposits, withdrawals, share accounting, strategy allocation, and role-gated operational controls.
- Connect a web dashboard to Solidity contracts and show how wallet actions produce receipts and indexed events.
- Demonstrate backend event ingestion, in-memory projections, operational metrics, health reporting, and audit checks.
- Provide a no-blockchain mock preview so the product flow can be explored quickly without external services.
- Establish a documented foundation for future production-oriented work while making the current demo's boundaries explicit.

## Benefits

- **Easy to explore:** `demo.sh` starts a browser-only simulation without Foundry, Node.js, Docker, a wallet extension, or a database.
- **Two learning paths:** compare in-memory mock behavior with real local contract calls through Anvil.
- **End-to-end visibility:** follow a transaction from dashboard action to chain receipt, backend indexing, metrics, and audit fingerprint.
- **Practical engineering scope:** see Solidity and Foundry, React and TypeScript, Wagmi/Viem, Spring Boot, API integration, CI, static analysis, and a security review checklist in one repository.
- **Safe local experimentation:** test tokens, strategy yield, and local chain state are disposable and have no value outside the demo.

## Contents

1. [Quick run](#quick-run)
2. [Demo features and walkthrough](#demo-features-and-walkthrough)
3. [Troubleshooting](#troubleshooting-local-demosh)
4. [Architecture](#architecture)
5. [Project structure and CI](#project-structure)
6. [Design decisions and demo limitations](#design-decisions-and-demo-limitations)
7. [Contract static analysis and security review](#contract-static-analysis-and-security-review)
8. [Roadmap](#roadmap-toward-the-documented-architecture)

## Quick run

Choose **one** launcher. You do not need to run both.

### `demo.sh`: quick in-memory preview

Use `demo.sh` when you want to explore the dashboard without setting up blockchain tools. It serves the static page with Python 3; balances and actions are simulated in the browser. It does not start Anvil or deploy contracts.

```sh
./demo.sh
```

Open the URL printed by the script (usually <http://localhost:4173>). Stop the server with `Ctrl+C`.

In preview mode, wallet, token, chain, strategy, transaction indexer, and audit fingerprint state live in browser memory and reset on refresh. The optional local mode uses Anvil contracts and can start the in-memory Spring Boot event indexer. No Docker, persistent database, wallet extension, or real funds are involved.

### `local-demo.sh`: dashboard connected to Solidity contracts

Use `local-demo.sh` when you want to exercise the Solidity vault on a local Anvil chain. It starts Anvil, deploys the contracts, validates the generated deployment configuration against the local RPC, and serves the React dashboard in one command. Install Node.js 20.19+ dependencies once, then install Foundry's pinned OpenZeppelin dependency:

```sh
npm --prefix frontend ci
(cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)
./local-demo.sh
```

Open the URL printed by the launcher (usually <http://127.0.0.1:4173>). Choose **Connect local account** for Anvil's unlocked development account, or **Connect browser wallet** to sign contract actions through an injected wallet configured for Anvil. Stop with `Ctrl+C`; Anvil and the generated address file are removed. If port 4173 is occupied, set `PORT` (the matching loopback CORS origin is configured automatically).

To also start the Spring Boot API and have it index the local vault events, use `START_BACKEND=1 ./local-demo.sh`. This optional mode requires Java 21+ and Maven; the default launcher remains Anvil plus the dashboard. The API is at <http://127.0.0.1:8080>, with `/api/v1/health` for backend health and `/api/v1/indexer/status` for indexer progress. The dashboard shows both statuses, including indexed block progress, retry information, and API availability. Its activity feed reads decoded vault events from `/api/v1/transactions`; without the API, it falls back to browser receipts. The backend uses in-memory storage and shuts down with the launcher. No Docker or PostgreSQL is used.

## Demo features and walkthrough

There are two ways to explore the dashboard:

- `./demo.sh` opens the no-build static mock preview. It needs only Python 3 and keeps account, balances, and activity in browser memory.
- `./local-demo.sh` opens the React dashboard. It shows **ANVIL READY** when the local deployment is detected, and offers both **Use mock preview** and Anvil connection controls. React mock state is also held in browser memory.

#### React dashboard preview

The screenshot below shows the React dashboard in mock preview with a sample deposit, strategy allocation, and simulated harvest. Values are illustrative and are not live on-chain data.

![NusaVault React dashboard showing mock vault metrics, strategy allocation, and recent activity.](frontend/docs/screenshots/dashboard-desktop.png)

### React mock preview walkthrough

Run `./local-demo.sh`, then select **Use mock preview**. This switches the React dashboard to its in-memory simulation while leaving the local Anvil node available for a later switch.

1. Select **Connect wallet** to use the fixed demo account.
2. Select **Get mock USDC** to add simulated USDC to the wallet. These values exist only in the browser.
3. Enter `100` and select **Deposit USDC**. The position, share count, and mock activity feed update without sending a blockchain transaction.
4. Try **Allocate**, **Harvest yield**, and the pause/play control to explore the strategy and governance interactions in simulation.
5. Refreshing the page resets mock balances and browser activity. Use `./demo.sh` if you want the separate static preview with no Node.js dependencies.

### End-to-end local Anvil walkthrough

Run `./local-demo.sh`, open the printed URL, and connect to the Solidity deployment. The launcher starts with a fresh local chain and seeds the deployer account with 100,000 MockUSDC.

1. Select **Connect local account**. The dashboard switches to **LOCAL ANVIL** and displays the deployer account. The optional **Connect browser wallet** control uses Wagmi and prompts the injected wallet to add or switch to Anvil.
2. Select **Mint test USDC**. This adds 2,500 MockUSDC to the account, for a wallet balance of 102,500 USDC.
3. Enter `100` and select **Deposit USDC**. The UI submits approval if needed, then deposits into the ERC-4626 vault. Expect a **$100.00 TVL**, **$100.00 position**, **100.00 nUSDC shares**, and 102,400 USDC in the wallet.
4. Select **Allocate**. Expect 72 USDC to move into the strategy; the vault TVL and position remain $100.00.
5. Select **Harvest yield**. The demo harvest adds 0.42 MockUSDC. Expect TVL and position to rise to $100.42.
6. Select the pause control. The deposit button becomes disabled with the “Vault deposits are paused” title. Select the control again to resume deposits.
7. Enter `10` and select **Withdraw**. Expect a $10.00 withdrawal, approximately 9.96 shares burned, a **$90.42 TVL**, a **$90.42 position**, and a 102,410 USDC wallet balance.
8. Check **Recent transactions**. Without the optional backend, the feed shows confirmed local receipts, including pause and resume, with Anvil transaction hashes.

The API-backed activity flow is enabled separately with `START_BACKEND=1 ./local-demo.sh`:

1. A successful UI transaction appears immediately as a **Confirmed** receipt while the backend poller catches up.
2. The dashboard polls the local API and replaces that receipt with its decoded **Indexed** event, keeping the same transaction hash.
3. The dashboard's **Backend API** card shows `UP` with the in-memory persistence profile, and **Anvil Event Indexer** shows its state, indexed block versus chain head, failure count, last successful poll, and any next retry. The health card refreshes every five seconds; indexer status follows the activity poll. An unavailable API or disabled/retrying indexer is shown explicitly. The activity panel also shows the indexer state and latest indexed block. Pause and resume appear as indexed vault events. The backend keeps its projection in memory, so its history resets when the launcher stops.

#### Backend health and indexer status walkthrough

With the backend-enabled launcher running, the two status cards appear near the top of the dashboard below the Anvil chain banner. A healthy run shows a green **Backend API · UP** card with `in-memory storage`, and a green **Anvil Event Indexer · CONNECTED** card with its indexed block, chain head, failure count, and last successful poll.

To see the unavailable state, stop the demo and run `./local-demo.sh` without `START_BACKEND=1`, or stop the API while leaving Anvil and the dashboard running. The cards turn red and show **UNAVAILABLE** with the API fetch error; the dashboard remains usable and its activity feed falls back to local receipts. Start `START_BACKEND=1 ./local-demo.sh` again for a clean healthy session. Select **Use mock preview** to hide the backend cards and use the in-memory wallet and vault actions independently of API availability.

#### Verify backend vault and user metrics

Start a fresh demo with `START_BACKEND=1 ./local-demo.sh`, connect the **local account**, and wait for **BACKEND INDEXED METRICS** to appear. The four cards in this section come from the API's indexed event projection; the main dashboard cards above continue to show live contract balances. The indexed section refreshes every five seconds, so allow a few seconds after each transaction for it to catch up.

1. Enter `100` and select **Deposit USDC**. Once indexed, expect **Total deposited $100.00**, **Total withdrawn $0.00**, **Your net asset flow $100.00**, and **Indexed events 1**. The connected wallet's user totals should show the same $100.00 net flow and 100.000000 nUSDC net shares.
2. Enter `25` and select **Withdraw**. After indexing, expect **Total deposited $100.00**, **Total withdrawn $25.00**, **Your net asset flow $75.00**, and **Indexed events 2**. The user totals should show $75.00 net flow and 75.000000 nUSDC net shares.
3. The API reports these event-derived flows in raw token units (`assetDecimals: 6`, `shareDecimals: 9`). They are not a replacement for live TVL or current wallet position: for example, strategy harvests can change on-chain value without changing deposit/withdrawal flow totals. In **Use mock preview**, API status and metrics panels are hidden, and the in-memory dashboard metrics continue to work as before.

The exact transaction hashes vary on each fresh deployment. The balances above assume the default fresh-chain seed and the listed actions in order. Stop the launcher with `Ctrl+C` when finished; Anvil state and its generated deployment file are removed.

Amounts are shown in USD for the mock USDC asset. Simulated yield is illustrative and is not a promise of return.

## Troubleshooting `local-demo.sh`

- **“npm not found” or Vite is missing:** Install Node.js 20.19+ and run `npm --prefix frontend ci` from the repository root.
- **“Forge not found” or “Anvil not found”:** Install Foundry and ensure `forge` and `anvil` are on `PATH`. The launcher also checks `~/.foundry/bin`; if your binaries are elsewhere, set `FORGE_BIN` and/or `ANVIL_BIN` to their executable paths.
- **OpenZeppelin dependency is missing:** From the repository root, run `(cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)`, then start the launcher again.
- **Anvil does not become ready / RPC connection fails:** The default RPC port is `8545`. If another process is using it, choose another port with `ANVIL_PORT=8546 ./local-demo.sh`. The launcher starts a fresh local chain; stop any conflicting local Anvil instance if you want to use the default port.
- **Dashboard port is already in use:** Choose a different web port, for example `PORT=4174 ./local-demo.sh`. Open the exact `127.0.0.1` URL printed by the launcher so the browser origin matches Anvil's local CORS setting.
- **Dashboard stays in demo mode or “Connect local account” is unavailable:** Confirm the launcher completed deployment and that `contracts/deployments/anvil.json` exists while it is running. Refresh the page at the printed URL. If you opened the page via another hostname or port, use the launcher's URL instead; the app only accepts the configured local Anvil endpoint.
- **Deployment validation fails:** Keep the deployment RPC and API URLs on loopback, make sure Anvil is using chain ID `31337`, and confirm the generated asset, vault, governance, and strategy addresses contain deployed code. The launcher validates these before copying the configuration to the frontend; restart `local-demo.sh` to create a fresh deployment.
- **A transaction fails or times out:** Make sure the launcher is still running and the dashboard is connected to the deployer's local account. Governance actions such as allocation, harvest, pause, and resume require that account. Restarting the launcher resets Anvil and redeploys a clean stack.
- **Optional backend does not start:** `START_BACKEND=1` requires Java 21+ and Maven. If API port `8080` is occupied, set `NUSAVAULT_API_PORT` to a free port. The backend poller also needs the deployment file created by the launcher.

#### End-to-end occupied-port recovery

If the default Anvil port (`8545`) or dashboard port (`4173`) is occupied, choose two unused ports and restart the launcher with both overrides. For example, from the repository root:

```sh
ANVIL_PORT=8546 PORT=4174 ./local-demo.sh
```

Wait for the launcher to report successful deployment and print `http://127.0.0.1:4174`. Open that exact URL. The dashboard should first show **ANVIL READY**; select **Connect local account** and confirm it changes to **LOCAL ANVIL**. These checks confirm the page is using the deployment on the alternate RPC port and that its browser origin matches Anvil's CORS setting.

You can also verify the generated config and chain from another terminal while the launcher is running:

```sh
python3 -c 'import json, urllib.request; d=json.load(urllib.request.urlopen("http://127.0.0.1:4174/contracts/deployments/anvil.json")); print("RPC:", d["rpcUrl"], "chain:", d["chainId"])'
curl -s -H 'content-type: application/json' \
  --data '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' \
  http://127.0.0.1:8546
```

Expect `RPC: http://127.0.0.1:8546 chain: 31337` and an RPC result of `0x7a69` (chain ID 31337). To confirm transactions work, mint test USDC, deposit `100`, and check for **$100.00 TVL** and **100.00 nUSDC shares**. Stop the launcher with `Ctrl+C`; it stops Anvil and removes the generated deployment config. If either alternate port is also occupied, repeat with different free values for both variables.

## Architecture

The diagram below shows the architecture that runs in this repository. The optional backend and its event projection use in-memory storage. Docker, PostgreSQL, and a public testnet are part of the documented future system, not required for this demo.

```mermaid
flowchart LR
    User["User"] --> Browser

    subgraph Browser["Browser"]
        React["React + TypeScript dashboard<br/>Vite"]
        Static["No-build mock preview<br/>demo.sh"]
        Mock["In-memory mock state"]
    end

    React -->|Mock preview| Mock
    Static --> Mock
    React -->|Viem reads and writes<br/>Wagmi wallet signing is optional| Anvil

    subgraph LocalServices["Optional local services"]
        API["Spring Boot API"]
        Projection["In-memory event projection"]
        API --> Projection
    end

    Anvil["Anvil · chain 31337"] --> Contracts["MockUSDC · ERC-4626 vault<br/>governance · simulated strategy"]
    API -->|Loopback JSON-RPC log polling| Anvil
    React -->|Poll indexer status and events| API
```

In the quick preview, dashboard actions update browser memory and do not create blockchain transactions. In the React local flow, the dashboard reads and writes the deployed Solidity contracts on Anvil; it can use Anvil's unlocked development account or an injected wallet through Wagmi. Anvil is the source of truth for token and vault balances.

When started with `START_BACKEND=1`, the Spring Boot poller reads Anvil logs over loopback JSON-RPC and records decoded events in its in-memory projection. The dashboard reads that projection through the transaction and indexer-status API endpoints. It shows a confirmed transaction receipt while the indexer catches up, then replaces it with the indexed event. Stopping the launcher clears Anvil, API, and browser-session state.

### Component and mock mapping

The documented production target is a hybrid system where users transact with an ERC-4626 vault through a wallet, and a Spring Boot backend indexes blockchain events into PostgreSQL for dashboard and audit queries. The full target architecture is documented in [`docs/arc42.md`](docs/arc42.md). The table maps those documented components to this local showcase.

| Documented system | Showcase implementation |
| --- | --- |
| React dashboard | `frontend/src/features/dashboard/DashboardPage.tsx` renders the dashboard; Vite serves the React app for local contract use. `demo.sh` keeps the separate no-build static preview. |
| Wallet | The static preview uses a fixed mock account. React local mode supports Anvil's unlocked dev account and Wagmi's injected browser wallet for signed transactions. |
| Ethereum Sepolia / local Anvil | Local mode runs Anvil on chain ID `31,337`. There is no Sepolia connection. Preview mode displays the same ID but stays in memory. |
| Mock USDC ERC-20 | `contracts/src/MockUSDC.sol` is a six-decimal test token in local mode. Preview mode keeps a separate in-memory faucet and balance. |
| NusaVault ERC-4626 contract | `contracts/src/NusaVault.sol` backs local-mode reads, deposits, and withdrawals. Preview mode uses separate JavaScript accounting. |
| Strategy adapter | `contracts/src/SimulatedStrategy.sol` holds MockUSDC and mints test tokens on authorized harvests. Preview mode simulates those values in memory. |
| Vault governance | `contracts/src/VaultGovernance.sol` role-gates local allocation, harvest, pause, and resume actions. Preview mode uses a local boolean flag. |
| Spring Boot API and blockchain integration | `backend/` exposes a local REST API and can poll the deployed local vault through loopback JSON-RPC when enabled. It currently uses Java's HTTP client rather than Web3j. |
| Event indexer and PostgreSQL | The optional local Anvil poller updates a retry-safe, reorg-aware in-memory projection, which the dashboard reads for its activity feed. No PostgreSQL adapter or remote-chain polling is included yet. |
| Audit service | The backend can fingerprint normalized indexed event records; the dashboard separately fingerprints its visible activity fields. Neither fingerprint proves chain inclusion; transaction hashes and contract logs remain the chain references. |

In preview mode, the browser owns all state. In local mode, Anvil owns token and vault state while the browser keeps connection state. When started with `START_BACKEND=1` (or its Anvil polling setting enabled), the separate Spring Boot process reads vault logs and updates its in-memory projection; the dashboard polls that API for indexed activity and falls back to recent browser receipts if the API is unavailable. Stopping either local process resets its in-memory state.

## Project structure

```text
nusavault/
├── .github/workflows/ci.yml # CI checks for the demo and each workspace
├── .gitignore               # Ignores generated tool and build output
├── README.md                # Quick run instructions, demo walkthrough, and architecture notes
├── demo.sh                  # Starts the local Python static file server
├── local-demo.sh            # Starts Anvil and UI; optionally starts the backend indexer
├── scripts/                 # Local helper scripts
│   └── validate-anvil-deployment.py # Checks generated deployment config and local RPC code
├── index.html               # No-build mock preview page
├── styles.css               # No-build preview styling
├── app.js                   # No-build preview simulation and local reads
├── nusavault.iml         # IntelliJ IDEA module metadata
├── contracts/            # Foundry vault, mock token, strategy, governance, deployment, and tests
│   ├── SECURITY_REVIEW.md # Manual contract review checklist and finding disposition
│   ├── security-check.sh  # Foundry lint/build and Slither static analysis gate
│   ├── script/DeployAnvil.s.sol # Deploys the local stack and writes its addresses
│   └── deployments/       # Generated Anvil address file (ignored by Git)
├── backend/                 # Spring Boot API and in-memory event projection
│   ├── pom.xml              # Java 21 / Spring Boot build and dependencies
│   ├── README.md            # Local API run instructions, routes, and event-batch format
│   └── src/main/
│       ├── java/com/nusavault/ # API, event projection, domain, memory store, and Anvil JSON-RPC poller
│       └── resources/application.yml # Loopback server and local CORS configuration
├── frontend/                # React + TypeScript + Wagmi/Viem dashboard
│   ├── package.json         # Vite scripts and frontend dependencies
│   └── src/                 # Dashboard, wallet config, contract and indexer services
└── docs/
    ├── REQUIREMENT.md    # Product scope, functional requirements, and acceptance criteria
    └── arc42.md          # Target architecture, components, runtime views, and decisions
```

`demo.sh` preserves the no-build `index.html` mock preview. `local-demo.sh` serves the React/TypeScript dashboard through Vite. The React workspace connects Wagmi and Viem to injected wallets and local Anvil contracts, while its optional activity feed reads the backend API. The `docs/` files describe the broader target system; Sepolia deployment and PostgreSQL persistence remain future work.

### CI checks

GitHub Actions runs independent, Docker-free checks for the browser demo, frontend workspace, Solidity contracts, and Spring Boot backend. The same checks can be run locally:

```sh
node --check app.js
sh -n demo.sh local-demo.sh
python3 -c 'compile(open("scripts/validate-anvil-deployment.py").read(), "scripts/validate-anvil-deployment.py", "exec")'
npm --prefix frontend run check
npm --prefix frontend run build
(cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)
(cd contracts && forge fmt --check && forge build && forge test)
mvn --batch-mode --no-transfer-progress -f backend/pom.xml verify
```

The backend Maven check compiles the Spring Boot API; the optional local poller reads Anvil logs and the static dashboard consumes its indexed transaction and status endpoints. The backend also accepts normalized event batches from a mock indexer client.

## Design decisions and demo limitations

### Design decisions

- **Keep the quick run dependency-free.** Use plain HTML, CSS, and JavaScript served by Python's built-in static server, so the demo needs no package install, build step, Docker, database, or blockchain node.
- **Keep the documented architecture as the product direction.** The showcase models the user-visible flow from wallet to vault to indexed activity. The Solidity contracts implement the local vault layer; the architecture docs remain the reference for the intended React, Spring Boot, Web3j, and PostgreSQL system.
- **Keep mock and local contract modes available.** The zero-setup preview keeps balances and actions in browser memory. The optional Anvil launcher deploys local contracts and the dashboard reads and writes contract state through loopback JSON-RPC using Anvil's unlocked account.
- **Demonstrate the core vault concepts in two runnable forms.** The browser uses lightweight JavaScript state for zero-setup previews; the Foundry workspace implements and tests the Solidity vault, mock token, simulated strategy, and role-based governance.
- **Keep audit fingerprints inspectable.** The browser computes a SHA-256 fingerprint from visible activity fields, so the interaction works without a backend; it is not a chain proof.

### Current demo limitations

- Local Anvil's unlocked-account option accepts transactions without wallet confirmation; the optional injected-wallet path requests user signatures. There is no Sepolia connection or remote RPC provider. MockUSDC is a test token, not a real stablecoin.
- No Web3j client, PostgreSQL persistence, or remote-chain polling. The React app supports the local Anvil deployment; a configured Sepolia deployment and production wallet/network handling remain future work. The optional Spring Boot Anvil poller reads only the local vault deployment; its in-memory projection resets on restart.
- Without the optional backend, dashboard activity is a browser-session receipt list. The backend-connected feed shows indexed events and checkpoint status, but does not yet paginate beyond the latest 50 events or show pending transactions. The backend projection handles duplicate batches and block reorganization in memory; it resets when the process stops.
- Preview-mode accounting remains a separate simplified simulation. Solidity mode reads actual local contract balances and receipts; neither mode produces real returns.
- Local governance controls work only from the deployer account granted operator roles at deployment. The audit fingerprint does not verify an on-chain transaction.
- Local chain state is held in Anvil memory and ends when the launcher stops. Browser receipt history is session-only; preview state resets on refresh. There is no multi-user isolation or persistent storage.

The demo is an educational portfolio showcase, not a production vault, audited contract, or financial product.

## Contract static analysis and security review

CI runs Foundry's high/medium Solidity lints and Slither 0.11.6 against the contracts. The Slither gate fails on high-impact findings; lower-impact findings still require review and disposition. To run the same static checks locally, install Foundry, the pinned OpenZeppelin dependency, and the pinned Slither package in a temporary Python 3.10+ environment, then run:

```sh
cd contracts
forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2
python3 -m venv /tmp/nusavault-slither
. /tmp/nusavault-slither/bin/activate
python -m pip install slither-analyzer==0.11.6
./security-check.sh
```

Use [`contracts/SECURITY_REVIEW.md`](contracts/SECURITY_REVIEW.md) for the manual review checklist and finding-disposition template. These checks are separate from both demo launchers: `demo.sh` and `local-demo.sh` do not require Python security packages or static-analysis tools. A clean automated scan is not an audit or a certification for real assets.

### Reviewed Slither findings

The reported findings were reviewed and dispositioned as follows:

- **Fixed — `arbitrary-send-erc20`:** `SimulatedStrategy.deposit` only accepts the configured vault and transfers from that caller, which is the address that approved the transfer.
- **Fixed — `missing-inheritance`:** `MockUSDC` explicitly implements the shared `IMockMintableAsset` interface.
- **Intentional guard — `incorrect-equality`:** the vault rejects zero asset/share inputs. These are boundary checks, with narrow Slither suppressions and comments at the checks.
- **Documented for this local demo — `reentrancy-events`:** strategy calls are restricted to the vault; vault strategy mutations are guarded; strategy events follow successful external token calls. Reassess if arbitrary tokens or strategies are added.
- **Compatible compiler constraints — `pragma`:** OpenZeppelin 5.0.2 allows Solidity `^0.8.20`, which includes the project's pinned 0.8.24 compiler.
- **Foundry style notes:** screaming-snake-case warnings for immutables and the `vm` cheatcode handle are excluded from lint because changing public getter names would change the contract interface, while `vm` follows Foundry convention.

**Latest CI security check:** [CI run #25](https://github.com/pauluswi/nusavault/actions/runs/49528124169) passed the Contracts workspace checks, including contract build/tests and `security-check.sh` (Foundry lint/build and Slither 0.11.6). The documented low-impact notes are not treated as unresolved high-impact findings. This result applies to that run's commit; check the CI badge or workflow runs for the latest revision.

The Anvil deployment intentionally concentrates authority in the local deployer: it is governance and mock-token admin/minter, pauser, and strategy manager; the simulated strategy also receives mock-token minter permission for simulated harvests. Foundry tests assert this role model and cover successful and unauthorized pause/unpause, strategy configuration, allocation, and harvest calls. Treat these grants as local-demo configuration only; review and replace the role plan before any public testnet deployment. See [`contracts/SECURITY_REVIEW.md`](contracts/SECURITY_REVIEW.md#anvil-deployment-role-model) for details.

## Roadmap toward the documented architecture

The steps below move from the current browser prototype toward the target system in [`docs/arc42.md`](docs/arc42.md). Keep the mock demo runnable throughout so contributors can still explore the product without external services.

1. **Project foundations (in place):** organize `contracts/`, `backend/`, and `frontend/` workspaces; pin the CI toolchain versions; document local setup and workspace configuration; add CI checks for each component.
2. **Local contract layer (implemented):** MockUSDC, the ERC-4626 vault, simulated strategy, role-based governance, and Foundry unit/fuzz/invariant coverage are in `contracts/`.
3. **Local Anvil workflow (implemented):** `DeployAnvil.s.sol` deploys the contracts, writes UI configuration, and `local-demo.sh` connects the dashboard to the local JSON-RPC node. Local account signing uses Anvil's unlocked dev account; no external keys or Docker are needed.
4. **Build the backend projection (implemented):** the Java 21 Spring Boot API exposes health, vault projection, transaction, audit fingerprint, and indexer endpoints. Its default in-memory adapter supports idempotent event batches, checkpoints, retries, and block reorganization rollback. The opt-in local poller reads vault logs from Anvil over loopback JSON-RPC, and the dashboard consumes its indexed activity feed. Next add an optional PostgreSQL adapter for a durable profile.
5. **Evolve the frontend (implemented):** the React + TypeScript dashboard uses Wagmi/Viem for injected wallet connections and local Anvil contract reads/writes, and it consumes the optional indexed event feed. `demo.sh` preserves the zero-setup mock preview. Next configure a Sepolia deployment and production wallet/network handling.
6. **Audit and operational views (implemented):** the activity feed verifies indexed-event fingerprints through the backend; the dashboard displays vault and connected-user event metrics plus backend health and Anvil indexer state, progress, and retry details. Explicit mock preview keeps its in-memory values and hides API panels.
7. **Harden before any public testnet release (in progress):** CI and `contracts/security-check.sh` run Foundry lints and Slither; `contracts/SECURITY_REVIEW.md` provides the manual review checklist. The Anvil role review is complete: Foundry coverage confirms the deployer/operator grants and authorized and unauthorized pause, strategy configuration, allocation, and harvest calls. The local deployment configuration validator is implemented: `local-demo.sh` checks generated fields, loopback endpoints, chain ID, nonzero addresses, and deployed code before exposing the config; the React app validates it again before use. Backend recovery coverage now exercises missing/malformed deployment files, an RPC outage and retry to recovery, and a fork that replaces indexed events. Next review any new findings and obtain an independent security review before considering an explicitly configured Sepolia deployment with externally supplied RPC credentials and test funds.

The architecture and requirements documents describe the intended scope; this roadmap is a suggested implementation sequence, not a claim that the current demo meets production or security requirements.
