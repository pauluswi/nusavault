package com.nusavault.domain;

import java.math.BigInteger;

public record VaultProjection(
        long chainId,
        String vaultAddress,
        BigInteger totalDeposited,
        BigInteger totalWithdrawn,
        BigInteger netAssetFlow,
        BigInteger netShareFlow,
        long eventCount,
        long lastIndexedBlock) {}
