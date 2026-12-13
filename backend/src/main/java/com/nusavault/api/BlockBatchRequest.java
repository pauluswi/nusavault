package com.nusavault.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public record BlockBatchRequest(
        @Min(1) long chainId,
        @NotEmpty @Size(max = 500) List<@NotNull @Valid BlockInput> blocks) {
    public record BlockInput(
            @Min(0) long number,
            @NotNull @Size(min = 66, max = 66) String hash,
            @NotNull @Size(min = 66, max = 66) String parentHash,
            @NotNull Instant timestamp,
            @NotNull List<@NotNull @Valid EventInput> events) {}

    public record EventInput(
            @Min(0) int logIndex,
            @NotNull @Size(min = 66, max = 66) String transactionHash,
            @NotNull @Size(min = 42, max = 42) String vaultAddress,
            @NotNull String type,
            @NotNull @Size(min = 42, max = 42) String actor,
            @NotNull String assetAmount,
            @NotNull String shareAmount) {}
}
