package com.nusavault.domain;

import java.util.List;
import java.util.Optional;

public interface ChainEventRepository {
    IndexBatchResult ingest(long chainId, List<IndexedBlock> blocks);

    int rollbackFromBlock(long chainId, long blockNumber);

    Optional<IndexCheckpoint> checkpoint(long chainId);

    List<IndexedChainEvent> events(long chainId, String vaultAddress, int limit);

    List<String> vaults(long chainId);

    VaultProjection projection(long chainId, String vaultAddress);
}
