package com.nusavault.api;

import com.nusavault.application.EventIndexService;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.IndexBatchResult;
import com.nusavault.domain.IndexCheckpoint;
import com.nusavault.infrastructure.anvil.AnvilIndexerStatus;
import jakarta.validation.Valid;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/indexer")
public class IndexerController {
    private final EventIndexService indexService;
    private final ChainEventRepository repository;
    private final AnvilIndexerStatus anvilIndexerStatus;

    public IndexerController(
            EventIndexService indexService,
            ChainEventRepository repository,
            AnvilIndexerStatus anvilIndexerStatus) {
        this.indexService = indexService;
        this.repository = repository;
        this.anvilIndexerStatus = anvilIndexerStatus;
    }

    @PostMapping("/batches")
    public IndexBatchResult ingest(@Valid @RequestBody BlockBatchRequest request) {
        return indexService.ingest(request);
    }

    @GetMapping("/checkpoints/{chainId}")
    public IndexCheckpoint checkpoint(@PathVariable long chainId) {
        if (chainId <= 0) {
            throw new IllegalArgumentException("chainId must be positive");
        }
        return repository.checkpoint(chainId)
                .orElseGet(() -> new IndexCheckpoint(chainId, -1, "", Instant.EPOCH));
    }

    @GetMapping("/status")
    public AnvilIndexerStatus.Snapshot status() {
        return anvilIndexerStatus.current();
    }
}
