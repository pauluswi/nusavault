package com.nusavault.infrastructure.anvil;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;

public class AnvilJsonRpcClient {
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final URI rpcUri;
    private final AtomicLong requestId = new AtomicLong();

    public AnvilJsonRpcClient(ObjectMapper objectMapper, String rpcUrl) {
        this.objectMapper = objectMapper;
        this.rpcUri = validateLoopbackUrl(rpcUrl);
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
    }

    public JsonNode call(String method, JsonNode params) {
        ObjectNode request = objectMapper.createObjectNode();
        request.put("jsonrpc", "2.0");
        request.put("id", requestId.incrementAndGet());
        request.put("method", method);
        request.set("params", params);
        try {
            HttpRequest httpRequest = HttpRequest.newBuilder(rpcUri)
                    .timeout(Duration.ofSeconds(5))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(request)))
                    .build();
            HttpResponse<String> response = httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Anvil RPC returned HTTP " + response.statusCode());
            }
            JsonNode body = objectMapper.readTree(response.body());
            if (body.hasNonNull("error")) {
                throw new IllegalStateException(method + " failed: " + body.get("error").path("message").asText());
            }
            JsonNode result = body.get("result");
            if (result == null || result.isNull()) {
                throw new IllegalStateException(method + " returned no result");
            }
            return result;
        } catch (IOException exception) {
            throw new IllegalStateException("Could not read Anvil RPC response for " + method, exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while calling Anvil RPC " + method, exception);
        }
    }

    private URI validateLoopbackUrl(String value) {
        URI uri = URI.create(value);
        String host = uri.getHost();
        if (!"http".equalsIgnoreCase(uri.getScheme())
                || host == null
                || !(host.equals("127.0.0.1") || host.equalsIgnoreCase("localhost") || host.equals("::1"))) {
            throw new IllegalArgumentException("Anvil RPC URL must use HTTP on a loopback host");
        }
        return uri;
    }
}
