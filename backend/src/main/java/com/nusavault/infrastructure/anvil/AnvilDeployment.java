package com.nusavault.infrastructure.anvil;

public record AnvilDeployment(
        long chainId,
        String rpcUrl,
        String deployer,
        String asset,
        String vault,
        String governance,
        String strategy) {}
