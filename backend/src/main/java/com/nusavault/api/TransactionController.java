package com.nusavault.api;

import com.nusavault.application.EventIndexService;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.IndexedChainEvent;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.NoSuchElementException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionController {
    private final ChainEventRepository repository;

    public TransactionController(ChainEventRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public TransactionPage transactions(
            @RequestParam(defaultValue = "31337") long chainId,
            @RequestParam(required = false) String vaultAddress,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        if (chainId <= 0 || page < 0 || size < 1 || size > 200) {
            throw new IllegalArgumentException("Use a positive chainId, page >= 0, and size between 1 and 200");
        }
        List<IndexedChainEvent> all = events(chainId, vaultAddress);
        long offset = (long) page * size;
        List<IndexedChainEvent> events = offset >= all.size()
                ? List.of()
                : all.subList((int) offset, Math.min(all.size(), (int) offset + size));
        List<IndexedEventResponse> items = events.stream().map(IndexedEventResponse::from).toList();
        return new TransactionPage(chainId, page, size, all.size(), items);
    }

    @GetMapping("/{transactionHash}")
    public List<IndexedEventResponse> transaction(
            @PathVariable String transactionHash,
            @RequestParam(defaultValue = "31337") long chainId) {
        String hash = transactionHash.toLowerCase();
        List<IndexedChainEvent> matches = events(chainId, null).stream()
                .filter(event -> event.transactionHash().equals(hash))
                .toList();
        if (matches.isEmpty()) {
            throw new NoSuchElementException("Transaction was not found in the in-memory index");
        }
        return matches.stream().map(IndexedEventResponse::from).toList();
    }

    private List<IndexedChainEvent> events(long chainId, String vaultAddress) {
        if (vaultAddress != null) {
            String address = EventIndexService.normalizeAddress(vaultAddress, "vault address");
            return repository.events(chainId, address, Integer.MAX_VALUE);
        }
        List<IndexedChainEvent> events = new ArrayList<>();
        for (String address : repository.vaults(chainId)) {
            events.addAll(repository.events(chainId, address, Integer.MAX_VALUE));
        }
        events.sort(Comparator.comparingLong(IndexedChainEvent::blockNumber)
                .thenComparingInt(IndexedChainEvent::logIndex)
                .reversed());
        return List.copyOf(events);
    }

    public record TransactionPage(
            long chainId, int page, int size, long totalItems, List<IndexedEventResponse> items) {}

    public record IndexedEventResponse(
            long chainId,
            long blockNumber,
            String blockHash,
            String transactionHash,
            int logIndex,
            String vaultAddress,
            String type,
            String actor,
            String assetAmount,
            String shareAmount,
            java.time.Instant timestamp) {
        private static IndexedEventResponse from(IndexedChainEvent event) {
            return new IndexedEventResponse(
                    event.chainId(),
                    event.blockNumber(),
                    event.blockHash(),
                    event.transactionHash(),
                    event.logIndex(),
                    event.vaultAddress(),
                    event.type().name(),
                    event.actor(),
                    event.assetAmount().toString(),
                    event.shareAmount().toString(),
                    event.timestamp());
        }
    }
}
