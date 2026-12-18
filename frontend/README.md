# NusaVault React dashboard

This workspace contains the documented React + TypeScript frontend. It uses Vite for local development, Wagmi for injected wallet connections, and Viem for local Anvil contract reads and transactions.

## Run

Install dependencies once with `npm --prefix frontend ci`, then run `npm --prefix frontend run dev` for the dashboard by itself. The dashboard starts in an in-memory mock preview. To connect it to deployed local contracts, use `./local-demo.sh` from the repository root; the launcher deploys Anvil contracts, writes a temporary deployment file into Vite's public directory, then starts the React app.

Run `npm run check` and `npm run build` from this directory to type-check the app and build production assets. The main dashboard is in `src/features/dashboard/`; wallet configuration lives in `src/config/`, and contract/API adapters are in `src/services/`. `demo.sh` remains the no-build static mock preview for a quick first look.

For annotated dashboard screenshots, the main UI sections, and the distinction between mock and local-chain modes, see the [frontend guide](FRONTEND_GUIDE.md).
