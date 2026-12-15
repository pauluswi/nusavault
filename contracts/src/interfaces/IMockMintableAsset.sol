// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IMockMintableAsset {
    function mint(address account, uint256 amount) external;
}
