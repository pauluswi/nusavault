package com.nusavault.infrastructure.anvil;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nusavault.api.BlockBatchRequest;
import com.nusavault.application.EventIndexService;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.ChainEventType;
import com.nusavault.domain.IndexBatchResult;
import com.nusavault.domain.IndexCheckpoint;
import com.nusavault.domain.IndexedBlock;
import com.nusavault.domain.IndexedChainEvent;
import java.io.IOException;
import java.math.BigInteger;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class AnvilEventIndexer {
    private static final Logger LOGGER = LoggerFactory.getLogger(AnvilEventIndexer.class);
    private static final long EXPECTED_CHAIN_ID = 31337;
    private static final String DEPOSIT_TOPIC = "0xdcbc1c05240f31ff3ad067ef1ee35ce4997762752e3a095284754544f4c709d7";
    private static final String WITHDRAW_TOPIC = "0xfbde797d201c681b91056529119e0b02407c7bb96a4a2c75c01fc9667232c8db";
    private static final String ALLOCATE_TOPIC = "0xecd4d49158842c225ce05f1c36e0ce1ff161b77a305d6be000a9c333765f9258";
    private static final String HARVEST_TOPIC = "0x9c6960ca980a9521fad62fa5dd8538952b668c7f826b57272b3240f5a22605b6";
    private static final String PAUSED_TOPIC = "0x62e78cea01bee320cd4e420270b5ea74000d11b0c9f74754ebdbfc544b05a258";
    private static final String UNPAUSED_TOPIC = "0x5db9ee0a495bf2e6ff9c91a7834c1ba4fdd244a5e8aa4e537bd38aeae4b073aa";

    private final AnvilIndexerProperties properties;
    private final ObjectMapper objectMapper;
    private final ChainEventRepository repository;
    private final EventIndexService eventIndexService;
    private final AnvilIndexerStatus status;
    private final AtomicBoolean polling = new AtomicBoolean();

    private volatile long retryAtMillis;
    private volatile int consecutiveFailures;
    private volatile long lastChainId;
    private volatile long lastCheckpoint = -1;
    private volatile long lastHead = -1;

    public AnvilEventIndexer(
            AnvilIndexerProperties properties,
            ObjectMapper objectMapper,
            ChainEventRepository repository,
            EventIndexService eventIndexService,
            AnvilIndexerStatus status) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.repository = repository;
        this.eventIndexService = eventIndexService;
        this.status = status;
    }

    @Scheduled(fixedDelayString = "${nusavault.indexer.anvil.poll-interval-ms:2000}")
    public void poll() {
        if (!properties.enabled() || !polling.compareAndSet(false, true)) {
            return;
        }
        try {
            if (System.currentTimeMillis() < retryAtMillis) {
                return;
            }
            pollAnvil();
            consecutiveFailures = 0;
            retryAtMillis = 0;
        } catch (Exception exception) {
            consecutiveFailures++;
            long multiplier = 1L << Math.min(consecutiveFailures - 1, 20);
            long delay = Math.min(properties.retryMaxDelayMs(), properties.retryBaseDelayMs() * multiplier);
            retryAtMillis = System.currentTimeMillis() + delay;
            String message = exception.getMessage() == null ? exception.getClass().getSimpleName() : exception.getMessage();
            status.retrying(
                    lastChainId,
                    lastCheckpoint,
                    lastHead,
                    consecutiveFailures,
                    Instant.ofEpochMilli(retryAtMillis),
                    message);
            LOGGER.warn("Anvil event poll failed; retrying in {} ms: {}", delay, message);
        } finally {
            polling.set(false);
        }
    }

    private void pollAnvil() throws IOException {
        Path deploymentFile = resolveDeploymentFile();
        if (!Files.isRegularFile(deploymentFile)) {
            status.waiting("No deployment file at " + deploymentFile + "; start local-demo.sh first");
            return;
        }
        AnvilDeployment deployment = objectMapper.readValue(deploymentFile.toFile(), AnvilDeployment.class);
        if (deployment.chainId() != EXPECTED_CHAIN_ID) {
            throw new IllegalArgumentException("Deployment is not the local Anvil chain 31337");
        }
        lastChainId = deployment.chainId();
        String vault = EventIndexService.normalizeAddress(deployment.vault(), "deployed vault");
        AnvilJsonRpcClient rpc = new AnvilJsonRpcClient(objectMapper, deployment.rpcUrl());
        long rpcChainId = parseQuantity(rpc.call("eth_chainId", arrayParams()).asText()).longValueExact();
        if (rpcChainId != deployment.chainId()) {
            throw new IllegalStateException("Deployment chain ID does not match the configured Anvil RPC");
        }
        long head = parseQuantity(rpc.call("eth_blockNumber", arrayParams()).asText()).longValueExact();
        lastHead = head;

        Optional<IndexCheckpoint> checkpoint = repository.checkpoint(deployment.chainId());
        if (checkpoint.isPresent() && head < checkpoint.get().lastIndexedBlock()) {
            repository.rollbackFromBlock(deployment.chainId(), head + 1);
            checkpoint = repository.checkpoint(deployment.chainId());
        }
        long checkpointHeight = checkpoint.map(IndexCheckpoint::lastIndexedBlock).orElse(-1L);
        long maxRange = Math.max(1, Math.min(properties.maxBlocksPerBatch(), 500));
        long lookback = Math.min(Math.max(0, properties.reorgLookbackBlocks()), maxRange - 1);
        long from = checkpointHeight < 0 ? 0 : Math.max(0, checkpointHeight - lookback);
        if (head < from) {
            from = 0;
        }
        lastCheckpoint = checkpointHeight;
        status.syncing(deployment.chainId(), checkpointHeight, head);

        if (from <= head) {
            long to = Math.min(head, from + maxRange - 1);
            List<BlockHeader> headers = readHeaders(rpc, from, to);
            Map<Long, BlockHeader> headersByNumber = new HashMap<>();
            headers.forEach(header -> headersByNumber.put(header.number(), header));
            Map<Long, List<IndexedChainEvent>> logs = readVaultEvents(
                    rpc, deployment, vault, headersByNumber, from, to);
            List<BlockBatchRequest.BlockInput> inputs = headers.stream()
                    .map(header -> new BlockBatchRequest.BlockInput(
                            header.number(),
                            header.hash(),
                            header.parentHash(),
                            header.timestamp(),
                            logs.getOrDefault(header.number(), List.of()).stream()
                                    .map(event -> new BlockBatchRequest.EventInput(
                                            event.logIndex(),
                                            event.transactionHash(),
                                            event.vaultAddress(),
                                            event.type().name(),
                                            event.actor(),
                                            event.assetAmount().toString(),
                                            event.shareAmount().toString()))
                                    .toList()))
                    .toList();
            IndexBatchResult result = eventIndexService.ingest(new BlockBatchRequest(deployment.chainId(), inputs));
            lastCheckpoint = result.checkpoint().lastIndexedBlock();
        } else {
            lastCheckpoint = checkpointHeight;
        }
        if (lastCheckpoint < head) {
            status.syncing(deployment.chainId(), lastCheckpoint, head);
        } else {
            status.connected(deployment.chainId(), lastCheckpoint, head, consecutiveFailures);
        }
    }

    private Path resolveDeploymentFile() {
        Path configured = properties.deploymentFile();
        if (configured.isAbsolute()) {
            return configured.normalize();
        }
        Path workingDirectory = Path.of("").toAbsolutePath();
        Path direct = workingDirectory.resolve(configured).normalize();
        if (Files.isRegularFile(direct)) {
            return direct;
        }
        Path parent = workingDirectory.getParent();
        if (parent != null) {
            Path fromParent = parent.resolve(configured).normalize();
            if (Files.isRegularFile(fromParent)) {
                return fromParent;
            }
        }
        return direct;
    }

    private List<BlockHeader> readHeaders(AnvilJsonRpcClient rpc, long from, long to) {
        List<BlockHeader> headers = new ArrayList<>((int) (to - from + 1));
        for (long number = from; number <= to; number++) {
            ArrayNode params = objectMapper.createArrayNode();
            params.add(quantity(number));
            params.add(false);
            JsonNode block = rpc.call("eth_getBlockByNumber", params);
            headers.add(new BlockHeader(
                    number,
                    block.path("hash").asText().toLowerCase(),
                    block.path("parentHash").asText().toLowerCase(),
                    Instant.ofEpochSecond(parseQuantity(block.path("timestamp").asText()).longValueExact())));
        }
        return headers;
    }

    private Map<Long, List<IndexedChainEvent>> readVaultEvents(
            AnvilJsonRpcClient rpc,
            AnvilDeployment deployment,
            String vault,
            Map<Long, BlockHeader> headers,
            long from,
            long to) {
        ObjectNode filter = objectMapper.createObjectNode();
        filter.put("fromBlock", quantity(from));
        filter.put("toBlock", quantity(to));
        filter.put("address", vault);
        ArrayNode params = objectMapper.createArrayNode().add(filter);
        JsonNode logs = rpc.call("eth_getLogs", params);
        Map<Long, List<IndexedChainEvent>> events = new HashMap<>();
        for (JsonNode log : logs) {
            long logBlock = parseQuantity(log.path("blockNumber").asText()).longValueExact();
            BlockHeader header = headers.get(logBlock);
            if (header == null || !header.hash().equalsIgnoreCase(log.path("blockHash").asText())) {
                throw new IllegalStateException("Anvil chain changed during log retrieval; poll will retry");
            }
            IndexedChainEvent event = decodeLog(log, deployment, vault);
            if (event != null) {
                events.computeIfAbsent(event.blockNumber(), ignored -> new ArrayList<>()).add(event);
            }
        }
        return events;
    }

    private IndexedChainEvent decodeLog(JsonNode log, AnvilDeployment deployment, String vault) {
        JsonNode topics = log.path("topics");
        if (!topics.isArray() || topics.isEmpty()) {
            return null;
        }
        String signature = topics.get(0).asText().toLowerCase();
        String type;
        String actor;
        BigInteger assets = BigInteger.ZERO;
        BigInteger shares = BigInteger.ZERO;
        String data = log.path("data").asText();
        if (signature.equals(DEPOSIT_TOPIC)) {
            type = "DEPOSIT";
            actor = indexedAddress(topics, 2);
            assets = dataWord(data, 0);
            shares = dataWord(data, 1);
        } else if (signature.equals(WITHDRAW_TOPIC)) {
            type = "WITHDRAW";
            actor = indexedAddress(topics, 3);
            assets = dataWord(data, 0);
            shares = dataWord(data, 1);
        } else if (signature.equals(ALLOCATE_TOPIC)) {
            type = "ALLOCATE";
            actor = EventIndexService.normalizeAddress(deployment.governance(), "deployed governance");
            assets = dataWord(data, 0);
        } else if (signature.equals(HARVEST_TOPIC)) {
            type = "HARVEST";
            actor = EventIndexService.normalizeAddress(deployment.governance(), "deployed governance");
            assets = dataWord(data, 0);
        } else if (signature.equals(PAUSED_TOPIC)) {
            type = "PAUSE";
            actor = dataAddress(data);
        } else if (signature.equals(UNPAUSED_TOPIC)) {
            type = "UNPAUSE";
            actor = dataAddress(data);
        } else {
            return null;
        }
        return new IndexedChainEvent(
                deployment.chainId(),
                parseQuantity(log.path("blockNumber").asText()).longValueExact(),
                log.path("blockHash").asText().toLowerCase(),
                log.path("transactionHash").asText().toLowerCase(),
                parseQuantity(log.path("logIndex").asText()).intValueExact(),
                vault,
                ChainEventType.valueOf(type),
                actor,
                assets,
                shares,
                Instant.EPOCH);
    }

    private String indexedAddress(JsonNode topics, int index) {
        if (topics.size() <= index) {
            throw new IllegalStateException("Anvil log is missing an indexed address topic");
        }
        String topic = topics.get(index).asText();
        if (topic.length() != 66) {
            throw new IllegalStateException("Anvil log contains an invalid address topic");
        }
        return EventIndexService.normalizeAddress("0x" + topic.substring(26), "indexed actor");
    }

    private BigInteger dataWord(String data, int index) {
        String hex = data.startsWith("0x") ? data.substring(2) : data;
        int start = index * 64;
        int end = start + 64;
        if (hex.length() < end) {
            throw new IllegalStateException("Anvil log data is too short to decode");
        }
        return new BigInteger(hex.substring(start, end), 16);
    }

    private String dataAddress(String data) {
        String hex = data.startsWith("0x") ? data.substring(2) : data;
        if (hex.length() < 64) {
            throw new IllegalStateException("Anvil log data is too short to decode an address");
        }
        return EventIndexService.normalizeAddress("0x" + hex.substring(24, 64), "event actor");
    }

    private ArrayNode arrayParams(String... values) {
        ArrayNode params = objectMapper.createArrayNode();
        for (String value : values) {
            params.add(value);
        }
        return params;
    }

    private String quantity(long value) {
        return "0x" + Long.toHexString(value);
    }

    private BigInteger parseQuantity(String value) {
        if (value == null || !value.startsWith("0x")) {
            throw new IllegalStateException("Invalid JSON-RPC quantity: " + value);
        }
        return new BigInteger(value.substring(2).isEmpty() ? "0" : value.substring(2), 16);
    }

    private record BlockHeader(long number, String hash, String parentHash, Instant timestamp) {}
}
