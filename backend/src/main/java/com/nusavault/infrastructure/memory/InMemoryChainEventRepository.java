package com.nusavault.infrastructure.memory;

import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.ChainEventType;
import com.nusavault.domain.IndexBatchResult;
import com.nusavault.domain.IndexCheckpoint;
import com.nusavault.domain.IndexedBlock;
import com.nusavault.domain.IndexedChainEvent;
import com.nusavault.domain.IndexingConflictException;
import com.nusavault.domain.VaultProjection;
import java.math.BigInteger;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.Optional;
import java.util.TreeMap;
import java.util.TreeSet;
import org.springframework.stereotype.Repository;

@Repository
public class InMemoryChainEventRepository implements ChainEventRepository {
    private final Map<Long, NavigableMap<Long, IndexedBlock>> chains = new HashMap<>();

    @Override
    public synchronized IndexBatchResult ingest(long chainId, List<IndexedBlock> incomingBlocks) {
        NavigableMap<Long, IndexedBlock> working = new TreeMap<>(chains.getOrDefault(chainId, new TreeMap<>()));
        int indexedEvents = 0;
        int duplicateEvents = 0;
        int reorganizations = 0;

        for (IndexedBlock incoming : incomingBlocks) {
            IndexedBlock existing = working.get(incoming.number());
            if (existing != null && existing.hash().equalsIgnoreCase(incoming.hash())) {
                if (!existing.parentHash().equalsIgnoreCase(incoming.parentHash())
                        || !existing.timestamp().equals(incoming.timestamp())) {
                    throw new IndexingConflictException("A block hash was replayed with different header data");
                }
                List<IndexedChainEvent> merged = new ArrayList<>(existing.events());
                Map<String, IndexedChainEvent> known = new HashMap<>();
                merged.forEach(event -> known.put(event.key(), event));
                for (IndexedChainEvent event : incoming.events()) {
                    IndexedChainEvent previous = known.get(event.key());
                    if (previous == null) {
                        known.put(event.key(), event);
                        merged.add(event);
                        indexedEvents++;
                    } else if (previous.equals(event)) {
                        duplicateEvents++;
                    } else {
                        throw new IndexingConflictException(
                                "A transaction log key was replayed with different event data");
                    }
                }
                working.put(incoming.number(), new IndexedBlock(
                        existing.number(), existing.hash(), existing.parentHash(), existing.timestamp(), merged));
                continue;
            }

            if (existing != null) {
                working.tailMap(incoming.number(), true).clear();
                reorganizations++;
            }

            long currentHeight = working.isEmpty() ? -1 : working.lastKey();
            if (incoming.number() > currentHeight + 1) {
                throw new IndexingConflictException(
                        "Block gap: expected block " + (currentHeight + 1) + " but received " + incoming.number());
            }
            if (incoming.number() > 0) {
                IndexedBlock parent = working.get(incoming.number() - 1);
                if (parent == null || !parent.hash().equalsIgnoreCase(incoming.parentHash())) {
                    throw new IndexingConflictException(
                            "Parent hash mismatch; replay the batch beginning at the fork block");
                }
            }

            Map<String, IndexedChainEvent> eventKeys = new HashMap<>();
            for (IndexedChainEvent event : incoming.events()) {
                boolean alreadyIndexedOnAnotherBlock = working.values().stream()
                        .filter(block -> block.number() != incoming.number())
                        .flatMap(block -> block.events().stream())
                        .anyMatch(indexed -> indexed.key().equals(event.key()));
                if (alreadyIndexedOnAnotherBlock) {
                    throw new IndexingConflictException(
                            "A transaction log key is already indexed on a different canonical block");
                }
                IndexedChainEvent duplicate = eventKeys.putIfAbsent(event.key(), event);
                if (duplicate != null) {
                    if (!duplicate.equals(event)) {
                        throw new IndexingConflictException("Conflicting transaction log in block " + incoming.number());
                    }
                    duplicateEvents++;
                } else {
                    indexedEvents++;
                }
            }
            working.put(incoming.number(), new IndexedBlock(
                    incoming.number(), incoming.hash(), incoming.parentHash(), incoming.timestamp(),
                    new ArrayList<>(eventKeys.values())));
        }

        chains.put(chainId, working);
        IndexCheckpoint checkpoint = checkpointFor(chainId, working);
        return new IndexBatchResult(
                chainId, incomingBlocks.size(), indexedEvents, duplicateEvents, reorganizations, checkpoint);
    }

    @Override
    public synchronized int rollbackFromBlock(long chainId, long blockNumber) {
        NavigableMap<Long, IndexedBlock> blocks = chains.get(chainId);
        if (blocks == null || blockNumber < 0) {
            return 0;
        }
        int removed = blocks.tailMap(blockNumber, true).size();
        blocks.tailMap(blockNumber, true).clear();
        if (blocks.isEmpty()) {
            chains.remove(chainId);
        }
        return removed;
    }

    @Override
    public synchronized Optional<IndexCheckpoint> checkpoint(long chainId) {
        NavigableMap<Long, IndexedBlock> blocks = chains.get(chainId);
        return blocks == null || blocks.isEmpty()
                ? Optional.empty()
                : Optional.of(checkpointFor(chainId, blocks));
    }

    @Override
    public synchronized List<IndexedChainEvent> events(long chainId, String vaultAddress, int limit) {
        NavigableMap<Long, IndexedBlock> blocks = chains.getOrDefault(chainId, new TreeMap<>());
        return blocks.descendingMap().values().stream()
                .flatMap(block -> block.events().stream())
                .filter(event -> event.vaultAddress().equalsIgnoreCase(vaultAddress))
                .sorted((left, right) -> {
                    int byBlock = Long.compare(right.blockNumber(), left.blockNumber());
                    return byBlock != 0 ? byBlock : Integer.compare(right.logIndex(), left.logIndex());
                })
                .limit(limit)
                .toList();
    }

    @Override
    public synchronized List<String> vaults(long chainId) {
        NavigableMap<Long, IndexedBlock> blocks = chains.getOrDefault(chainId, new TreeMap<>());
        TreeSet<String> addresses = new TreeSet<>();
        blocks.values().forEach(block -> block.events().forEach(event -> addresses.add(event.vaultAddress())));
        return List.copyOf(addresses);
    }

    @Override
    public synchronized VaultProjection projection(long chainId, String vaultAddress) {
        List<IndexedChainEvent> events = events(chainId, vaultAddress, Integer.MAX_VALUE);
        BigInteger deposited = BigInteger.ZERO;
        BigInteger withdrawn = BigInteger.ZERO;
        BigInteger sharesIn = BigInteger.ZERO;
        BigInteger sharesOut = BigInteger.ZERO;
        for (IndexedChainEvent event : events) {
            if (event.type() == ChainEventType.DEPOSIT) {
                deposited = deposited.add(event.assetAmount());
                sharesIn = sharesIn.add(event.shareAmount());
            } else if (event.type() == ChainEventType.WITHDRAW) {
                withdrawn = withdrawn.add(event.assetAmount());
                sharesOut = sharesOut.add(event.shareAmount());
            }
        }
        return new VaultProjection(
                chainId,
                vaultAddress,
                deposited,
                withdrawn,
                deposited.subtract(withdrawn),
                sharesIn.subtract(sharesOut),
                events.size(),
                checkpoint(chainId).map(IndexCheckpoint::lastIndexedBlock).orElse(-1L));
    }

    private IndexCheckpoint checkpointFor(long chainId, NavigableMap<Long, IndexedBlock> blocks) {
        IndexedBlock last = blocks.lastEntry().getValue();
        return new IndexCheckpoint(chainId, last.number(), last.hash(), Instant.now());
    }
}
