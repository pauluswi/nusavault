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
| Ethereum Sepolia / local Anvil | A display-only mock chain ID (`31,337`). There is no EVM node, RPC endpoint, or contract deployment. |
| Mock USDC ERC-20 | The faucet and `wallet` value in the in-memory state simulate token minting and balances. |
| NusaVault ERC-4626 contract | JavaScript state and handlers simulate deposits, withdrawals, shares, and share price. This is a product demo, not an ERC-4626 implementation. |
| Strategy adapter | The `strategy` and `yield` values simulate allocation and harvests; no external DeFi protocol is called. |
| Vault governance | A local `paused` flag models the operator pause control and blocks deposits. It does not provide role-based access control. |
| Spring Boot API and Web3j integration | Browser event handlers stand in for API calls and blockchain reads. No backend process or REST endpoints are running. |
| Event indexer and PostgreSQL | The `txs` array is an in-memory activity projection. Events appear immediately, without blockchain logs, persistence, checkpoints, or reorg handling. |
| Audit service | The browser computes a SHA-256 fingerprint from a simulated event record. It does not compare the record with a transaction on-chain. |

At runtime, the browser owns the entire mock state: wallet balance, vault assets and shares, simulated strategy values, pause status, and recent events. Refreshing the page clears it. The demo preserves the documented component relationships as an interactive walkthrough, while omitting the infrastructure, persistence, and security guarantees of the target architecture.

## Project structure

```text
nusavault/
├── README.md             # Quick run instructions, demo walkthrough, and architecture notes
├── demo.sh               # Starts the local Python static file server
├── index.html            # Dashboard markup and controls
├── styles.css            # Layout, visual styling, and responsive behavior
├── app.js                # In-memory vault state and mock wallet/vault interactions
├── nusavault.iml         # IntelliJ IDEA module metadata
└── docs/
    ├── REQUIREMENT.md    # Product scope, functional requirements, and acceptance criteria
    └── arc42.md          # Target architecture, components, runtime views, and decisions
```

The showcase has no build step: `index.html` loads `styles.css` and `app.js` directly. The `docs/` files describe the broader target system; the current runnable demo is the small static app above.
