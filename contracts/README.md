# Contracts workspace

This workspace contains the local Solidity implementation described in [`../docs/REQUIREMENT.md`](../docs/REQUIREMENT.md) and [`../docs/arc42.md`](../docs/arc42.md).

Install the pinned OpenZeppelin dependency, then run the contract suite:

```sh
cd contracts
forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2
forge test
```

Foundry configuration pins Solidity 0.8.24 and the contracts use OpenZeppelin Contracts 5.0.2. Tests cover ERC-4626 deposit/mint/withdraw/redeem behavior, authorization, pausing, strategy allocation and liquidity, simulated harvest, donation resistance, fuzzed conversions, and accounting invariants.

## Static analysis and review

CI runs `forge lint --severity high med` and Slither 0.11.6 with `--exclude-dependencies --fail-high`. To run those gates locally, install Python 3.10 or newer and the pinned analyzer in a temporary virtual environment, then execute:

```sh
python3 -m venv /tmp/nusavault-slither
. /tmp/nusavault-slither/bin/activate
python -m pip install slither-analyzer==0.11.6
./security-check.sh
```

See [`SECURITY_REVIEW.md`](SECURITY_REVIEW.md) for the manual review checklist, accepted-finding record, and pre-release expectations. The security tools are not prerequisites for `../demo.sh` or `../local-demo.sh`; neither launcher invokes static analysis.

No long-running Anvil node, database, or Docker service is needed to run tests; Forge runs the test EVM in-process. To deploy and use the dashboard against a fresh local chain, install the dependency above, then run `../local-demo.sh` from the repository root. The script starts Anvil, runs `script/DeployAnvil.s.sol`, and serves the dashboard. `PORT` and `ANVIL_PORT` can override its web and RPC ports. The generated `deployments/anvil.json` is removed when the launcher exits.

`DeployAnvil.s.sol` initializes governance, grants the deployer operator roles, grants the strategy MockUSDC's `MINTER_ROLE`, seeds the deployer with test tokens, and writes contract addresses for the UI. The strategy is local-only: authorized harvest calls mint MockUSDC into strategy custody to illustrate yield accounting. The UI uses Anvil's unlocked account through loopback JSON-RPC; this local flow does not require a browser wallet or external key.
