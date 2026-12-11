# NusaVault
## Software Requirements Specification (SRS)

### NusaVault – Enterprise DeFi Yield Vault
### Architecture: Smart Contract + Enterprise Backend + Web3 Frontend

---

# 1. Introduction

## 1.1 Purpose

NusaVault is an enterprise-oriented decentralized finance (DeFi) application designed to demonstrate secure digital asset management through Ethereum smart contracts.

The platform implements an ERC-4626-compatible tokenized vault that allows users to deposit digital assets, receive vault shares, withdraw assets, and monitor vault performance.

The project combines decentralized smart contract execution with enterprise backend integration, event-driven processing, and a web-based user interface.

NusaVault aims to demonstrate practical engineering capabilities in:

- Solidity smart contract development.
- Ethereum Virtual Machine (EVM) architecture.
- DeFi protocols and ERC standards.
- Smart contract security.
- Automated smart contract testing.
- Gas optimization.
- Enterprise blockchain integration.
- Distributed systems and event-driven architecture.

## 1.2 Business Objectives

The primary objectives are:

1. Demonstrate practical Solidity development capabilities.
2. Implement an ERC-4626 tokenized vault.
3. Demonstrate secure asset deposit and withdrawal operations.
4. Implement a modular yield strategy architecture.
5. Integrate Ethereum smart contracts with Java Spring Boot.
6. Provide an operational dashboard for monitoring vault activities.
7. Demonstrate smart contract security testing and optimization.
8. Establish a portfolio project relevant to professional Web3 engineering opportunities.

## 1.3 Project Scope

NusaVault will initially operate on Ethereum Sepolia Testnet.

All digital assets and yield calculations are for demonstration purposes only.

The project will not manage real financial assets or promise actual investment returns.

## 1.4 Target Users

| User | Responsibilities |
|---|---|
| Investor | Deposit, withdraw and monitor assets |
| Vault Administrator | Manage vault configuration |
| Strategy Manager | Configure approved yield strategies |
| Auditor | Inspect transaction history and events |
| Developer | Maintain smart contracts and backend |
| System Operator | Monitor application health |

---

# 2. System Overview

## 2.1 Product Description

NusaVault provides a tokenized vault that accepts supported ERC-20 assets and issues ERC-4626 vault shares to depositors.

The vault uses a strategy adapter to allocate assets to a simulated yield-generating strategy.

The system consists of four primary components:

1. Smart Contract Layer
2. Enterprise Backend Layer
3. Web3 Frontend Layer
4. Data and Monitoring Layer

## 2.2 High-Level Architecture

```text
+-------------------------------------------+
|              React Frontend               |
|                                           |
| Wallet Connection | Vault Dashboard      |
| Deposit / Withdraw | Transaction History  |
+----------------------+--------------------+
                       |
                 Wagmi / Viem
                       |
                       v
+-------------------------------------------+
|             Ethereum Sepolia              |
|                                           |
|  +-------------------+                    |
|  | NusaVault         |                    |
|  | ERC-4626          |                    |
|  +-------------------+                    |
|           |                               |
|  +-------------------+                    |
|  | Strategy Adapter  |                    |
|  +-------------------+                    |
|           |                               |
|  +-------------------+                    |
|  | Vault Governance  |                    |
|  +-------------------+                    |
|                                           |
+----------------------+--------------------+
                       |
                    Web3j
                       |
                       v
+-------------------------------------------+
|          Java Spring Boot Backend         |
|                                           |
|  Blockchain Integration                  |
|  Event Indexer                            |
|  Vault Management API                     |
|  Audit Verification                       |
+----------------------+--------------------+
                       |
                       v
+-------------------------------------------+
|                PostgreSQL                 |
|                                           |
| Users | Transactions | Events | Metrics   |
+-------------------------------------------+
```

---

# 3. Technology Stack

| Layer | Technology |
|---|---|
| Smart Contract | Solidity |
| EVM Framework | Ethereum |
| Contract Development | Foundry |
| Contract Libraries | OpenZeppelin |
| Token Standard | ERC-20 |
| Vault Standard | ERC-4626 |
| Blockchain Network | Ethereum Sepolia |
| Local Blockchain | Anvil |
| Frontend | React + TypeScript |
| Web3 Frontend | Wagmi + Viem |
| Backend | Java Spring Boot |
| Blockchain Integration | Web3j |
| Database | PostgreSQL |
| API | REST |
| Event Processing | Spring Event / Background Workers |
| Containerization | Docker |
| CI/CD | GitHub Actions |
| Static Analysis | Slither |
| Smart Contract Testing | Foundry |

---

# 4. Functional Requirements

## FR-001: Wallet Connection

The system shall allow users to connect an Ethereum-compatible wallet.

Requirements:

- Support MetaMask-compatible wallets.
- Display connected wallet address.
- Detect blockchain network.
- Validate that the user is connected to the configured network.
- Allow wallet disconnection.
- Display wallet token balance.

Acceptance Criteria:

- A user can connect an Ethereum wallet.
- The application identifies the connected account.
- The application rejects unsupported network operations.
- Wallet account changes are reflected in the UI.

## FR-002: ERC-20 Asset Management

The system shall support ERC-20 assets.

Requirements:

- Provide a mock USDC token for testing.
- Support token balance retrieval.
- Support token approval.
- Validate token allowance before deposit.
- Display token decimals and symbol.

Acceptance Criteria:

- Users can retrieve test tokens.
- Users can approve vault spending.
- The application displays accurate token balances.

## FR-003: Vault Deposit

The system shall allow users to deposit supported ERC-20 assets.

Requirements:

- Implement ERC-4626 deposit functionality.
- Calculate shares based on the current exchange rate.
- Transfer approved assets into the vault.
- Issue vault shares to depositors.
- Emit appropriate deposit events.
- Validate deposit amounts.
- Reject zero-value deposits.

Acceptance Criteria:

- A successful deposit increases vault assets.
- The user receives the corresponding vault shares.
- Deposit events are emitted.
- Invalid transactions revert.

## FR-004: Vault Withdrawal

The system shall allow users to withdraw their underlying assets.

Requirements:

- Implement ERC-4626 withdrawal functionality.
- Calculate the required vault shares.
- Validate user share ownership.
- Burn redeemed shares.
- Transfer underlying assets to the receiver.
- Emit withdrawal events.

Acceptance Criteria:

- A successful withdrawal reduces vault assets.
- User shares are reduced accordingly.
- Users cannot withdraw more than their available entitlement.
- Invalid withdrawal operations revert.

## FR-005: Vault Share Management

The system shall issue ERC-20-compatible vault shares.

Requirements:

- Implement ERC-4626 share accounting.
- Support share transfers according to ERC-20 rules.
- Calculate share price based on total assets and total supply.
- Implement conversion functions.
- Handle rounding correctly.

Acceptance Criteria:

- Share ownership is accurately maintained.
- Share conversion follows ERC-4626 semantics.
- Total share supply is consistent with vault accounting.

## FR-006: Yield Strategy Management

The system shall provide a modular yield strategy architecture.

Requirements:

- Define a common strategy interface.
- Support a simulated yield strategy.
- Track allocated assets.
- Track strategy-reported assets.
- Calculate simulated yield.
- Support strategy allocation and withdrawal.
- Allow authorized strategy replacement.

Acceptance Criteria:

- The vault can allocate assets to an approved strategy.
- The vault can retrieve assets from the strategy.
- Strategy accounting is consistent.
- Unauthorized strategy modifications are rejected.

Important: The initial strategy is a simulation. It shall not connect to external lending protocols or promise actual yield.

## FR-007: Vault Governance

The system shall provide controlled administrative operations.

Requirements:

- Implement role-based access control.
- Define DEFAULT_ADMIN_ROLE.
- Define PAUSER_ROLE.
- Define STRATEGY_MANAGER_ROLE.
- Allow authorized users to pause operations.
- Allow authorized users to resume operations.
- Restrict strategy configuration.
- Implement emergency controls.

Acceptance Criteria:

- Unauthorized users cannot modify vault configuration.
- Pausing prevents designated asset operations.
- Authorized users can resume operations.
- Administrative actions emit events.

## FR-008: Emergency Protection

The system shall provide emergency protection mechanisms.

Requirements:

- Allow authorized administrators to pause the vault.
- Prevent deposits during emergency conditions.
- Prevent strategy allocation during emergency conditions.
- Preserve accounting integrity.
- Define a controlled recovery process.

Emergency withdrawal behavior must be explicitly specified and tested. The system must not promise withdrawals when assets are unavailable in an external strategy.

## FR-009: Transaction Monitoring

The backend shall monitor blockchain transactions.

Requirements:

- Subscribe to or periodically retrieve relevant contract events.
- Index Deposit events.
- Index Withdraw events.
- Index Transfer events.
- Index governance events.
- Store transaction hashes.
- Track block numbers.
- Track transaction status.
- Handle blockchain reorganizations.

Acceptance Criteria:

- Confirmed transactions appear in the backend.
- Duplicate events are not processed twice.
- Failed transactions are distinguishable from successful transactions.
- Event processing can resume after interruption.

## FR-010: Audit Trail

The system shall maintain an auditable record of financial operations.

Requirements:

- Record transaction identifiers.
- Record wallet addresses.
- Record transaction hashes.
- Record event types.
- Calculate SHA-256 audit fingerprints.
- Support audit verification.
- Detect inconsistent or modified audit records.

The blockchain transaction hash shall be retained as the primary reference to the on-chain operation.

The SHA-256 audit fingerprint is an additional integrity mechanism, not a replacement for Ethereum's cryptographic guarantees.

## FR-011: Vault Dashboard

The frontend shall provide an operational dashboard.

Requirements:

- Display total value locked (TVL).
- Display total vault shares.
- Display share price.
- Display user deposited assets.
- Display user share balance.
- Display simulated yield.
- Display transaction history.
- Display strategy allocation.
- Display contract addresses.

All financial figures must be derived from verifiable blockchain or backend data.

Simulated yield must be explicitly labelled.

## FR-012: REST API

The backend shall expose REST APIs.

Initial endpoint requirements:

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/v1/vaults | List available vaults |
| GET | /api/v1/vaults/{address} | Retrieve vault details |
| GET | /api/v1/vaults/{address}/stats | Retrieve vault metrics |
| GET | /api/v1/vaults/{address}/users/{wallet} | Retrieve user position |
| GET | /api/v1/transactions | Retrieve transactions |
| GET | /api/v1/transactions/{hash} | Retrieve transaction details |
| GET | /api/v1/audit/{hash} | Verify audit fingerprint |
| GET | /api/v1/health | Application health |

Requirements:

- RESTful resource naming.
- Standardized response format.
- Input validation.
- Pagination for transaction history.
- Structured error responses.
- API documentation using OpenAPI.

The backend shall not independently authorize blockchain operations on behalf of users without an explicitly designed and secured transaction-signing mechanism.

---

# 5. Smart Contract Requirements

## 5.1 NusaVault.sol

Purpose: Core ERC-4626 vault.

Responsibilities:

- Asset deposits.
- Asset withdrawals.
- Share issuance.
- Share redemption.
- Total asset accounting.
- Strategy interaction.
- Vault pause integration.

Expected inheritance:

- OpenZeppelin ERC4626.
- OpenZeppelin AccessControl or integration with a dedicated governance contract.
- OpenZeppelin Pausable.

## 5.2 StrategyAdapter.sol

Purpose: Abstract strategy integration.

Responsibilities:

- Define strategy interface.
- Deposit assets into strategy.
- Withdraw assets from strategy.
- Retrieve strategy asset balance.
- Calculate simulated yield.

## 5.3 VaultGovernance.sol

Purpose: Administrative security.

Responsibilities:

- Role management.
- Strategy authorization.
- Emergency controls.
- Pause and resume operations.
- Configuration management.

## 5.4 VaultAudit.sol

Purpose: On-chain audit event generation.

Responsibilities:

- Emit operational events.
- Record strategy configuration changes.
- Record relevant administrative operations.
- Provide verifiable audit references.

The initial implementation should favor event-based auditability rather than duplicating large amounts of transaction data in storage.

## 5.5 MockUSDC.sol

Purpose: Testing asset.

Responsibilities:

- Implement ERC-20.
- Use six decimal places.
- Provide controlled test token minting.
- Support deposit and withdrawal testing.

This token is for testnet and local development only.

---

# 6. Non-Functional Requirements

## NFR-001: Security

- Use audited OpenZeppelin components.
- Apply checks-effects-interactions where appropriate.
- Protect against reentrancy.
- Enforce role-based authorization.
- Validate external contract interactions.
- Prevent unauthorized strategy replacement.
- Validate asset accounting.
- Avoid exposing private keys in application code.
- Document security assumptions and limitations.

## NFR-002: Reliability

- Backend event indexing must be restartable.
- Event processing must be idempotent.
- Blockchain RPC failures must be handled gracefully.
- Database transactions must preserve consistency.
- The system must handle temporary blockchain unavailability.

## NFR-003: Performance

- Avoid unnecessary on-chain storage.
- Optimize frequently executed contract functions.
- Implement paginated transaction queries.
- Avoid synchronous blockchain calls for dashboard historical data.
- Measure gas consumption for critical operations.

## NFR-004: Maintainability

- Use modular smart contracts.
- Separate business logic from infrastructure.
- Follow Solidity coding conventions.
- Apply consistent Java package organization.
- Provide technical documentation.
- Maintain automated tests.

## NFR-005: Observability

- Provide structured application logs.
- Monitor blockchain event processing.
- Monitor API response times.
- Track failed transactions.
- Expose health endpoints.
- Record contract deployment information.

## NFR-006: Compatibility

- Support Ethereum-compatible wallets.
- Support Ethereum Sepolia.
- Follow ERC-20 and ERC-4626 standards.
- Provide documented contract interfaces.
- Use version-controlled deployment artifacts.

---

# 7. Security Requirements and Threat Model

The project shall explicitly test the following threat scenarios.

| Threat | Mitigation |
|---|---|
| Reentrancy | ReentrancyGuard and safe interaction patterns |
| Unauthorized access | AccessControl |
| Malicious strategy | Strategy validation and restricted authorization |
| Share-price manipulation | Virtual shares/assets and ERC-4626 inflation-attack protection |
| Integer precision issues | Solidity 0.8+ and rounding tests |
| Denial of service | Bounded operations and safe external calls |
| Oracle manipulation | No untrusted oracle in MVP |
| Admin key compromise | Role separation and multisig extension |
| Event duplication | Idempotent backend indexing |
| RPC failure | Retry and recovery mechanisms |

## 7.1 Security Testing

The project shall include:

- Unit testing.
- Fuzz testing.
- Invariant testing.
- Access control testing.
- Reentrancy testing.
- Static analysis.
- Gas profiling.

## 7.2 Security Limitations

The project is an educational and portfolio implementation.

It shall not be marketed as independently audited or production-ready without an appropriate external security audit.

---

# 8. Testing Requirements

## 8.1 Smart Contract Unit Tests

Required scenarios:

1. Successful deposit.
2. Successful withdrawal.
3. Deposit with insufficient allowance.
4. Deposit with insufficient balance.
5. Zero-value deposit.
6. Withdrawal exceeding available shares.
7. Multiple users depositing.
8. Share conversion.
9. Strategy allocation.
10. Strategy withdrawal.
11. Unauthorized strategy modification.
12. Pause and resume.
13. Emergency behavior.
14. Rounding behavior.
15. Donation and inflation attack scenarios.

## 8.2 Fuzz Testing

The system shall perform randomized testing for:

- Deposit amounts.
- Withdrawal amounts.
- Share conversion.
- Multiple user operations.
- Strategy allocation amounts.

## 8.3 Invariant Testing

The following invariants shall be tested:

- Total share supply must equal the aggregate issued shares.
- Share balances must remain internally consistent.
- Total assets must not become negative.
- Unauthorized users cannot modify privileged configuration.
- Withdrawals must not exceed the user's available entitlement.
- Asset accounting must reconcile with vault and strategy holdings, subject to explicitly documented rounding and external strategy assumptions.

## 8.4 Integration Testing

Test integration between:

- Solidity contracts and Ethereum Sepolia.
- Java Spring Boot and Web3j.
- Blockchain events and PostgreSQL.
- React frontend and wallet.
- REST API and frontend dashboard.

---

# 9. Data Model

The backend shall maintain the following core entities.

## 9.1 Vault

| Field | Description |
|---|---|
| id | Internal identifier |
| contract_address | Vault contract address |
| asset_address | ERC-20 asset address |
| network_id | Blockchain chain ID |
| total_assets | Indexed total assets |
| total_supply | Indexed share supply |
| created_at | Creation timestamp |

## 9.2 Transaction

| Field | Description |
|---|---|
| id | Internal identifier |
| transaction_hash | Blockchain transaction hash |
| block_number | Block number |
| wallet_address | Transaction participant |
| vault_address | Vault contract |
| transaction_type | Deposit / Withdraw / Transfer |
| asset_amount | Asset quantity |
| share_amount | Vault share quantity |
| status | Pending / Confirmed / Failed |
| created_at | Timestamp |

## 9.3 AuditRecord

| Field | Description |
|---|---|
| id | Internal identifier |
| transaction_hash | Blockchain reference |
| trace_id | Business transaction identifier |
| audit_hash | SHA-256 fingerprint |
| verification_status | Valid / Invalid |
| created_at | Timestamp |

## 9.4 Strategy

| Field | Description |
|---|---|
| id | Internal identifier |
| vault_address | Associated vault |
| strategy_address | Strategy contract |
| strategy_type | Strategy classification |
| allocated_assets | Allocated asset quantity |
| status | Active / Inactive |
| created_at | Timestamp |

---

# 10. Deployment Requirements

## 10.1 Development Environment

The project shall support:

- Local Ethereum blockchain using Anvil.
- Local contract deployment.
- Mock ERC-20 deployment.
- Automated Foundry testing.
- Docker-based backend development.
- PostgreSQL development database.

## 10.2 Testnet Environment

The project shall support Ethereum Sepolia.

Deployment requirements:

- Deploy MockUSDC.
- Deploy VaultGovernance.
- Deploy StrategyAdapter.
- Deploy VaultAudit.
- Deploy NusaVault.
- Configure contract roles.
- Configure strategy authorization.
- Verify contracts on a public block explorer.
- Publish deployment addresses.

## 10.3 CI/CD

GitHub Actions shall execute:

1. Solidity compilation.
2. Foundry unit tests.
3. Foundry fuzz tests.
4. Static analysis.
5. Java backend tests.
6. Frontend build.
7. Code quality checks.

Deployment to testnet shall require an explicit controlled workflow and protected secrets.

---

# 11. Project Deliverables

The project shall provide:

| Deliverable | Description |
|---|---|
| Smart Contracts | Solidity source code |
| Contract Tests | Foundry test suite |
| Security Report | Threat model and findings |
| Gas Report | Gas consumption analysis |
| Backend | Spring Boot application |
| Frontend | React dashboard |
| Database | PostgreSQL schema |
| API Documentation | OpenAPI specification |
| Deployment Scripts | Anvil and Sepolia |
| Architecture Documentation | C4 diagrams and ADRs |
| User Guide | Application usage instructions |
| Demo | Functional testnet demonstration |

---

# 12. Acceptance Criteria

The MVP shall be considered complete when:

1. Smart contracts compile successfully.
2. ERC-4626 functionality passes required tests.
3. Users can deposit test assets.
4. Users receive corresponding vault shares.
5. Users can redeem shares.
6. Strategy allocation and retrieval work in the simulated environment.
7. Access control prevents unauthorized operations.
8. Emergency pause functionality works.
9. Foundry unit, fuzz and invariant tests pass.
10. Gas measurements are documented.
11. Contracts are deployed to Sepolia.
12. Java backend retrieves blockchain data.
13. Blockchain events are indexed into PostgreSQL.
14. React frontend connects to a wallet.
15. Dashboard displays verifiable vault information.
16. Audit verification is operational.
17. Technical documentation is available in GitHub.

---

# 13. Development Milestones

| Phase | Scope | Target |
|---|---|---|
| M1 | Project setup and architecture | Week 1 |
| M2 | ERC-4626 vault implementation | Week 1 |
| M3 | Strategy adapter and governance | Week 2 |
| M4 | Security and automated testing | Week 2 |
| M5 | Java Spring Boot integration | Week 3 |
| M6 | React dashboard | Week 3 |
| M7 | Sepolia deployment | Week 4 |
| M8 | Documentation and final demonstration | Week 4 |

The milestones are indicative and may overlap.

---

# 14. Out of Scope

The initial release shall NOT include:

- Real financial asset management.
- Mainnet production deployment.
- Real yield generation.
- External DeFi lending integrations.
- Cross-chain bridges.
- NFT marketplace.
- DAO governance voting.
- AI investment recommendations.
- Unrestricted automated investment strategies.
- Production custody of user funds.

These features may be considered in future versions.

---

# 15. Future Enhancements

Potential future capabilities:

1. Integration with real DeFi lending protocols.
2. Multiple vault strategies.
3. Automated strategy rebalancing.
4. Multisignature administration.
5. Timelock governance.
6. OpenZeppelin upgradeable contracts.
7. Cross-chain asset management.
8. Oracle integration.
9. Advanced risk monitoring.
10. AI-assisted portfolio analytics.

---

# 16. Engineering Principles

NusaVault shall follow these principles:

- Security before functionality.
- Explicit asset accounting.
- Minimal on-chain storage.
- Modular smart contract design.
- Standard-compliant interfaces.
- Automated testing as a development requirement.
- Verifiable blockchain transactions.
- Separation of on-chain and off-chain responsibilities.
- Transparent simulation of financial performance.
- Reproducible deployment and testing.

---

# 17. References

- Ethereum: https://ethereum.org/
- Solidity: https://docs.soliditylang.org/
- OpenZeppelin Contracts: https://docs.openzeppelin.com/contracts/
- ERC-4626: https://eips.ethereum.org/EIPS/eip-4626
- ERC-20: https://eips.ethereum.org/EIPS/eip-20
- Foundry: https://book.getfoundry.sh/
- Web3j: https://docs.web3j.io/
- Wagmi: https://wagmi.sh/
- Viem: https://viem.sh/
- Slither: https://github.com/crytic/slither

---

**Document End**

NusaVault – Version 1.0.0