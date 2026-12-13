# NusaVault

NusaVault is a portfolio demo of an enterprise-style tokenized yield vault. The product concept follows the project requirements in [`docs/REQUIREMENT.md`](docs/REQUIREMENT.md) and architecture notes in [`docs/arc42.md`](docs/arc42.md).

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

Use `local-demo.sh` when you want to exercise the Solidity vault on a local Anvil chain. It starts Anvil, deploys the contracts, and serves the React dashboard in one command. Install Node.js 20.19+ dependencies once, then install Foundry's pinned OpenZeppelin dependency:

```sh
npm --prefix frontend ci
(cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)
./local-demo.sh
```

Open the URL printed by the launcher (usually <http://127.0.0.1:4173>). Choose **Connect local account** for Anvil's unlocked development account, or **Connect browser wallet** to sign contract actions through an injected wallet configured for Anvil. Stop with `Ctrl+C`; Anvil and the generated address file are removed. If port 4173 is occupied, set `PORT` (the matching loopback CORS origin is configured automatically).

To also start the Spring Boot API and have it index the local vault events, use `START_BACKEND=1 ./local-demo.sh`. This optional mode requires Java 21+ and Maven; the default launcher remains Anvil plus the dashboard. The API is at <http://127.0.0.1:8080>, and its `/api/v1/indexer/status` endpoint shows indexing progress. In this mode, the dashboard activity feed reads decoded vault events from `/api/v1/transactions` and shows the indexer's state and latest indexed block. Without the API, it falls back to the browser's recent local receipts. The backend uses in-memory storage and shuts down with the launcher. No Docker or PostgreSQL is used.

### Troubleshooting `local-demo.sh`

- **“npm not found” or Vite is missing:** Install Node.js 20.19+ and run `npm --prefix frontend ci` from the repository root.
- **“Forge not found” or “Anvil not found”:** Install Foundry and ensure `forge` and `anvil` are on `PATH`. The launcher also checks `~/.foundry/bin`; if your binaries are elsewhere, set `FORGE_BIN` and/or `ANVIL_BIN` to their executable paths.
- **OpenZeppelin dependency is missing:** From the repository root, run `(cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)`, then start the launcher again.
- **Anvil does not become ready / RPC connection fails:** The default RPC port is `8545`. If another process is using it, choose another port with `ANVIL_PORT=8546 ./local-demo.sh`. The launcher starts a fresh local chain; stop any conflicting local Anvil instance if you want to use the default port.
- **Dashboard port is already in use:** Choose a different web port, for example `PORT=4174 ./local-demo.sh`. Open the exact `127.0.0.1` URL printed by the launcher so the browser origin matches Anvil's local CORS setting.
- **Dashboard stays in demo mode or “Connect local account” is unavailable:** Confirm the launcher completed deployment and that `contracts/deployments/anvil.json` exists while it is running. Refresh the page at the printed URL. If you opened the page via another hostname or port, use the launcher's URL instead; the app only accepts the configured local Anvil endpoint.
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

## Demo features and walkthrough

The browser defaults to an empty in-memory preview. If the local launcher has deployed contracts, **Connect local account** switches to Anvil-backed mode. Browser activity history still resets on refresh; vault balances remain on Anvil until the node is stopped.

### End-to-end Anvil UI walkthrough

Run `./local-demo.sh`, open the printed URL, then follow these steps in the dashboard. The launcher starts with a fresh local chain and seeds the deployer account with 100,000 MockUSDC.

1. Select **Connect local account**. The dashboard switches to **LOCAL ANVIL** and displays the deployer account.
2. Select **Mint test USDC**. This adds 2,500 MockUSDC to the account, for a wallet balance of 102,500 USDC.
3. Enter `100` and select **Deposit USDC**. The UI submits approval if needed, then deposits into the ERC-4626 vault. Expect a **$100.00 TVL**, **$100.00 position**, **100.00 nUSDC shares**, and 102,400 USDC in the wallet.
4. Select **Allocate**. Expect 72 USDC to move into the strategy; the vault TVL and position remain $100.00.
5. Select **Harvest yield**. The demo harvest adds 0.42 MockUSDC. Expect TVL and position to rise to $100.42.
6. Select the pause control. The deposit button becomes disabled with the “Vault deposits are paused” title. Select the control again to resume deposits.
7. Enter `10` and select **Withdraw**. Expect a $10.00 withdrawal, approximately 9.96 shares burned, a **$90.42 TVL**, a **$90.42 position**, and a 102,410 USDC wallet balance.
8. Check **Recent transactions**. It should show confirmed entries for withdrawal, harvest, allocation, and deposit, with local Anvil transaction hashes. Pause and resume are governance transactions but are not listed as vault activity rows.

The exact transaction hashes vary on each fresh deployment. The balances above assume the default fresh-chain seed and the listed actions in order. Stop the launcher with `Ctrl+C` when finished; Anvil state and its generated deployment file are removed.

1. **Connect:** In preview mode, **Connect wallet** selects the fixed mock account. With a live deployment, **Connect local account** uses Anvil's first unlocked dev account.
2. **Get tokens:** Select **Get mock USDC** or **Get tokens**. Preview mode adds 2,500 in memory. Local mode mints 2,500 MockUSDC on Anvil through the deployer account's minter role.
3. **Deposit:** Enter an amount or choose **MAX**, then select **Deposit USDC**. The local mode sends token approval if needed, then calls the Solidity vault's `deposit`; preview mode updates its in-memory shares.
4. **Allocate:** In **Strategy overview**, select **Allocate** to move up to 72% of idle assets into the simulated strategy. Local mode calls role-gated governance; preview mode updates the local simulation.
5. **Withdraw:** Enter an amount within your vault position and select **Withdraw**. Local mode calls ERC-4626 `withdraw`, pulling liquidity from the strategy if needed.
6. **Harvest yield:** Select **Harvest yield** to mint a small amount of MockUSDC into the local strategy and update share price. Preview mode makes the same illustrative update in memory. It is simulated yield, not investment return.
7. **Pause or resume deposits:** Use the pause/play control. Local mode calls role-gated governance; pause blocks deposits and new allocations while withdrawals remain available.
8. **Inspect activity:** Recent local transactions show confirmed Anvil receipt hashes. The list is only held in the current browser session. Selecting a hash displays an additional SHA-256 fingerprint of the activity details.

Amounts are shown in USD for the mock USDC asset. Simulated yield is illustrative and is not a promise of return.

## Architecture and mock mapping

The target system is a hybrid application: users transact with an ERC-4626 vault through a wallet, while a Spring Boot backend indexes blockchain events into PostgreSQL for dashboards and audit queries. The full design is documented in [`docs/arc42.md`](docs/arc42.md). This showcase has two modes: a static in-memory preview and a local Anvil-backed contract walkthrough.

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
├── index.html               # No-build mock preview page
├── styles.css               # No-build preview styling
├── app.js                   # No-build preview simulation and local reads
├── nusavault.iml         # IntelliJ IDEA module metadata
├── contracts/            # Foundry vault, mock token, strategy, governance, deployment, and tests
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

## Roadmap toward the documented architecture

The steps below move from the current browser prototype toward the target system in [`docs/arc42.md`](docs/arc42.md). Keep the mock demo runnable throughout so contributors can still explore the product without external services.

1. **Project foundations (in place):** organize `contracts/`, `backend/`, and `frontend/` workspaces; pin the CI toolchain versions; document local setup and workspace configuration; add CI checks for each component.
2. **Local contract layer (implemented):** MockUSDC, the ERC-4626 vault, simulated strategy, role-based governance, and Foundry unit/fuzz/invariant coverage are in `contracts/`.
3. **Local Anvil workflow (implemented):** `DeployAnvil.s.sol` deploys the contracts, writes UI configuration, and `local-demo.sh` connects the dashboard to the local JSON-RPC node. Local account signing uses Anvil's unlocked dev account; no external keys or Docker are needed.
4. **Build the backend projection (implemented):** the Java 21 Spring Boot API exposes health, vault projection, transaction, audit fingerprint, and indexer endpoints. Its default in-memory adapter supports idempotent event batches, checkpoints, retries, and block reorganization rollback. The opt-in local poller reads vault logs from Anvil over loopback JSON-RPC, and the dashboard consumes its indexed activity feed. Next add an optional PostgreSQL adapter for a durable profile.
5. **Evolve the frontend (implemented):** the React + TypeScript dashboard uses Wagmi/Viem for injected wallet connections and local Anvil contract reads/writes, and it consumes the optional indexed event feed. `demo.sh` preserves the zero-setup mock preview. Next configure a Sepolia deployment and production wallet/network handling.
6. **Complete audit and operational views:** expose indexed transaction history, vault and user metrics, audit fingerprint verification, and health/indexer status through the backend API and dashboard.
7. **Harden before any public testnet release:** run contract static analysis and security review, verify deployment configuration and role separation, exercise backend recovery paths, and document residual risks. Only then add an explicitly configured Sepolia deployment using externally supplied RPC credentials and test funds.

The architecture and requirements documents describe the intended scope; this roadmap is a suggested implementation sequence, not a claim that the current demo meets production or security requirements.
