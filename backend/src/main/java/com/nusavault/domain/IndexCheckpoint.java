package com.nusavault.domain;

import java.time.Instant;

public record IndexCheckpoint(long chainId, long lastIndexedBlock, String lastBlockHash, Instant updatedAt) {}
