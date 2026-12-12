// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {TestBase} from "./TestBase.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {NusaVault} from "../src/NusaVault.sol";
import {SimulatedStrategy} from "../src/SimulatedStrategy.sol";
import {VaultGovernance} from "../src/VaultGovernance.sol";

contract VaultHandler {
    uint256 private constant MIN_DEPOSIT = 1_000_000;
    MockUSDC private immutable asset;
    NusaVault private immutable vault;
    VaultGovernance private immutable governance;
    SimulatedStrategy private immutable strategy;

    constructor(
        MockUSDC asset_,
        NusaVault vault_,
        VaultGovernance governance_,
        SimulatedStrategy strategy_
    ) {
        asset = asset_;
        vault = vault_;
        governance = governance_;
        strategy = strategy_;
        asset_.approve(address(vault_), type(uint256).max);
    }

    function deposit(uint96 rawAmount) external {
        uint256 balance = asset.balanceOf(address(this));
        if (balance < MIN_DEPOSIT) return;
        uint256 range = balance - MIN_DEPOSIT + 1;
        uint256 amount = MIN_DEPOSIT + (uint256(rawAmount) % range);
        vault.deposit(amount, address(this));
    }

    function redeem(uint96 rawShares) external {
        uint256 shares = vault.balanceOf(address(this));
        if (shares == 0) return;
        shares = 1 + (uint256(rawShares) % shares);
        vault.redeem(shares, address(this), address(this));
    }

    function allocate(uint96 rawAmount) external {
        uint256 available = asset.balanceOf(address(vault));
        if (available == 0) return;
        uint256 amount = 1 + (uint256(rawAmount) % available);
        governance.allocate(amount);
    }

    function divest(uint96 rawAmount) external {
        uint256 available = strategy.totalAssets();
        if (available == 0) return;
        uint256 amount = 1 + (uint256(rawAmount) % available);
        governance.withdrawFromStrategy(amount);
    }

    function harvest(uint96 rawAmount) external {
        governance.harvest(1 + (uint256(rawAmount) % 1_000_000));
    }
}

contract NusaVaultInvariantTest is TestBase {
    MockUSDC private asset;
    NusaVault private vault;
    VaultGovernance private governance;
    SimulatedStrategy private strategy;
    VaultHandler private handler;

    function setUp() public {
        asset = new MockUSDC(address(this));
        governance = new VaultGovernance(address(this));
        vault = new NusaVault(address(asset), address(governance));
        governance.initializeVault(address(vault));
        strategy = new SimulatedStrategy(address(asset), address(vault));
        governance.grantRole(governance.STRATEGY_MANAGER_ROLE(), address(this));
        governance.setStrategy(address(strategy));
        asset.grantRole(asset.MINTER_ROLE(), address(strategy));
        handler = new VaultHandler(asset, vault, governance, strategy);
        asset.mint(address(handler), 1_000_000 * 1_000_000);
        governance.grantRole(governance.STRATEGY_MANAGER_ROLE(), address(handler));
    }

    function targetContracts() external view returns (address[] memory targets) {
        targets = new address[](1);
        targets[0] = address(handler);
    }

    function invariantTotalAssetsMatchTokenCustody() public view {
        assertEq(
            vault.totalAssets(),
            asset.balanceOf(address(vault)) + strategy.totalAssets()
        );
    }

    function invariantAllSharesBelongToTheHandler() public view {
        assertEq(vault.totalSupply(), vault.balanceOf(address(handler)));
    }

    function invariantOutstandingSharesAreRedeemableWithinTotalAssets() public view {
        assertTrue(vault.previewRedeem(vault.totalSupply()) <= vault.totalAssets());
    }
}
