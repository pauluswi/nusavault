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
