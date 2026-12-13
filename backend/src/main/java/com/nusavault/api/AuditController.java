package com.nusavault.api;

import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.IndexedChainEvent;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.NoSuchElementException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {
    private final ChainEventRepository repository;

    public AuditController(ChainEventRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/{transactionHash}")
    public AuditResponse verify(
            @PathVariable String transactionHash,
            @RequestParam(defaultValue = "31337") long chainId,
            @RequestParam(required = false) String fingerprint) {
        for (String address : repository.vaults(chainId)) {
            for (IndexedChainEvent event : repository.events(chainId, address, Integer.MAX_VALUE)) {
                if (event.transactionHash().equalsIgnoreCase(transactionHash)) {
                    String calculated = fingerprint(event);
                    return new AuditResponse(
                            event.transactionHash(), calculated, fingerprint != null,
                            fingerprint != null && calculated.equalsIgnoreCase(fingerprint));
                }
            }
        }
        throw new NoSuchElementException("Transaction was not found in the in-memory index");
    }

    private String fingerprint(IndexedChainEvent event) {
        String canonical = String.join("|",
                Long.toString(event.chainId()),
                Long.toString(event.blockNumber()),
                event.blockHash(),
                event.transactionHash(),
                Integer.toString(event.logIndex()),
                event.vaultAddress(),
                event.type().name(),
                event.actor(),
                event.assetAmount().toString(),
                event.shareAmount().toString(),
                event.timestamp().toString());
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    public record AuditResponse(String transactionHash, String calculatedFingerprint, boolean checked, boolean matches) {}
}
