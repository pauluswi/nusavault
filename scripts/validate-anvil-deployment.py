#!/usr/bin/env python3
"""Validate the generated local Anvil deployment before starting the UI/backend."""

import json
import re
import sys
import urllib.error
import urllib.request
from urllib.parse import urlsplit


def fail(message: str) -> None:
    print(f"Invalid Anvil deployment: {message}", file=sys.stderr)
    raise SystemExit(1)


def rpc_call(rpc_url: str, method: str, params: list[object]) -> object:
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    request = urllib.request.Request(
        rpc_url, data=body, headers={"Content-Type": "application/json"}
    )
    try:
        with urllib.request.urlopen(request, timeout=2) as response:
            result = json.load(response)
    except (OSError, urllib.error.URLError, json.JSONDecodeError) as error:
        fail(f"RPC call {method} failed: {error}")
    if "error" in result:
        fail(f"RPC call {method} returned an error: {result['error']}")
    return result.get("result")


def loopback_url(value: object) -> bool:
    if not isinstance(value, str):
        return False
    try:
        parsed = urlsplit(value)
        return (
            parsed.scheme == "http"
            and parsed.hostname in {"127.0.0.1", "localhost", "::1"}
            and parsed.port is not None
            and parsed.username is None
            and parsed.password is None
            and not parsed.path
            and not parsed.query
            and not parsed.fragment
        )
    except ValueError:
        return False


def main() -> None:
    if len(sys.argv) != 2:
        fail("usage: validate-anvil-deployment.py <deployment.json>")
    try:
        with open(sys.argv[1], encoding="utf-8") as deployment_file:
            deployment = json.load(deployment_file)
    except (OSError, json.JSONDecodeError) as error:
        fail(f"cannot read deployment JSON: {error}")

    if not isinstance(deployment, dict):
        fail("top-level JSON value must be an object")
    if deployment.get("chainId") != 31337:
        fail("chainId must be 31337")

    for field in ("rpcUrl", "apiUrl"):
        if not loopback_url(deployment.get(field)):
            fail(f"{field} must be an HTTP URL on a loopback host")

    addresses = ("deployer", "asset", "vault", "governance", "strategy")
    for field in addresses:
        address = deployment.get(field)
        if not isinstance(address, str) or not re.fullmatch(r"0x[0-9a-fA-F]{40}", address):
            fail(f"{field} must be a 20-byte hexadecimal address")
        if int(address[2:], 16) == 0:
            fail(f"{field} must not be the zero address")

    rpc_url = deployment["rpcUrl"]
    rpc_chain_id = rpc_call(rpc_url, "eth_chainId", [])
    if not isinstance(rpc_chain_id, str) or not re.fullmatch(r"0x[0-9a-fA-F]+", rpc_chain_id):
        fail("RPC returned an invalid chain ID")
    if int(rpc_chain_id, 16) != deployment["chainId"]:
        fail("configured chainId does not match the RPC endpoint")
    for field in ("asset", "vault", "governance", "strategy"):
        code = rpc_call(rpc_url, "eth_getCode", [deployment[field], "latest"])
        if not isinstance(code, str) or code in {"0x", "0x0"}:
            fail(f"{field} has no deployed contract code on the configured RPC")


if __name__ == "__main__":
    main()
