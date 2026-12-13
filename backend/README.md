# Backend workspace

This Java 21 Spring Boot service provides a local REST projection for vault activity. It uses a thread-safe in-memory repository by default, so it starts without Docker, PostgreSQL, Anvil, or an RPC provider. It binds to `127.0.0.1:8080` by default; set `NUSAVAULT_API_PORT` to change the port.

## Run locally

From the repository root, with Maven and Java 21 installed:

```sh
mvn -f backend/pom.xml spring-boot:run
```

Check that it is running:

```sh
curl http://127.0.0.1:8080/api/v1/health
```

The response reports `persistence: in-memory` and `indexer: normalized-event-batches`. This first backend slice imitates an upstream chain indexer: submit normalized block/event batches to it. It does not yet read Anvil logs itself or connect to the dashboard.

## API surface

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | API and adapter status. |
| `GET` | `/api/v1/vaults?chainId=31337` | Vaults present in the indexed event projection. |
| `GET` | `/api/v1/vaults/{address}` | Vault stats projection. |
| `GET` | `/api/v1/vaults/{address}/stats` | Deposit, withdrawal, net asset/share flow, and checkpoint height. |
| `GET` | `/api/v1/vaults/{address}/users/{wallet}` | Net deposit and share flow for one actor. |
| `GET` | `/api/v1/transactions?chainId=31337&page=0&size=50` | Paginated indexed event history; `size` is capped at 200. |
| `GET` | `/api/v1/transactions/{transactionHash}` | Event logs for a transaction. |
| `GET` | `/api/v1/audit/{transactionHash}` | Calculated fingerprint for indexed event data. Pass `?fingerprint={hex}` to compare a supplied fingerprint. |
| `POST` | `/api/v1/indexer/batches` | Ingest normalized blocks and events. |
| `GET` | `/api/v1/indexer/checkpoints/{chainId}` | Current highest indexed block and hash. |

Raw asset and share amounts are decimal strings in base units (six decimals for MockUSDC, nine for NusaVault shares). This avoids JSON number precision loss.

### Submit a mock event batch

This example records one 100 USDC deposit in block zero. Replace the demo addresses and hashes as needed:

```sh
curl -s http://127.0.0.1:8080/api/v1/indexer/batches \
  -H 'content-type: application/json' \
  --data '{
    "chainId": 31337,
    "blocks": [{
      "number": 0,
      "hash": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "parentHash": "0x0000000000000000000000000000000000000000000000000000000000000000",
      "timestamp": "2026-12-13T00:00:00Z",
      "events": [{
        "logIndex": 0,
        "transactionHash": "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
        "vaultAddress": "0xcccccccccccccccccccccccccccccccccccccccc",
        "type": "DEPOSIT",
        "actor": "0xdddddddddddddddddddddddddddddddddddddddd",
        "assetAmount": "100000000",
        "shareAmount": "100000000000000000000"
      }]
    }]
  }'
```

Submitting the same batch again is safe: the repository reports it as a duplicate and does not double-count the projection. Query the result with:

```sh
curl 'http://127.0.0.1:8080/api/v1/vaults/0xcccccccccccccccccccccccccccccccccccccccc/stats?chainId=31337'
curl 'http://127.0.0.1:8080/api/v1/indexer/checkpoints/31337'
```

Each batch must contain consecutive ascending blocks. A changed block hash at an already indexed height rolls back that block and its descendants before applying the replacement branch. Replaying a batch after a timeout is idempotent. Conflicting parent hashes, gaps, or log keys return a structured conflict response.

## Current limits

- The repository and checkpoint are in process memory and reset when the service restarts.
- The batch endpoint is a mock event-source boundary; no Web3j client or automatic polling/retry worker is implemented yet. Clients can safely retry the same batch.
- There is no PostgreSQL adapter, authentication, or production deployment configuration. The service binds to loopback for local development.
- Audit fingerprints are computed over normalized indexed event fields. They do not prove that an event exists on-chain; the transaction hash and contract log remain the verification references.

Maven `verify` compiles the service without requiring an external service. Automated application tests will be added with the next backend increment.
