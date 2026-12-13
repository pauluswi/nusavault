package com.nusavault.application;

import com.nusavault.api.BlockBatchRequest;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.ChainEventType;
import com.nusavault.domain.IndexBatchResult;
import com.nusavault.domain.IndexedBlock;
import com.nusavault.domain.IndexedChainEvent;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class EventIndexService {
    private static final BigInteger UINT256_MAX = BigInteger.ONE.shiftLeft(256).subtract(BigInteger.ONE);
    private static final Pattern HASH = Pattern.compile("0x[0-9a-fA-F]{64}");
    private static final Pattern ADDRESS = Pattern.compile("0x[0-9a-fA-F]{40}");

    private final ChainEventRepository repository;

    public EventIndexService(ChainEventRepository repository) {
        this.repository = repository;
    }

    public IndexBatchResult ingest(BlockBatchRequest request) {
        if (request.chainId() <= 0) {
            throw new IllegalArgumentException("chainId must be positive");
        }
        if (request.blocks().isEmpty() || request.blocks().size() > 500) {
            throw new IllegalArgumentException("A batch must contain between 1 and 500 blocks");
        }

        List<IndexedBlock> blocks = new ArrayList<>();
        long previousNumber = request.blocks().getFirst().number() - 1;
        for (BlockBatchRequest.BlockInput input : request.blocks()) {
            if (input.number() != previousNumber + 1) {
                throw new IllegalArgumentException("Blocks in a batch must be consecutive and ascending");
            }
            previousNumber = input.number();
            String hash = normalizeHash(input.hash(), "block hash");
            String parentHash = normalizeHash(input.parentHash(), "parent hash");
            List<IndexedChainEvent> events = new ArrayList<>();
            for (BlockBatchRequest.EventInput event : input.events()) {
                if (event.logIndex() < 0) {
                    throw new IllegalArgumentException("logIndex cannot be negative");
                }
                ChainEventType type;
                try {
                    type = ChainEventType.valueOf(event.type().toUpperCase(Locale.ROOT));
                } catch (RuntimeException exception) {
                    throw new IllegalArgumentException("Unsupported event type: " + event.type());
                }
                events.add(new IndexedChainEvent(
                        request.chainId(),
                        input.number(),
                        hash,
                        normalizeHash(event.transactionHash(), "transaction hash"),
                        event.logIndex(),
                        normalizeAddress(event.vaultAddress(), "vault address"),
                        type,
                        normalizeAddress(event.actor(), "actor address"),
                        parseUint256(event.assetAmount(), "assetAmount"),
                        parseUint256(event.shareAmount(), "shareAmount"),
                        input.timestamp()));
            }
            blocks.add(new IndexedBlock(input.number(), hash, parentHash, input.timestamp(), events));
        }
        return repository.ingest(request.chainId(), blocks);
    }

    public static String normalizeAddress(String value, String label) {
        if (value == null || !ADDRESS.matcher(value).matches()) {
            throw new IllegalArgumentException(label + " must be a 20-byte hex address");
        }
        return value.toLowerCase(Locale.ROOT);
    }

    private String normalizeHash(String value, String label) {
        if (value == null || !HASH.matcher(value).matches()) {
            throw new IllegalArgumentException(label + " must be a 32-byte hex value");
        }
        return value.toLowerCase(Locale.ROOT);
    }

    private BigInteger parseUint256(String value, String label) {
        if (value == null || !value.matches("[0-9]{1,78}")) {
            throw new IllegalArgumentException(label + " must be a decimal uint256 string");
        }
        BigInteger parsed = new BigInteger(value);
        if (parsed.compareTo(UINT256_MAX) > 0) {
            throw new IllegalArgumentException(label + " exceeds uint256");
        }
        return parsed;
    }
}
