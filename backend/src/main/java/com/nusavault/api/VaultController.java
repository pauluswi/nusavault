package com.nusavault.api;

import com.nusavault.application.EventIndexService;
import com.nusavault.domain.ChainEventRepository;
import com.nusavault.domain.ChainEventType;
import com.nusavault.domain.IndexedChainEvent;
import com.nusavault.domain.VaultProjection;
import java.math.BigInteger;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/vaults")
public class VaultController {
    private final ChainEventRepository repository;

    public VaultController(ChainEventRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<String> listVaults(@RequestParam(defaultValue = "31337") long chainId) {
        return repository.vaults(positiveChainId(chainId));
    }

    @GetMapping("/{address}")
    public VaultStatsResponse vault(
            @PathVariable String address, @RequestParam(defaultValue = "31337") long chainId) {
        return stats(address, chainId);
    }

    @GetMapping("/{address}/stats")
    public VaultStatsResponse statsEndpoint(
            @PathVariable String address, @RequestParam(defaultValue = "31337") long chainId) {
        return stats(address, chainId);
    }

    @GetMapping("/{address}/users/{wallet}")
    public UserPositionResponse userPosition(
            @PathVariable String address,
            @PathVariable String wallet,
            @RequestParam(defaultValue = "31337") long chainId) {
        String vaultAddress = EventIndexService.normalizeAddress(address, "vault address");
        String userAddress = EventIndexService.normalizeAddress(wallet, "wallet address");
        List<IndexedChainEvent> events = repository.events(positiveChainId(chainId), vaultAddress, Integer.MAX_VALUE);
        BigInteger deposited = BigInteger.ZERO;
        BigInteger withdrawn = BigInteger.ZERO;
        BigInteger sharesIn = BigInteger.ZERO;
        BigInteger sharesOut = BigInteger.ZERO;
        long count = 0;
        for (IndexedChainEvent event : events) {
            if (!event.actor().equals(userAddress)) {
                continue;
            }
            count++;
            if (event.type() == ChainEventType.DEPOSIT) {
                deposited = deposited.add(event.assetAmount());
                sharesIn = sharesIn.add(event.shareAmount());
            } else if (event.type() == ChainEventType.WITHDRAW) {
                withdrawn = withdrawn.add(event.assetAmount());
                sharesOut = sharesOut.add(event.shareAmount());
            }
        }
        return new UserPositionResponse(
                chainId,
                vaultAddress,
                userAddress,
                deposited.toString(),
                withdrawn.toString(),
                deposited.subtract(withdrawn).toString(),
                sharesIn.subtract(sharesOut).toString(),
                count);
    }

    private VaultStatsResponse stats(String address, long chainId) {
        String vaultAddress = EventIndexService.normalizeAddress(address, "vault address");
        VaultProjection projection = repository.projection(positiveChainId(chainId), vaultAddress);
        return new VaultStatsResponse(
                projection.chainId(),
                projection.vaultAddress(),
                projection.totalDeposited().toString(),
                projection.totalWithdrawn().toString(),
                projection.netAssetFlow().toString(),
                projection.netShareFlow().toString(),
                6,
                9,
                projection.eventCount(),
                projection.lastIndexedBlock());
    }

    private long positiveChainId(long chainId) {
        if (chainId <= 0) {
            throw new IllegalArgumentException("chainId must be positive");
        }
        return chainId;
    }

    public record VaultStatsResponse(
            long chainId,
            String vaultAddress,
            String totalDepositedRaw,
            String totalWithdrawnRaw,
            String netAssetFlowRaw,
            String netShareFlowRaw,
            int assetDecimals,
            int shareDecimals,
            long eventCount,
            long lastIndexedBlock) {}

    public record UserPositionResponse(
            long chainId,
            String vaultAddress,
            String walletAddress,
            String totalDepositedRaw,
            String totalWithdrawnRaw,
            String netAssetFlowRaw,
            String netShareFlowRaw,
            long eventCount) {}
}
