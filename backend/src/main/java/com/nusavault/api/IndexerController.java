package com.nusavault.api;

import com.nusavault.application.EventIndexService;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.IndexBatchResult;
import com.nusavault.domain.IndexCheckpoint;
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

    public IndexerController(EventIndexService indexService, ChainEventRepository repository) {
        this.indexService = indexService;
        this.repository = repository;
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
}
