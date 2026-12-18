package com.nusavault.infrastructure.anvil;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nusavault.application.EventIndexService;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.IndexedChainEvent;
import com.nusavault.infrastructure.memory.InMemoryChainEventRepository;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class AnvilEventIndexerRecoveryTest {
    private static final long CHAIN_ID = 31337;
    private static final String VAULT = "0x0000000000000000000000000000000000000001";
    private static final String ACTOR_TOPIC = "0x" + "0".repeat(58) + "0a11ce";
    private static final String GENESIS_HASH = hash("aa");
    private static final String ORIGINAL_BLOCK_HASH = hash("bb");
    private static final String REORGED_BLOCK_HASH = hash("cc");
    private static final String TRANSACTION_HASH = hash("dd");
    private static final String DEPOSIT_TOPIC =
            "0xdcbc1c05240f31ff3ad067ef1ee35ce4997762752e3a095284754544f4c709d7";

    @TempDir
    Path tempDirectory;

    @Test
    void missingDeploymentWaitsWithoutCountingFailure() {
        Path deploymentFile = tempDirectory.resolve("missing.json");
        Fixture fixture = fixture(deploymentFile);

        fixture.indexer().poll();

        assertEquals("WAITING_FOR_DEPLOYMENT", fixture.status().current().state());
        assertEquals(0, fixture.status().current().consecutiveFailures());
        assertTrue(fixture.repository().events(CHAIN_ID, VAULT, 10).isEmpty());
    }

    @Test
    void malformedDeploymentIsReportedAsRetryableFailure() throws IOException {
        Path deploymentFile = tempDirectory.resolve("malformed.json");
        Files.writeString(deploymentFile, "{invalid json");
        Fixture fixture = fixture(deploymentFile);

        fixture.indexer().poll();

        assertEquals("RETRYING", fixture.status().current().state());
        assertEquals(1, fixture.status().current().consecutiveFailures());
        assertFalse(fixture.status().current().message().isBlank());
    }

    @Test
    void rpcOutageRetriesAndReturnsToConnectedAfterRpcRecovers() throws Exception {
        Path deploymentFile = tempDirectory.resolve("anvil.json");
        try (RpcStub rpc = new RpcStub()) {
            writeDeployment(deploymentFile, rpc.url());
            Fixture fixture = fixture(deploymentFile);

            rpc.setUnavailable(true);
            fixture.indexer().poll();

            assertEquals("RETRYING", fixture.status().current().state());
            assertEquals(1, fixture.status().current().consecutiveFailures());
            assertTrue(fixture.status().current().message().contains("HTTP 503"));

            rpc.setUnavailable(false);
            fixture.indexer().poll();

            assertEquals("CONNECTED", fixture.status().current().state());
            assertEquals(0, fixture.status().current().consecutiveFailures());
            assertEquals(1, fixture.status().current().lastIndexedBlock());
            assertEquals(1, fixture.repository().events(CHAIN_ID, VAULT, 10).size());
        }
    }

    @Test
    void reorgWithinLookbackReplacesForkedBlockEvents() throws Exception {
        Path deploymentFile = tempDirectory.resolve("anvil.json");
        try (RpcStub rpc = new RpcStub()) {
            writeDeployment(deploymentFile, rpc.url());
            Fixture fixture = fixture(deploymentFile);

            fixture.indexer().poll();
            IndexedChainEvent original = fixture.repository().events(CHAIN_ID, VAULT, 10).getFirst();
            assertEquals(10, original.assetAmount().longValueExact());
            assertEquals(ORIGINAL_BLOCK_HASH, original.blockHash());

            rpc.reorganize();
            fixture.indexer().poll();

            List<IndexedChainEvent> canonical = fixture.repository().events(CHAIN_ID, VAULT, 10);
            assertEquals(1, canonical.size());
            assertEquals(20, canonical.getFirst().assetAmount().longValueExact());
            assertEquals(REORGED_BLOCK_HASH, canonical.getFirst().blockHash());
            assertFalse(canonical.stream().anyMatch(event -> event.blockHash().equals(ORIGINAL_BLOCK_HASH)));
            assertEquals(REORGED_BLOCK_HASH, fixture.repository().checkpoint(CHAIN_ID).orElseThrow().lastBlockHash());
            assertEquals("CONNECTED", fixture.status().current().state());
        }
    }

    private Fixture fixture(Path deploymentFile) {
        ChainEventRepository repository = new InMemoryChainEventRepository();
        ObjectMapper mapper = new ObjectMapper();
        AnvilIndexerStatus status = new AnvilIndexerStatus();
        AnvilIndexerProperties properties =
                new AnvilIndexerProperties(true, deploymentFile, 1, 100, 12, 0, 0);
        AnvilEventIndexer indexer = new AnvilEventIndexer(
                properties, mapper, repository, new EventIndexService(repository), status);
        return new Fixture(indexer, status, repository);
    }

    private void writeDeployment(Path file, String rpcUrl) throws IOException {
        Files.writeString(file, new ObjectMapper().writeValueAsString(new AnvilDeployment(
                CHAIN_ID,
                rpcUrl,
                "0x0000000000000000000000000000000000000002",
                "0x0000000000000000000000000000000000000003",
                VAULT,
                "0x0000000000000000000000000000000000000004",
                "0x0000000000000000000000000000000000000005")));
    }

    private static String hash(String bytePair) {
        return "0x" + bytePair.repeat(32);
    }

    private static String word(long value) {
        return "%064x".formatted(value);
    }

    private record Fixture(
            AnvilEventIndexer indexer, AnvilIndexerStatus status, ChainEventRepository repository) {}

    private static final class RpcStub implements AutoCloseable {
        private final ObjectMapper mapper = new ObjectMapper();
        private final AtomicBoolean unavailable = new AtomicBoolean();
        private final HttpServer server;
        private volatile boolean reorged;

        private RpcStub() throws IOException {
            server = HttpServer.create(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), 0), 0);
            server.createContext("/", this::handle);
            server.start();
        }

        String url() {
            return "http://127.0.0.1:" + server.getAddress().getPort();
        }

        void setUnavailable(boolean value) {
            unavailable.set(value);
        }

        void reorganize() {
            reorged = true;
        }

        private void handle(HttpExchange exchange) throws IOException {
            if (unavailable.get()) {
                byte[] body = "RPC unavailable".getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(503, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
                return;
            }

            JsonNode request = mapper.readTree(exchange.getRequestBody());
            String method = request.path("method").asText();
            JsonNode params = request.path("params");
            Object result = switch (method) {
                case "eth_chainId" -> "0x7a69";
                case "eth_blockNumber" -> "0x1";
                case "eth_getBlockByNumber" -> block(params.get(0).asText());
                case "eth_getLogs" -> List.of(depositLog());
                default -> throw new IllegalArgumentException("Unexpected RPC method: " + method);
            };
            byte[] body = mapper.writeValueAsBytes(Map.of(
                    "jsonrpc", "2.0", "id", request.path("id").asLong(), "result", result));
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        }

        private Map<String, String> block(String quantity) {
            boolean genesis = "0x0".equals(quantity);
            return Map.of(
                    "number", quantity,
                    "hash", genesis ? GENESIS_HASH : (reorged ? REORGED_BLOCK_HASH : ORIGINAL_BLOCK_HASH),
                    "parentHash", genesis ? hash("00") : GENESIS_HASH,
                    "timestamp", genesis ? "0x1" : "0x2");
        }

        private Map<String, Object> depositLog() {
            String blockHash = reorged ? REORGED_BLOCK_HASH : ORIGINAL_BLOCK_HASH;
            long assets = reorged ? 20 : 10;
            return Map.of(
                    "address", VAULT,
                    "blockNumber", "0x1",
                    "blockHash", blockHash,
                    "transactionHash", TRANSACTION_HASH,
                    "logIndex", "0x0",
                    "topics", List.of(DEPOSIT_TOPIC, ACTOR_TOPIC, ACTOR_TOPIC),
                    "data", "0x" + word(assets) + word(assets));
        }

        @Override
        public void close() {
            server.stop(0);
        }
    }
}
