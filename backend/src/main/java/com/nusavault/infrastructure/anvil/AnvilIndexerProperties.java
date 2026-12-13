package com.nusavault.infrastructure.anvil;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "nusavault.indexer.anvil")
public record AnvilIndexerProperties(
        boolean enabled,
        Path deploymentFile,
        long pollIntervalMs,
        int maxBlocksPerBatch,
        int reorgLookbackBlocks,
        long retryBaseDelayMs,
        long retryMaxDelayMs) {}
