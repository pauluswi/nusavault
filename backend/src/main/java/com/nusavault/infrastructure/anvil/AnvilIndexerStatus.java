package com.nusavault.infrastructure.anvil;

import java.time.Instant;
import org.springframework.stereotype.Component;

@Component
public class AnvilIndexerStatus {
    private volatile Snapshot current = new Snapshot(
            "DISABLED", null, -1, -1, 0, null, null, "Anvil polling is disabled");

    public Snapshot current() {
        return current;
    }

    public void waiting(String message) {
        current = new Snapshot("WAITING_FOR_DEPLOYMENT", null, -1, -1, 0, null, null, message);
    }

    public void syncing(long chainId, long checkpoint, long head) {
        current = new Snapshot("SYNCING", chainId, checkpoint, head, 0, null, null, "Reading local Anvil logs");
    }

    public void connected(long chainId, long checkpoint, long head, int failures) {
        current = new Snapshot(
                "CONNECTED", chainId, checkpoint, head, failures, Instant.now(), null, "In-memory projection is current");
    }

    public void retrying(long chainId, long checkpoint, long head, int failures, Instant nextRetry, String message) {
        current = new Snapshot("RETRYING", chainId, checkpoint, head, failures, null, nextRetry, message);
    }

    public record Snapshot(
            String state,
            Long chainId,
            long lastIndexedBlock,
            long chainHead,
            int consecutiveFailures,
            Instant lastSuccessfulPoll,
            Instant nextRetryAt,
            String message) {}
}
