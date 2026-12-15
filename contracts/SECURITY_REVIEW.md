# Contract security review

The CI security gate runs Foundry's high/medium Solidity lints and Slither 0.11.6 against the local contracts. Slither findings with high impact fail the gate. These automated checks help find common issues; they do not establish that the contracts are safe or replace an independent audit.

## Run the automated checks

Install Foundry, the pinned OpenZeppelin dependency, Python 3.10 or newer, and Slither 0.11.6. A temporary virtual environment keeps the analyzer dependencies separate from the quick-run and local-demo dependencies:

```sh
cd contracts
forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.0.2
python3 -m venv /tmp/nusavault-slither
. /tmp/nusavault-slither/bin/activate
python -m pip install slither-analyzer==0.11.6
./security-check.sh
```

`security-check.sh` runs formatting validation, a contract build, `forge lint --severity high med`, and `slither . --exclude-dependencies --fail-high`. It does not start Anvil, call an external RPC, or affect `demo.sh`, `local-demo.sh`, or the browser mock preview.

## Review checklist

Complete this checklist for contract or deployment changes. Record the reviewer, commit, date, findings, and disposition in the pull request or release notes.

- [ ] **Authorization:** confirm admin, pauser, strategy-manager, and vault-only permissions are limited to intended callers. Check role grants and revocations in deployment scripts.
- [ ] **Asset movement:** trace deposit, withdrawal, strategy allocation, and strategy return paths. Check external token calls, approval limits, reentrancy protection, and failure behavior.
- [ ] **ERC-4626 accounting:** review share conversions, rounding, zero-value cases, donations, total asset reporting, and liquidity when assets are in strategy custody.
- [ ] **Pause and recovery:** confirm which operations remain available while paused, who can pause/unpause, and how the vault recovers assets from strategy.
- [ ] **Strategy assumptions:** verify the configured strategy and asset addresses, mock mint authority, simulated harvest behavior, and strategy replacement constraints.
- [ ] **Deployment configuration:** confirm chain ID, contract code, vault/asset/governance/strategy addresses, role assignments, and seeded test balances before using a deployment.
- [ ] **Automated findings:** review Slither and Foundry lint output. Fix high-impact findings; document the reason and owner for every accepted medium finding. Do not add broad detector exclusions to make CI pass.
- [ ] **Behavioral coverage:** review relevant unit, fuzz, and invariant tests for changed paths. Static analysis does not replace these checks.
- [ ] **Release readiness:** require a separate independent security review before any public testnet or production deployment. The demo contracts are not audited and are not intended to secure real assets.

## Finding disposition

For each finding, record the detector or checklist item, affected contract and function, impact, reproduction/evidence, fix or acceptance rationale, reviewer, and follow-up owner. Re-run CI after fixes. Keep unresolved high-impact findings as release blockers; do not treat a clean tool run as a security certification.

### Disposition of reported analyzer notes

- **Fixed — `arbitrary-send-erc20` in `SimulatedStrategy.deposit`:** the strategy now transfers from `msg.sender`; `onlyVault` requires that caller to be the configured vault, which is also the address that approves the transfer.
- **Fixed — `missing-inheritance` for `MockUSDC`:** the contract now explicitly implements the shared `IMockMintableAsset` interface used by the strategy.
- **Intentional guard — `incorrect-equality` in vault amount checks:** the strict comparisons reject zero assets/shares. These are input-boundary checks, not comparisons of mutable state; narrow Slither line suppressions document the intent.
- **Documented as intentional — `reentrancy-events` in `SimulatedStrategy`:** the strategy entry points only accept calls from the configured vault, and all vault strategy mutations use `ReentrancyGuard`. The strategy has no mutable accounting state after token calls and emits events only after successful calls. Reassess if arbitrary tokens or strategies are introduced.
- **Documented as compatible — `pragma` detector:** pinned OpenZeppelin 5.0.2 declares `^0.8.20`, which includes this project's pinned Solidity 0.8.24 compiler. CI builds these sources with 0.8.24.
- **Foundry style only — screaming-snake-case naming lints:** excluded because lower-camel-case public immutable getters are part of the contract interfaces and `vm` is the conventional Foundry cheatcode handle.

### Anvil deployment role model

`DeployAnvil.s.sol` intentionally uses one local deployer account for the demo. It receives `DEFAULT_ADMIN_ROLE` and `MINTER_ROLE` when the governance and mock asset are constructed, then receives `PAUSER_ROLE` and `STRATEGY_MANAGER_ROLE`. The simulated strategy also receives `MINTER_ROLE` so `harvest` can mint mock yield. The deployer can grant or revoke roles and can mint mock assets; this concentrated authority is acceptable only for the disposable local Anvil demo. Foundry tests assert these grants and exercise authorized and unauthorized calls to pause/unpause, set the strategy, allocate, and harvest. A public testnet deployment needs a separately reviewed role plan and should not reuse this demo authority model by default.
