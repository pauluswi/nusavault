package com.nusavault.api;

import com.nusavault.infrastructure.anvil.AnvilIndexerStatus;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class HealthController {
    private final AnvilIndexerStatus indexerStatus;

    public HealthController(AnvilIndexerStatus indexerStatus) {
        this.indexerStatus = indexerStatus;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return new HealthResponse("UP", "in-memory", "available", indexerStatus.current().state(), Instant.now());
    }

    public record HealthResponse(
            String status, String persistence, String batchIngestion, String anvilIndexerState, Instant checkedAt) {}
}
