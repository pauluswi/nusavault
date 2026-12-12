# NusaVault

NusaVault is a portfolio demo of an enterprise-style tokenized yield vault. The product concept follows the project requirements in [`docs/REQUIREMENT.md`](docs/REQUIREMENT.md) and architecture notes in [`docs/arc42.md`](docs/arc42.md).

## Quick run

Requires Python 3 (no install, database, wallet, blockchain node, or Docker required).

```sh
python3 -m http.server 4173
```

Open <http://localhost:4173>. Stop the server with `Ctrl+C`.

All vault state lives in browser memory and resets on refresh. The wallet, token, chain, strategy, transaction indexer, and audit verification are simulated. No real funds or external services are involved.

## Demo features and walkthrough

The demo starts with an empty vault. All state is kept in memory, so refreshing the page resets the wallet, balances, strategy, and activity.

1. **Connect the wallet:** Select **Connect wallet** in the top bar. This connects a fixed demo account on the mock chain; no browser wallet extension is used.
2. **Get mock USDC:** Select **Get mock USDC** near the page heading or **Get tokens** by the available balance. The first use connects the demo wallet and adds 2,500 mock USDC. Later uses add another 2,500.
3. **Deposit:** Enter a USDC amount in the vault card, or choose **MAX**, then select **Deposit USDC**. Deposits require a connected wallet, at least 1 USDC, and sufficient mock balance. The dashboard updates shares, position, strategy allocation, and transaction history.
4. **Withdraw:** Enter the amount of USDC to withdraw and select **Withdraw**. The amount must be within the current vault position. Shares are redeemed and mock USDC returns to the wallet.
5. **Harvest yield:** In **Strategy overview**, select **Harvest yield** after depositing. This adds an illustrative simulated amount to vault assets, updates the share price and strategy allocation, and adds a harvest event to activity. It does not generate real yield.
6. **Pause or resume deposits:** Use the pause icon in **Strategy overview**. Pausing disables new deposits; withdrawals remain available. Select the play icon to resume deposits.
7. **Inspect activity and audit:** Transactions appear in **Recent transactions**. Select a transaction hash to calculate and view its SHA-256 fingerprint for the demo record.

Amounts are shown in USD for the mock USDC asset. Simulated yield is illustrative and is not a promise of return.

## Architecture and mock mapping

The target system is a hybrid application: users transact with an ERC-4626 vault through a wallet, while a Spring Boot backend indexes blockchain events into PostgreSQL for dashboards and audit queries. The full design is documented in [`docs/arc42.md`](docs/arc42.md); this quick-run showcase compresses that architecture into a static browser app so it has no service dependencies.

| Documented system | Showcase implementation |
| --- | --- |
| React dashboard | `index.html`, `styles.css`, and `app.js` render the dashboard and handle user actions. |
| MetaMask-compatible wallet | A connect/disconnect toggle uses a fixed demo address. It does not access a wallet extension or sign transactions. |
| Ethereum Sepolia / local Anvil | A display-only mock chain ID (`31,337`) in the browser. The Solidity contracts run in Foundry tests but are not deployed to a node or connected to the showcase. |
| Mock USDC ERC-20 | `contracts/src/MockUSDC.sol` is a six-decimal test token. The browser faucet separately simulates token minting and balances in memory. |
| NusaVault ERC-4626 contract | `contracts/src/NusaVault.sol` implements the local ERC-4626 vault. The browser dashboard still uses separate JavaScript state and is not an ERC-4626 client. |
| Strategy adapter | `contracts/src/SimulatedStrategy.sol` holds mock assets and mints mock USDC on authorized harvests. The browser's own `strategy` and `yield` values remain in-memory simulations. |
| Vault governance | `contracts/src/VaultGovernance.sol` gates pause and strategy actions by roles. The browser's pause control is still only local UI state. |
| Spring Boot API and Web3j integration | Browser event handlers stand in for API calls and blockchain reads. No backend process or REST endpoints are running. |
| Event indexer and PostgreSQL | The `txs` array is an in-memory activity projection. Events appear immediately, without blockchain logs, persistence, checkpoints, or reorg handling. |
| Audit service | The browser computes a SHA-256 fingerprint from a simulated event record. It does not compare the record with a transaction on-chain. |

At runtime, the browser owns the entire mock state: wallet balance, vault assets and shares, simulated strategy values, pause status, and recent events. Refreshing the page clears it. The demo preserves the documented component relationships as an interactive walkthrough, while omitting the infrastructure, persistence, and security guarantees of the target architecture.

## Project structure

```text
nusavault/
├── .github/workflows/ci.yml # CI checks for the demo and each workspace
├── .gitignore               # Ignores generated tool and build output
├── README.md             # Quick run instructions, demo walkthrough, and architecture notes
├── demo.sh               # Starts the local Python static file server
├── index.html            # Dashboard markup and controls
├── styles.css            # Layout, visual styling, and responsive behavior
├── app.js                # In-memory vault state and mock wallet/vault interactions
├── nusavault.iml         # IntelliJ IDEA module metadata
├── contracts/            # Foundry vault, mock token, strategy, governance, and tests
├── backend/              # Maven Java 21 workspace (build scaffold)
├── frontend/             # Frontend workspace checks; root static demo remains active
└── docs/
    ├── REQUIREMENT.md    # Product scope, functional requirements, and acceptance criteria
    └── arc42.md          # Target architecture, components, runtime views, and decisions
```

The showcase has no build step: `index.html` loads `styles.css` and `app.js` directly. The `docs/` files describe the broader target system; the current runnable demo is the small static app above. The workspace directories are being introduced incrementally and do not yet contain the full documented application.

### CI checks

GitHub Actions runs independent, Docker-free checks for the browser demo, frontend workspace, Solidity contracts, and Java backend scaffold. The same checks can be run locally:

```sh
node --check app.js
sh -n demo.sh
npm --prefix frontend run check
(cd contracts && forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2)
(cd contracts && forge fmt --check && forge test)
mvn --batch-mode --no-transfer-progress -f backend/pom.xml verify
```

The backend Maven check compiles its marker class; it does not yet run application tests. The static browser demo remains independent of the contracts workspace.

## Design decisions and demo limitations

### Design decisions

- **Keep the quick run dependency-free.** Use plain HTML, CSS, and JavaScript served by Python's built-in static server, so the demo needs no package install, build step, Docker, database, or blockchain node.
- **Keep the documented architecture as the product direction.** The showcase models the user-visible flow from wallet to vault to indexed activity. The Solidity contracts implement the local vault layer; the architecture docs remain the reference for the intended React, Spring Boot, Web3j, and PostgreSQL system.
- **Use deterministic product behavior with explicit simulation.** The wallet address and chain identifier are demo values; balances, shares, strategy allocation, harvests, and transaction events live in one browser state object and reset on refresh.
- **Demonstrate the core vault concepts in two runnable forms.** The browser uses lightweight JavaScript state for zero-setup previews; the Foundry workspace implements and tests the Solidity vault, mock token, simulated strategy, and role-based governance.
- **Keep audit verification inspectable.** The browser computes a SHA-256 fingerprint from the visible mock event fields, so the audit interaction can be demonstrated without a backend.

### Current demo limitations

- The Solidity contracts have no deployed local node or browser connection. There is no wallet extension, transaction signing, Sepolia connection, or RPC provider. MockUSDC is a test token, not a real stablecoin.
- No React application, Spring Boot service, REST API, Web3j integration, PostgreSQL database, persistent storage, or background event indexer.
- The displayed activity is created immediately in memory; it has no pending/failure states, block confirmations, duplicate handling, restart recovery, or chain reorganization support.
- The browser's vault accounting remains a separate simplified simulation. Solidity tests exercise ERC-4626 rounding and local mock liquidity; neither implementation produces real returns.
- The pause control is a local UI state, not authenticated role-based governance. The audit fingerprint only checks the locally constructed demo record; it does not verify an on-chain transaction.
- State is shared only within the current page session and is cleared by refresh. There is no multi-user isolation or persistence.

The demo is an educational portfolio showcase, not a production vault, audited contract, or financial product.

## Roadmap toward the documented architecture

The steps below move from the current browser prototype toward the target system in [`docs/arc42.md`](docs/arc42.md). Keep the mock demo runnable throughout so contributors can still explore the product without external services.

1. **Project foundations (in place):** organize `contracts/`, `backend/`, and `frontend/` workspaces; pin the CI toolchain versions; document local setup and workspace configuration; add CI checks for each component.
2. **Local contract layer (implemented):** MockUSDC, the ERC-4626 vault, simulated strategy, role-based governance, and Foundry unit/fuzz/invariant coverage are in `contracts/`. CI is configured to compile and run these tests; the browser demo is not connected to them yet.
3. **Add a local EVM workflow:** deploy contracts to Anvil with reproducible scripts and seeded demo accounts. Keep keys local and use test-only assets; do not require Docker for the basic workflow.
4. **Build the backend projection:** add Spring Boot REST endpoints and a persistence adapter. Start with an in-memory repository for the quick local profile, then add PostgreSQL as an optional durable profile. Implement event ingestion with idempotency, checkpoints, retry behavior, and reorganization handling.
5. **Connect the frontend to local services:** evolve the static showcase into the documented React application, connect through Wagmi/Viem to Anvil, and read/write contract state using user-approved wallet transactions. Keep a mock mode available for zero-setup previews.
6. **Complete audit and operational views:** expose indexed transaction history, vault and user metrics, audit fingerprint verification, and health/indexer status through the backend API and dashboard.
7. **Harden before any public testnet release:** run contract static analysis and security review, verify deployment configuration and role separation, exercise backend recovery paths, and document residual risks. Only then add an explicitly configured Sepolia deployment using externally supplied RPC credentials and test funds.

The architecture and requirements documents describe the intended scope; this roadmap is a suggested implementation sequence, not a claim that the current demo meets production or security requirements.
