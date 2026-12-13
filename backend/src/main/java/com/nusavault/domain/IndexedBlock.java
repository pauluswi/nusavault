package com.nusavault.domain;

import java.time.Instant;
import java.util.List;

public record IndexedBlock(
        long number, String hash, String parentHash, Instant timestamp, List<IndexedChainEvent> events) {
    public IndexedBlock {
        events = List.copyOf(events);
    }
}
