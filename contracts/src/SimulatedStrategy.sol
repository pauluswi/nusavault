// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IMockMintableAsset {
    function mint(address account, uint256 amount) external;
}

/// @notice Local-only strategy. Harvested yield is minted mock collateral, not investment income.
contract SimulatedStrategy {
    using SafeERC20 for IERC20;

    address public immutable asset;
    address public immutable vault;

    error OnlyVault(address caller);
    error ZeroAmount();
    error InsufficientStrategyAssets(uint256 requested, uint256 available);

    event StrategyDeposit(uint256 assets);
    event StrategyWithdrawal(uint256 assets, address indexed receiver);
    event SimulatedYieldHarvested(uint256 assets);

    modifier onlyVault() {
        if (msg.sender != vault) revert OnlyVault(msg.sender);
        _;
    }

    constructor(address asset_, address vault_) {
        require(asset_.code.length > 0, "Strategy: asset is not a contract");
        require(vault_.code.length > 0, "Strategy: vault is not a contract");
        asset = asset_;
        vault = vault_;
    }

    function totalAssets() external view returns (uint256) {
        return IERC20(asset).balanceOf(address(this));
    }

    function deposit(uint256 assets) external onlyVault {
        if (assets == 0) revert ZeroAmount();
        IERC20(asset).safeTransferFrom(vault, address(this), assets);
        emit StrategyDeposit(assets);
    }

    function withdraw(uint256 assets, address receiver) external onlyVault {
        if (assets == 0) revert ZeroAmount();
        uint256 available = IERC20(asset).balanceOf(address(this));
        if (assets > available) revert InsufficientStrategyAssets(assets, available);
        IERC20(asset).safeTransfer(receiver, assets);
        emit StrategyWithdrawal(assets, receiver);
    }

    function harvest(uint256 simulatedYield) external onlyVault {
        if (simulatedYield == 0) revert ZeroAmount();
        IMockMintableAsset(asset).mint(address(this), simulatedYield);
        emit SimulatedYieldHarvested(simulatedYield);
    }
}
