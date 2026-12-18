# Frontend guide

The React dashboard brings vault balances, deposit and withdrawal controls, strategy allocation, and recent activity into one view. It supports an in-memory preview as well as local Anvil contracts; the preview is useful for exploring the interface without connecting to a blockchain.

## Dashboard screenshots

The captures below show the React dashboard in mock preview after connecting the demo account, depositing 100 mock USDC, allocating assets, and simulating a harvest. They illustrate the desktop layout and its responsive phone layout.

### Desktop

![NusaVault dashboard in a wide desktop layout, with mock vault metrics, strategy allocation, and recent activity.](docs/screenshots/dashboard-desktop.png)

### Phone

![NusaVault dashboard in a narrow phone layout, with stacked metrics, vault actions, strategy details, and recent activity.](docs/screenshots/dashboard-mobile.png)

These are illustrative mock values captured from a local browser session. They are not live on-chain data or real yields. Mock balances and activity are held in browser memory and reset on refresh.

## Main dashboard areas

- **Overview metrics** show total value locked, the connected account's position, share price, and available balance.
- **Vault actions** let users enter an amount and simulate a deposit or withdrawal in preview mode. Local Anvil mode instead reads contract state and submits transactions.
- **Strategy overview** visualizes the share of assets allocated and available liquidity. Allocation and harvest actions in preview mode are simulations.
- **Recent transactions** lists confirmed mock events or local receipts. When the optional backend is enabled for Anvil, the dashboard can show indexed activity and backend/indexer status.
- **Responsive layout** rearranges the metric cards and panels for narrow screens; the sidebar collapses to icon navigation.

## Run and reproduce the preview

Start the React app from the repository root:

```sh
npm --prefix frontend run dev
```

Open the Vite URL (by default <http://127.0.0.1:4173>). Select **Get mock USDC**, enter `100`, and select **Deposit USDC**. Then choose **Allocate** and **Harvest yield** in the strategy panel. This populates the overview and activity feed similarly to the screenshots. Reloading resets this mock session.

For a contract-backed local experience, use `./local-demo.sh` from the repository root as described in the [project README](../README.md). Local Anvil state is disposable too. The unlocked local account and simulated strategy are for development only; neither mode connects to Sepolia or represents production financial data.

## Frontend code map

- `src/features/dashboard/DashboardPage.tsx` implements the dashboard and preview/local interaction flows.
- `src/services/contracts.ts` validates deployment configuration and provides contract clients and ABIs.
- `src/services/indexer.ts` connects the dashboard to the optional local backend activity and status APIs.
- `src/config/wagmi.ts` configures injected wallet support.
- `src/styles.css` defines the dashboard styling and responsive breakpoints.
- `src/main.tsx` mounts the React application.
