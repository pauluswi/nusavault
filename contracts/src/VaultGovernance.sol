// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { AccessControl } from "@openzeppelin/contracts/access/AccessControl.sol";

interface IManagedNusaVault {
    function governance() external view returns (address);

    function setPaused(bool shouldPause) external;

    function setStrategy(address newStrategy) external;

    function allocate(uint256 assets) external;

    function withdrawFromStrategy(uint256 assets) external;

    function harvestStrategy(uint256 simulatedYield) external;
}

/// @notice Role-gated operator for pausing and managing a NusaVault.
contract VaultGovernance is AccessControl {
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");
    bytes32 public constant STRATEGY_MANAGER_ROLE = keccak256("STRATEGY_MANAGER_ROLE");

    IManagedNusaVault public vault;

    error VaultAlreadyInitialized();
    error InvalidVault(address vault);
    error VaultNotInitialized();

    event VaultInitialized(address indexed vault);

    constructor(address admin) {
        require(admin != address(0), "Governance: zero admin");
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function initializeVault(address vault_) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (address(vault) != address(0)) revert VaultAlreadyInitialized();
        if (vault_.code.length == 0 || IManagedNusaVault(vault_).governance() != address(this)) {
            revert InvalidVault(vault_);
        }
        vault = IManagedNusaVault(vault_);
        emit VaultInitialized(vault_);
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        _requireVault().setPaused(true);
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _requireVault().setPaused(false);
    }

    function setStrategy(address strategy) external onlyRole(STRATEGY_MANAGER_ROLE) {
        _requireVault().setStrategy(strategy);
    }

    function allocate(uint256 assets) external onlyRole(STRATEGY_MANAGER_ROLE) {
        _requireVault().allocate(assets);
    }

    function withdrawFromStrategy(uint256 assets) external onlyRole(STRATEGY_MANAGER_ROLE) {
        _requireVault().withdrawFromStrategy(assets);
    }

    function harvest(uint256 simulatedYield) external onlyRole(STRATEGY_MANAGER_ROLE) {
        _requireVault().harvestStrategy(simulatedYield);
    }

    function _requireVault() private view returns (IManagedNusaVault) {
        if (address(vault) == address(0)) revert VaultNotInitialized();
        return vault;
    }
}
