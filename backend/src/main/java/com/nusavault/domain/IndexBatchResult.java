package com.nusavault.domain;

public record IndexBatchResult(
        long chainId,
        int processedBlocks,
        int indexedEvents,
        int duplicateEvents,
        int reorganizations,
        IndexCheckpoint checkpoint) {}
