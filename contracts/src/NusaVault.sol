// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { ERC4626 } from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { Pausable } from "@openzeppelin/contracts/utils/Pausable.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import { IStrategyAdapter } from "./interfaces/IStrategyAdapter.sol";

/// @notice ERC-4626 vault for the local NusaVault demonstration.
/// @dev The configured strategy is a local mock and does not generate real yield.
contract NusaVault is ERC4626, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    address public immutable governance;
    IStrategyAdapter public strategy;

    error OnlyGovernance(address caller);
    error ZeroAmount();
    error StrategyNotConfigured();
    error StrategyHasAssets(uint256 assets);
    error InvalidStrategy(address strategy);
    error InsufficientIdleAssets(uint256 requested, uint256 available);

    event StrategyUpdated(address indexed oldStrategy, address indexed newStrategy);
    event StrategyAllocated(uint256 assets);
    event StrategyWithdrawn(uint256 assets);
    event StrategyHarvested(uint256 simulatedYield);

    modifier onlyGovernance() {
        if (msg.sender != governance) revert OnlyGovernance(msg.sender);
        _;
    }

    constructor(address asset_, address governance_)
        ERC20("NusaVault Mock USDC", "nvUSDC")
        ERC4626(IERC20(asset_))
    {
        require(asset_.code.length > 0, "Vault: asset is not a contract");
        require(governance_.code.length > 0, "Vault: governance is not a contract");
        governance = governance_;
    }

    /// @dev A share precision offset strengthens OpenZeppelin's virtual-share defense.
    function _decimalsOffset() internal pure override returns (uint8) {
        return 3;
    }

    function totalAssets() public view override returns (uint256) {
        uint256 idleAssets = IERC20(asset()).balanceOf(address(this));
        IStrategyAdapter activeStrategy = strategy;
        return
            idleAssets + (address(activeStrategy) == address(0) ? 0 : activeStrategy.totalAssets());
    }

    function maxDeposit(address receiver) public view override returns (uint256) {
        return paused() ? 0 : super.maxDeposit(receiver);
    }

    function maxMint(address receiver) public view override returns (uint256) {
        return paused() ? 0 : super.maxMint(receiver);
    }

    function setPaused(bool shouldPause) external onlyGovernance {
        if (shouldPause) _pause();
        else _unpause();
    }

    function setStrategy(address newStrategy) external onlyGovernance {
        IStrategyAdapter previous = strategy;
        if (address(previous) != address(0)) {
            uint256 remainingAssets = previous.totalAssets();
            if (remainingAssets != 0) revert StrategyHasAssets(remainingAssets);
        }

        if (newStrategy != address(0)) {
            if (newStrategy.code.length == 0) revert InvalidStrategy(newStrategy);
            IStrategyAdapter candidate = IStrategyAdapter(newStrategy);
            if (candidate.asset() != address(asset()) || candidate.vault() != address(this)) {
                revert InvalidStrategy(newStrategy);
            }
        }

        strategy = IStrategyAdapter(newStrategy);
        emit StrategyUpdated(address(previous), newStrategy);
    }

    function allocate(uint256 assets) external onlyGovernance nonReentrant whenNotPaused {
        if (assets == 0) revert ZeroAmount();
        IStrategyAdapter activeStrategy = strategy;
        if (address(activeStrategy) == address(0)) revert StrategyNotConfigured();

        uint256 available = IERC20(asset()).balanceOf(address(this));
        if (assets > available) revert InsufficientIdleAssets(assets, available);

        IERC20(asset()).forceApprove(address(activeStrategy), assets);
        activeStrategy.deposit(assets);
        IERC20(asset()).forceApprove(address(activeStrategy), 0);
        emit StrategyAllocated(assets);
    }

    function withdrawFromStrategy(uint256 assets) external onlyGovernance nonReentrant {
        IStrategyAdapter activeStrategy = strategy;
        if (address(activeStrategy) == address(0)) revert StrategyNotConfigured();
        activeStrategy.withdraw(assets, address(this));
        emit StrategyWithdrawn(assets);
    }

    function harvestStrategy(uint256 simulatedYield)
        external
        onlyGovernance
        nonReentrant
        whenNotPaused
    {
        IStrategyAdapter activeStrategy = strategy;
        if (address(activeStrategy) == address(0)) revert StrategyNotConfigured();
        activeStrategy.harvest(simulatedYield);
        emit StrategyHarvested(simulatedYield);
    }

    function _deposit(address caller, address receiver, uint256 assets, uint256 shares)
        internal
        override
        nonReentrant
    {
        // Rejecting a zero asset or share amount is an intentional input boundary.
        // slither-disable-next-line incorrect-equality
        if (assets == 0 || shares == 0) revert ZeroAmount();
        super._deposit(caller, receiver, assets, shares);
    }

    function _withdraw(
        address caller,
        address receiver,
        address owner,
        uint256 assets,
        uint256 shares
    ) internal override nonReentrant {
        // ERC-4626 redeem may legitimately round a tiny share amount down to zero assets.
        // slither-disable-next-line incorrect-equality
        if (shares == 0) revert ZeroAmount();

        uint256 idleAssets = IERC20(asset()).balanceOf(address(this));
        if (idleAssets < assets) {
            IStrategyAdapter activeStrategy = strategy;
            if (address(activeStrategy) == address(0)) revert StrategyNotConfigured();
            activeStrategy.withdraw(assets - idleAssets, address(this));
        }

        super._withdraw(caller, receiver, owner, assets, shares);
    }
}
