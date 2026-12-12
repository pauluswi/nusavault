# Contracts workspace

This workspace contains the local Solidity implementation described in [`../docs/REQUIREMENT.md`](../docs/REQUIREMENT.md) and [`../docs/arc42.md`](../docs/arc42.md).

Install the pinned OpenZeppelin dependency, then run the contract suite:

```sh
cd contracts
forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2
forge test
```

Foundry configuration pins Solidity 0.8.24 and the contracts use OpenZeppelin Contracts 5.0.2. Tests cover ERC-4626 deposit/mint/withdraw/redeem behavior, authorization, pausing, strategy allocation and liquidity, simulated harvest, donation resistance, fuzzed conversions, and accounting invariants.

No long-running Anvil node, database, or Docker service is needed; Forge runs the test EVM in-process. For a manual deployment, initialize the governance contract with the vault, grant operator roles to selected accounts, and grant the strategy MockUSDC's `MINTER_ROLE`. The strategy is local-only: authorized harvest calls mint MockUSDC into strategy custody to illustrate yield accounting.
