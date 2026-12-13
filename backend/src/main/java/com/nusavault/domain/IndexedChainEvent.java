package com.nusavault.domain;

import java.math.BigInteger;
import java.time.Instant;

public record IndexedChainEvent(
        long chainId,
        long blockNumber,
        String blockHash,
        String transactionHash,
        int logIndex,
        String vaultAddress,
        ChainEventType type,
        String actor,
        BigInteger assetAmount,
        BigInteger shareAmount,
        Instant timestamp) {
    public String key() {
        return transactionHash + ":" + logIndex;
    }
}
