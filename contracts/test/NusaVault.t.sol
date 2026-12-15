// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { TestBase } from "./TestBase.sol";
import { MockUSDC } from "../src/MockUSDC.sol";
import { NusaVault } from "../src/NusaVault.sol";
import { SimulatedStrategy } from "../src/SimulatedStrategy.sol";
import { VaultGovernance } from "../src/VaultGovernance.sol";

contract NusaVaultTest is TestBase {
    uint256 private constant ONE_USDC = 1_000_000;

    MockUSDC private asset;
    VaultGovernance private governance;
    NusaVault private vault;
    SimulatedStrategy private strategy;

    function setUp() public {
        asset = new MockUSDC(address(this));
        governance = new VaultGovernance(address(this));
        vault = new NusaVault(address(asset), address(governance));
        governance.initializeVault(address(vault));
        strategy = new SimulatedStrategy(address(asset), address(vault));
        governance.grantRole(governance.PAUSER_ROLE(), address(this));
        governance.grantRole(governance.STRATEGY_MANAGER_ROLE(), address(this));
        asset.grantRole(asset.MINTER_ROLE(), address(strategy));
        governance.setStrategy(address(strategy));
        asset.mint(ALICE, 10_000 * ONE_USDC);
        asset.mint(BOB, 10_000 * ONE_USDC);
    }

    function testDepositIssuesSharesAndTracksAssets() public {
        uint256 amount = 125 * ONE_USDC;
        uint256 expectedShares = vault.previewDeposit(amount);

        _deposit(ALICE, amount);

        assertEq(vault.balanceOf(ALICE), expectedShares);
        assertEq(vault.totalAssets(), amount);
        assertEq(vault.decimals(), 9);
        assertEq(vault.convertToAssets(expectedShares), amount);
    }

    function testMintAndWithdrawFollowERC4626Previews() public {
        uint256 shares = 25_000_000_000;
        uint256 requiredAssets = vault.previewMint(shares);

        vm.startPrank(ALICE);
        asset.approve(address(vault), requiredAssets);
        uint256 actualAssets = vault.mint(shares, ALICE);
        uint256 expectedWithdrawal = vault.previewWithdraw(10 * ONE_USDC);
        uint256 burnedShares = vault.withdraw(10 * ONE_USDC, ALICE, ALICE);
        vm.stopPrank();

        assertEq(actualAssets, requiredAssets);
        assertEq(burnedShares, expectedWithdrawal);
        assertEq(vault.balanceOf(ALICE), shares - burnedShares);
    }

    function testZeroDepositReverts() public {
        vm.startPrank(ALICE);
        asset.approve(address(vault), 0);
        vm.expectRevert();
        vault.deposit(0, ALICE);
        vm.stopPrank();
    }

    function testZeroWithdrawalReverts() public {
        _deposit(ALICE, ONE_USDC);
        vm.expectRevert();
        vm.prank(ALICE);
        vault.withdraw(0, ALICE, ALICE);
    }

    function testInsufficientAllowanceReverts() public {
        vm.expectRevert();
        vm.prank(ALICE);
        vault.deposit(ONE_USDC, ALICE);
    }

    function testInsufficientBalanceReverts() public {
        uint256 amount = 20_000 * ONE_USDC;
        vm.startPrank(ALICE);
        asset.approve(address(vault), amount);
        vm.expectRevert();
        vault.deposit(amount, ALICE);
        vm.stopPrank();
    }

    function testCannotWithdrawBeyondPosition() public {
        _deposit(ALICE, 10 * ONE_USDC);
        vm.expectRevert();
        vm.prank(ALICE);
        vault.withdraw(11 * ONE_USDC, ALICE, ALICE);
    }

    function testMultipleUsersHaveIndependentShares() public {
        _deposit(ALICE, 100 * ONE_USDC);
        _deposit(BOB, 40 * ONE_USDC);

        assertEq(vault.totalAssets(), 140 * ONE_USDC);
        assertEq(vault.convertToAssets(vault.balanceOf(ALICE)), 100 * ONE_USDC);
        assertEq(vault.convertToAssets(vault.balanceOf(BOB)), 40 * ONE_USDC);
    }

    function testPausedVaultBlocksDepositsButAllowsWithdrawals() public {
        _deposit(ALICE, 10 * ONE_USDC);
        governance.pause();

        assertEq(vault.maxDeposit(ALICE), 0);
        assertEq(vault.maxMint(ALICE), 0);
        vm.expectRevert();
        vm.prank(BOB);
        vault.deposit(ONE_USDC, BOB);

        vm.expectRevert();
        governance.allocate(ONE_USDC);

        vm.prank(ALICE);
        vault.withdraw(ONE_USDC, ALICE, ALICE);
        assertEq(asset.balanceOf(ALICE), 10_000 * ONE_USDC - 9 * ONE_USDC);

        governance.unpause();
        assertTrue(vault.maxDeposit(ALICE) > 0);
    }

    function testPausedVaultStillAllowsStrategyLiquidityRecovery() public {
        _deposit(ALICE, 10 * ONE_USDC);
        governance.allocate(10 * ONE_USDC);
        governance.pause();

        vm.prank(ALICE);
        vault.withdraw(ONE_USDC, ALICE, ALICE);

        assertEq(vault.totalAssets(), 9 * ONE_USDC);
        assertEq(strategy.totalAssets(), 9 * ONE_USDC);
    }

    function testOnlyPauserRoleCanPause() public {
        vm.expectRevert();
        vm.prank(BOB);
        governance.pause();
    }

    function testAuthorizedPauserCanPauseAndUnpause() public {
        governance.pause();
        assertTrue(vault.paused());

        governance.unpause();
        assertTrue(!vault.paused());
    }

    function testUnauthorizedCallerCannotUnpause() public {
        governance.pause();

        vm.expectRevert();
        vm.prank(BOB);
        governance.unpause();

        assertTrue(vault.paused());
    }

    function testVaultRejectsDirectGovernanceCalls() public {
        vm.expectRevert();
        vm.prank(address(this));
        vault.setPaused(true);
    }

    function testOnlyStrategyManagerCanChangeStrategy() public {
        governance.revokeRole(governance.STRATEGY_MANAGER_ROLE(), address(this));
        vm.expectRevert();
        vm.prank(BOB);
        governance.setStrategy(address(0));
    }

    function testAuthorizedStrategyManagerCanChangeStrategy() public {
        governance.setStrategy(address(0));
        assertEq(address(vault.strategy()), address(0));

        governance.setStrategy(address(strategy));
        assertEq(address(vault.strategy()), address(strategy));
    }

    function testUnauthorizedCallerCannotAllocate() public {
        _deposit(ALICE, ONE_USDC);

        vm.expectRevert();
        vm.prank(BOB);
        governance.allocate(ONE_USDC);

        assertEq(strategy.totalAssets(), 0);
    }

    function testUnauthorizedCallerCannotHarvest() public {
        vm.expectRevert();
        vm.prank(BOB);
        governance.harvest(ONE_USDC);

        assertEq(strategy.totalAssets(), 0);
    }

    function testAnvilDeploymentRoleGrantsMatchExpectedModel() public view {
        assertTrue(governance.hasRole(governance.DEFAULT_ADMIN_ROLE(), address(this)));
        assertTrue(governance.hasRole(governance.PAUSER_ROLE(), address(this)));
        assertTrue(governance.hasRole(governance.STRATEGY_MANAGER_ROLE(), address(this)));
        assertTrue(!governance.hasRole(governance.PAUSER_ROLE(), BOB));
        assertTrue(!governance.hasRole(governance.STRATEGY_MANAGER_ROLE(), BOB));
        assertTrue(asset.hasRole(asset.MINTER_ROLE(), address(this)));
        assertTrue(asset.hasRole(asset.MINTER_ROLE(), address(strategy)));
        assertTrue(!asset.hasRole(asset.MINTER_ROLE(), BOB));
    }

    function testStrategyCannotBeReplacedWhileItHoldsAssets() public {
        _deposit(ALICE, 10 * ONE_USDC);
        governance.allocate(10 * ONE_USDC);
        SimulatedStrategy replacement = new SimulatedStrategy(address(asset), address(vault));

        vm.expectRevert();
        governance.setStrategy(address(replacement));
    }

    function testRejectsStrategyForDifferentAssetOrVault() public {
        MockUSDC otherAsset = new MockUSDC(address(this));
        SimulatedStrategy wrongAsset = new SimulatedStrategy(address(otherAsset), address(vault));
        vm.expectRevert();
        governance.setStrategy(address(wrongAsset));

        NusaVault otherVault = new NusaVault(address(asset), address(governance));
        SimulatedStrategy wrongVault = new SimulatedStrategy(address(asset), address(otherVault));
        vm.expectRevert();
        governance.setStrategy(address(wrongVault));
    }

    function testAllocationAndWithdrawalPreserveVaultAccounting() public {
        uint256 depositAmount = 100 * ONE_USDC;
        _deposit(ALICE, depositAmount);
        governance.allocate(75 * ONE_USDC);

        assertEq(vault.totalAssets(), depositAmount);
        assertEq(strategy.totalAssets(), 75 * ONE_USDC);
        assertEq(asset.balanceOf(address(vault)), 25 * ONE_USDC);

        governance.withdrawFromStrategy(20 * ONE_USDC);
        assertEq(vault.totalAssets(), depositAmount);
        assertEq(asset.balanceOf(address(vault)), 45 * ONE_USDC);
        assertEq(strategy.totalAssets(), 55 * ONE_USDC);
    }

    function testWithdrawalPullsLiquidityFromStrategy() public {
        _deposit(ALICE, 100 * ONE_USDC);
        governance.allocate(100 * ONE_USDC);
        uint256 walletBefore = asset.balanceOf(ALICE);

        vm.prank(ALICE);
        vault.withdraw(60 * ONE_USDC, ALICE, ALICE);

        assertEq(asset.balanceOf(ALICE), walletBefore + 60 * ONE_USDC);
        assertEq(vault.totalAssets(), 40 * ONE_USDC);
        assertEq(strategy.totalAssets(), 40 * ONE_USDC);
    }

    function testSimulatedHarvestRaisesAssetValueAndCanBeWithdrawn() public {
        _deposit(ALICE, 100 * ONE_USDC);
        governance.allocate(100 * ONE_USDC);
        governance.harvest(5 * ONE_USDC);

        assertEq(vault.totalAssets(), 105 * ONE_USDC);
        uint256 expectedWithdrawal = vault.previewRedeem(vault.balanceOf(ALICE));
        assertTrue(expectedWithdrawal <= 105 * ONE_USDC);
        assertEq(strategy.totalAssets(), 105 * ONE_USDC);

        uint256 aliceShares = vault.balanceOf(ALICE);
        vm.prank(ALICE);
        vault.redeem(aliceShares, ALICE, ALICE);
        assertEq(vault.totalAssets(), 105 * ONE_USDC - expectedWithdrawal);
        assertEq(asset.balanceOf(ALICE), 9_900 * ONE_USDC + expectedWithdrawal);
    }

    function testDonationDoesNotCauseVictimToReceiveZeroShares() public {
        _deposit(ALICE, ONE_USDC);
        vm.prank(ALICE);
        assertTrue(asset.transfer(address(vault), 1_000 * ONE_USDC));

        uint256 victimDeposit = 100 * ONE_USDC;
        uint256 previewShares = vault.previewDeposit(victimDeposit);
        assertTrue(previewShares > 0);
        _deposit(BOB, victimDeposit);
        assertEq(vault.balanceOf(BOB), previewShares);
    }

    function testFuzzDepositAndRedeem(uint96 rawAmount) public {
        uint256 amount = ONE_USDC + (uint256(rawAmount) % (1_000 * ONE_USDC));
        uint256 shares = _deposit(ALICE, amount);
        uint256 beforeBalance = asset.balanceOf(ALICE);

        vm.prank(ALICE);
        uint256 assetsOut = vault.redeem(shares, ALICE, ALICE);

        assertEq(assetsOut, amount);
        assertEq(asset.balanceOf(ALICE), beforeBalance + amount);
        assertEq(vault.totalAssets(), 0);
        assertEq(vault.totalSupply(), 0);
    }

    function testFuzzDepositPreviewMatchesMintedShares(uint96 rawAmount) public {
        uint256 amount = 1 + (uint256(rawAmount) % (1_000 * ONE_USDC));
        uint256 previewShares = vault.previewDeposit(amount);

        uint256 actualShares = _deposit(ALICE, amount);

        assertEq(actualShares, previewShares);
        assertEq(vault.convertToAssets(actualShares), amount);
    }

    function _deposit(address user, uint256 amount) private returns (uint256 shares) {
        vm.startPrank(user);
        asset.approve(address(vault), amount);
        shares = vault.deposit(amount, user);
        vm.stopPrank();
    }
}
