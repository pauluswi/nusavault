# NusaVault

NusaVault is a portfolio demo of an enterprise-style tokenized yield vault. The product concept follows the project requirements in [`docs/REQUIREMENT.md`](docs/REQUIREMENT.md) and architecture notes in [`docs/arc42.md`](docs/arc42.md).

## Quick run

Requires Python 3 (no install, database, wallet, blockchain node, or Docker required).

```sh
python3 -m http.server 4173
```

Open <http://localhost:4173>. Stop the server with `Ctrl+C`.

All vault state lives in browser memory and resets on refresh. The wallet, token, chain, strategy, transaction indexer, and audit verification are simulated. No real funds or external services are involved.

## Demo interactions

- Connect the demo wallet and mint mock USDC.
- Deposit into and withdraw from the vault.
- Inspect the simulated strategy allocation, activity feed, and audit fingerprint.
- Pause and resume deposits with the mock operator control.
- Simulate a strategy yield harvest and see the share price and activity update.

Amounts are shown in USD for the mock USDC asset. Simulated yield is illustrative and is not a promise of return.
