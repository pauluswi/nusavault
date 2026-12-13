// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { MockUSDC } from "../src/MockUSDC.sol";
import { NusaVault } from "../src/NusaVault.sol";
import { SimulatedStrategy } from "../src/SimulatedStrategy.sol";
import { VaultGovernance } from "../src/VaultGovernance.sol";

interface VmDeploy {
    function envAddress(string calldata name) external view returns (address);

    function envOr(string calldata name, string calldata defaultValue)
        external
        view
        returns (string memory);

    function startBroadcast(address signer) external;

    function stopBroadcast() external;

    function writeFile(string calldata path, string calldata data) external;
}

/// @notice Deploys the local-only NusaVault stack to Anvil and writes its addresses for the UI.
contract DeployAnvil {
    VmDeploy private constant vm = VmDeploy(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant INITIAL_MOCK_USDC = 100_000_000_000;

    event DeploymentComplete(
        address indexed deployer, address asset, address vault, address governance, address strategy
    );

    function run() external {
        address deployer = vm.envAddress("ANVIL_ACCOUNT");
        string memory rpcUrl = vm.envOr("ANVIL_RPC_URL", string("http://127.0.0.1:8545"));
        string memory apiUrl = vm.envOr("NUSAVAULT_API_URL", string("http://127.0.0.1:8080"));
        vm.startBroadcast(deployer);

        MockUSDC asset = new MockUSDC(deployer);
        VaultGovernance governance = new VaultGovernance(deployer);
        NusaVault vault = new NusaVault(address(asset), address(governance));
        governance.initializeVault(address(vault));

        SimulatedStrategy strategy = new SimulatedStrategy(address(asset), address(vault));
        governance.grantRole(governance.PAUSER_ROLE(), deployer);
        governance.grantRole(governance.STRATEGY_MANAGER_ROLE(), deployer);
        governance.setStrategy(address(strategy));
        asset.grantRole(asset.MINTER_ROLE(), address(strategy));
        asset.mint(deployer, INITIAL_MOCK_USDC);

        vm.stopBroadcast();

        string memory config = string.concat(
            "{\n  \"chainId\": 31337,\n  \"rpcUrl\": \"",
            rpcUrl,
            "\",\n  \"apiUrl\": \"",
            apiUrl,
            "\",\n  \"deployer\": \"",
            _addressToString(deployer),
            "\",\n  \"asset\": \"",
            _addressToString(address(asset)),
            "\",\n  \"vault\": \"",
            _addressToString(address(vault)),
            "\",\n  \"governance\": \"",
            _addressToString(address(governance)),
            "\",\n  \"strategy\": \"",
            _addressToString(address(strategy)),
            "\"\n}\n"
        );
        vm.writeFile("deployments/anvil.json", config);

        emit DeploymentComplete(
            deployer, address(asset), address(vault), address(governance), address(strategy)
        );
    }

    function _addressToString(address account) private pure returns (string memory) {
        bytes16 alphabet = "0123456789abcdef";
        bytes20 value = bytes20(account);
        bytes memory result = new bytes(42);
        result[0] = "0";
        result[1] = "x";
        for (uint256 i; i < value.length; ++i) {
            result[2 + i * 2] = alphabet[uint8(value[i] >> 4)];
            result[3 + i * 2] = alphabet[uint8(value[i] & 0x0f)];
        }
        return string(result);
    }
}
