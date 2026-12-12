// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import { TestBase } from "./TestBase.sol";
import { MockUSDC } from "../src/MockUSDC.sol";

contract MockUSDCTest is TestBase {
    MockUSDC private token;

    function setUp() public {
        token = new MockUSDC(address(this));
    }

    function testTokenMetadataAndSixDecimals() public view {
        assertEq(uint256(token.decimals()), 6);
        assertEq(keccak256(bytes(token.symbol())), keccak256("mUSDC"));
    }

    function testAdminCanMintTestTokens() public {
        token.mint(ALICE, 25_000_000);
        assertEq(token.balanceOf(ALICE), 25_000_000);
    }

    function testUnauthorizedAccountCannotMint() public {
        vm.expectRevert();
        vm.prank(ALICE);
        token.mint(ALICE, 1_000_000);
    }

    function testMinterRoleCanBeGrantedAndRevoked() public {
        token.grantRole(token.MINTER_ROLE(), ALICE);
        vm.prank(ALICE);
        token.mint(BOB, 1_000_000);
        assertEq(token.balanceOf(BOB), 1_000_000);

        token.revokeRole(token.MINTER_ROLE(), ALICE);
        vm.expectRevert();
        vm.prank(ALICE);
        token.mint(BOB, 1);
    }
}
