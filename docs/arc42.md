# NusaVault
# arc42 – Software Architecture Documentation

### Project: NusaVault – Enterprise DeFi Yield Vault
### Target Network: Ethereum Sepolia

---

# 1. Introduction and Goals

## 1.1 System Overview

NusaVault is an enterprise-oriented decentralized finance application implementing a tokenized asset vault based on the ERC-4626 standard.

The platform enables users to deposit ERC-20 assets, receive vault shares, withdraw underlying assets, and monitor vault performance.

It combines blockchain-based financial operations with enterprise application architecture.

The system is designed as a hybrid architecture consisting of:

- On-chain smart contracts responsible for asset custody and financial state transitions.
- Off-chain backend services responsible for blockchain integration, event processing, indexing, and reporting.
- A web frontend responsible for wallet connectivity and user interaction.
- PostgreSQL for historical transaction indexing and operational data.

## 1.2 Business Goals

| Goal | Description | Priority |
|---|---|---|
| BG-01 | Demonstrate Solidity engineering | High |
| BG-02 | Implement ERC-4626 vault | High |
| BG-03 | Demonstrate smart contract security | High |
| BG-04 | Integrate Ethereum with Java | High |
| BG-05 | Implement event-driven backend | High |
| BG-06 | Demonstrate Web3 frontend integration | High |
| BG-07 | Demonstrate gas optimization | Medium |
| BG-08 | Demonstrate enterprise architecture | High |

## 1.3 Quality Goals

| Priority | Quality Attribute | Expected Outcome |
|---|---|---|
| 1 | Security | Protect assets and privileged operations |
| 2 | Correctness | Maintain accurate share and asset accounting |
| 3 | Reliability | Recover from RPC and indexing failures |
| 4 | Maintainability | Modular contracts and backend services |
| 5 | Testability | Comprehensive automated testing |
| 6 | Observability | Trace transactions and application failures |
| 7 | Performance | Efficient blockchain interactions and API queries |

## 1.4 Stakeholders

| Stakeholder | Interest |
|---|---|
| Investors | Secure deposits and withdrawals |
| Vault Administrators | Controlled vault configuration |
| Strategy Managers | Strategy allocation and monitoring |
| Auditors | Transaction integrity and traceability |
| Developers | Maintainable implementation |
| System Operators | Application reliability |

---

# 2. Architecture Constraints

## 2.1 Technical Constraints

| Constraint | Description |
|---|---|
| Blockchain | Ethereum-compatible EVM |
| Initial network | Ethereum Sepolia |
| Smart contract language | Solidity |
| Contract framework | Foundry |
| Contract libraries | OpenZeppelin |
| Vault standard | ERC-4626 |
| Backend | Java Spring Boot |
| Blockchain integration | Web3j |
| Frontend | React + TypeScript |
| Web3 frontend | Wagmi + Viem |
| Database | PostgreSQL |
| Deployment | Docker and GitHub Actions |

## 2.2 Business Constraints

- The initial implementation is a portfolio and educational project.
- No real financial assets shall be managed.
- All yield strategies are simulated.
- Mainnet deployment is outside the initial scope.
- The project must remain reproducible using public development tools.
- Testnet deployment must not require real investment capital.

## 2.3 Security Constraints

- Private keys must never be stored in source code.
- Smart contracts must use controlled authorization.
- External contract calls must be validated.
- Administrative operations must be protected.
- Smart contract vulnerabilities must be addressed through automated tests and security analysis.
- The backend must not act as an unrestricted custodian of user assets.

---

# 3. Context and Scope

## 3.1 Business Context

NusaVault provides a decentralized vault service to external users.

Users interact directly with smart contracts through their wallets.

The backend provides supplementary services such as transaction indexing, reporting, and audit verification.

## 3.2 System Context Diagram

```mermaid
flowchart TB
    User["Investor / User"]
    Admin["Vault Administrator"]
    Auditor["Auditor"]
    Wallet["Ethereum Wallet"]
    Frontend["NusaVault Web App"]
    Backend["Spring Boot Backend"]
    Blockchain["Ethereum Sepolia"]
    Database["PostgreSQL"]
    RPC["Ethereum RPC Provider"]
    Explorer["Block Explorer"]

    User --> Wallet
    Admin --> Frontend
    Auditor --> Frontend

    Wallet <--> Frontend
    Frontend <--> Backend
    Frontend <--> Blockchain

    Backend <--> RPC
    RPC <--> Blockchain
    Backend <--> Database

    Blockchain --> Explorer
```

## 3.3 External Systems

| External System | Responsibility |
|---|---|
| MetaMask | Wallet management and transaction signing |
| Ethereum Sepolia | Blockchain execution environment |
| Ethereum RPC | Blockchain communication |
| Block Explorer | Public transaction and contract verification |
| Test ERC-20 | Demonstration asset |

## 3.4 System Boundary

Within the NusaVault boundary:

- Smart contracts.
- Java backend.
- React frontend.
- PostgreSQL database.
- Event indexing service.
- Audit verification service.

Outside the boundary:

- Wallet infrastructure.
- Ethereum consensus.
- RPC infrastructure.
- External block explorers.
- Real DeFi protocols.

---

# 4. Solution Strategy

## 4.1 Architectural Approach

NusaVault adopts a hybrid on-chain/off-chain architecture.

On-chain operations are responsible for financial state and asset ownership.

Off-chain services are responsible for data retrieval, historical indexing, and reporting.

## 4.2 Core Design Principles

### Principle 1: Blockchain as the Financial Source of Truth

Smart contracts are authoritative for vault asset operations and share ownership.

PostgreSQL is a query-optimized projection of blockchain data, not the authoritative financial ledger.

### Principle 2: Non-Custodial User Transactions

Users sign deposit and withdrawal transactions through their own wallets.

The backend does not hold user private keys.

### Principle 3: Standard-Compliant Smart Contracts

The vault follows ERC-4626 and ERC-20 standards.

OpenZeppelin provides reusable and security-reviewed contract components.

### Principle 4: Event-Driven Integration

Smart contract events are consumed by backend services to build transaction history and operational projections.

### Principle 5: Defense in Depth

Security controls are implemented at multiple levels:

- Smart contract authorization.
- Wallet transaction signing.
- Backend API validation.
- Database integrity.
- Operational monitoring.

## 4.3 Architectural Style

| Layer | Architectural Style |
|---|---|
| Smart contracts | Modular contract architecture |
| Backend | Layered architecture |
| Blockchain integration | Adapter pattern |
| Event processing | Event-driven architecture |
| Frontend | Component-based architecture |
| Database | Relational data model |

---

# 5. Building Block View

## 5.1 Level 1 – System Decomposition

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        UI["React Application"]
        Wallet["Wallet Integration"]
    end

    subgraph Blockchain["Blockchain Layer"]
        Vault["NusaVault"]
        Strategy["Strategy Adapter"]
        Governance["Vault Governance"]
        Audit["Vault Audit"]
        Token["Mock USDC"]
    end

    subgraph Backend["Backend Layer"]
        API["REST API"]
        Integration["Blockchain Integration"]
        Indexer["Event Indexer"]
        Verification["Audit Verification"]
    end

    subgraph Persistence["Persistence Layer"]
        DB[("PostgreSQL")]
    end

    UI --> Wallet
    Wallet --> Vault
    UI --> API

    Vault --> Strategy
    Vault --> Governance
    Vault --> Audit
    Vault --> Token

    API --> Integration
    Integration --> Indexer
    Integration --> Verification
    Indexer --> DB
    Verification --> DB
```

## 5.2 Smart Contract Components

### 5.2.1 NusaVault

**Responsibility:** Core ERC-4626 vault.

Functions:

- deposit()
- mint()
- withdraw()
- redeem()
- totalAssets()
- convertToShares()
- convertToAssets()
- maxDeposit()
- maxWithdraw()

Design considerations:

- Use OpenZeppelin ERC4626.
- Protect asset operations with appropriate access and pause controls.
- Ensure correct rounding behavior.
- Validate strategy accounting.
- Handle strategy liquidity constraints.

### 5.2.2 StrategyAdapter

**Responsibility:** Abstract yield strategy integration.

Functions:

- deposit()
- withdraw()
- totalAssets()
- harvest()

The initial implementation uses a simulated yield strategy.

Strategy accounting must be consistent with the assets actually held or recoverable by the strategy.

### 5.2.3 VaultGovernance

**Responsibility:** Administrative control.

Roles:

- DEFAULT_ADMIN_ROLE
- PAUSER_ROLE
- STRATEGY_MANAGER_ROLE

Functions:

- grantRole()
- revokeRole()
- pause()
- unpause()
- authorizeStrategy()
- updateStrategy()

### 5.2.4 VaultAudit

**Responsibility:** On-chain operational audit events.

Events:

- VaultCreated
- StrategyUpdated
- StrategyAllocationChanged
- EmergencyActionExecuted

The vault itself emits standard ERC-4626 Deposit and Withdraw events.

### 5.2.5 MockUSDC

**Responsibility:** Testing ERC-20 asset.

Characteristics:

- Six decimal places.
- Controlled minting.
- Standard ERC-20 interface.
- Test environment only.

## 5.3 Backend Components

The backend follows a layered architecture.

### API Layer

Responsibilities:

- Expose REST endpoints.
- Validate requests.
- Serialize responses.
- Apply pagination.

### Application Layer

Responsibilities:

- Coordinate use cases.
- Retrieve vault information.
- Process transaction queries.
- Coordinate audit verification.

### Domain Layer

Core domain concepts:

- Vault
- Asset
- Share
- Strategy
- Transaction
- AuditRecord

### Infrastructure Layer

Responsibilities:

- Web3j integration.
- RPC communication.
- PostgreSQL persistence.
- Blockchain event retrieval.
- Logging and monitoring.

## 5.4 Backend Module Structure

```text
com.nusavault
|
+-- api
|   +-- controller
|   +-- request
|   +-- response
|
+-- application
|   +-- vault
|   +-- transaction
|   +-- audit
|   +-- strategy
|
+-- domain
|   +-- model
|   +-- repository
|   +-- service
|
+-- infrastructure
|   +-- blockchain
|   |   +-- client
|   |   +-- contract
|   |   +-- event
|   |
|   +-- persistence
|   |   +-- entity
|   |   +-- repository
|   |
|   +-- monitoring
|
+-- configuration
```

## 5.5 Frontend Components

```text
src/
|
+-- app/
+-- components/
|   +-- common/
|   +-- wallet/
|   +-- vault/
|   +-- transaction/
|
+-- features/
|   +-- dashboard/
|   +-- deposit/
|   +-- withdrawal/
|   +-- portfolio/
|   +-- audit/
|
+-- hooks/
+-- services/
+-- contracts/
+-- types/
+-- utils/
```

---

# 6. Runtime View

## 6.1 Deposit Workflow

```mermaid
sequenceDiagram
    actor User
    participant UI as React Frontend
    participant Wallet as MetaMask
    participant Vault as NusaVault
    participant Token as MockUSDC
    participant Indexer as Backend Indexer
    participant DB as PostgreSQL

    User->>UI: Enter deposit amount
    UI->>Token: Check allowance
    UI->>Wallet: Request approval
    Wallet->>Token: approve()
    Token-->>UI: Approval confirmed

    UI->>Wallet: Request deposit transaction
    Wallet->>Vault: deposit()
    Vault->>Token: transferFrom()
    Vault->>Vault: Mint vault shares
    Vault-->>Wallet: Deposit event
    Wallet-->>UI: Transaction receipt

    Vault-->>Indexer: Deposit event
    Indexer->>DB: Store confirmed event
    UI->>UI: Refresh vault position
```

## 6.2 Withdrawal Workflow

```mermaid
sequenceDiagram
    actor User
    participant UI as React Frontend
    participant Wallet as MetaMask
    participant Vault as NusaVault
    participant Token as MockUSDC
    participant Indexer as Backend Indexer
    participant DB as PostgreSQL

    User->>UI: Enter withdrawal amount
    UI->>Vault: Preview withdrawal
    Vault-->>UI: Required shares
    UI->>Wallet: Request withdrawal
    Wallet->>Vault: withdraw()
    Vault->>Vault: Validate shares
    Vault->>Token: Transfer assets
    Vault->>Vault: Burn shares
    Vault-->>Wallet: Withdrawal event
    Wallet-->>UI: Transaction receipt

    Vault-->>Indexer: Withdrawal event
    Indexer->>DB: Store confirmed event
```

## 6.3 Blockchain Event Indexing

```mermaid
sequenceDiagram
    participant RPC as Ethereum RPC
    participant Worker as Event Indexer
    participant DB as PostgreSQL

    Worker->>DB: Load last indexed block
    Worker->>RPC: Request events from last block
    RPC-->>Worker: Return blockchain logs
    Worker->>Worker: Decode and validate events
    Worker->>DB: Persist events idempotently
    Worker->>DB: Update indexing checkpoint

    Note over Worker,DB: Repeat continuously

    RPC-->>Worker: RPC failure
    Worker->>Worker: Retry with backoff
    Worker->>DB: Resume from checkpoint
```

## 6.4 Audit Verification

```mermaid
sequenceDiagram
    actor Auditor
    participant UI as Frontend
    participant API as Spring Boot
    participant DB as PostgreSQL
    participant Blockchain as Ethereum

    Auditor->>UI: Request audit verification
    UI->>API: Submit transaction reference
    API->>DB: Retrieve audit record
    DB-->>API: Return stored fingerprint
    API->>API: Recalculate SHA-256
    API->>Blockchain: Verify transaction reference
    Blockchain-->>API: Return transaction data
    API->>API: Compare expected values
    API-->>UI: Verification result
```

---

# 7. Deployment View

## 7.1 Local Development Environment

```mermaid
flowchart TB
    subgraph Local["Developer Machine"]
        Frontend["React Container"]
        Backend["Spring Boot Container"]
        DB[("PostgreSQL Container")]
        Anvil["Anvil Local Blockchain"]
        Foundry["Foundry Toolchain"]
    end

    Frontend --> Backend
    Frontend --> Anvil
    Backend --> Anvil
    Backend --> DB
    Foundry --> Anvil
```

## 7.2 Testnet Environment

```mermaid
flowchart TB
    User["User Browser"]
    Frontend["React Web Application"]
    Backend["Spring Boot API"]
    DB[("PostgreSQL")]
    RPC["Sepolia RPC Provider"]
    Ethereum["Ethereum Sepolia"]
    Explorer["Block Explorer"]

    User --> Frontend
    Frontend --> Backend
    Frontend --> Ethereum
    Backend --> RPC
    RPC --> Ethereum
    Backend --> DB
    Ethereum --> Explorer
```

## 7.3 Deployment Components

| Component | Environment |
|---|---|
| Smart contracts | Anvil / Sepolia |
| Frontend | Local / Web hosting |
| Backend | Docker container |
| PostgreSQL | Docker / Managed database |
| RPC | Ethereum Sepolia provider |
| CI/CD | GitHub Actions |

---

# 8. Cross-Cutting Concepts

## 8.1 Security

### Smart Contract Security

- OpenZeppelin security components.
- Role-based access control.
- Reentrancy protection.
- Safe ERC-20 operations.
- Input validation.
- Restricted strategy authorization.
- Emergency pause.

### Backend Security

- API validation.
- Rate limiting.
- Restricted administrative endpoints.
- Secrets management.
- Structured security logging.

### Wallet Security

- User-controlled signing.
- No private key storage.
- Explicit transaction confirmation.
- Network validation.

## 8.2 Financial Accounting

The vault uses ERC-4626 accounting semantics.

Core relationship:

```text
Share Price = Total Assets / Total Share Supply
```

For the implementation:

- Use integer arithmetic.
- Respect ERC-4626 rounding requirements.
- Use virtual assets and shares to mitigate donation-based inflation attacks.
- Account for assets held by the vault and approved strategies.
- Avoid treating estimated yield as guaranteed profit.

## 8.3 Event Processing

Event processing must be:

- Idempotent.
- Restartable.
- Checkpoint-based.
- Reorg-aware.
- Observable.

The indexer shall not assume that a received event is permanently final.

## 8.4 Auditability

The system maintains transaction references and SHA-256 audit fingerprints.

Audit fingerprints are used to detect inconsistencies in indexed business data.

Ethereum transaction hashes and contract events remain the primary references for on-chain verification.

## 8.5 Observability

The system shall expose:

- Application health.
- RPC connectivity.
- Indexing progress.
- Failed event processing.
- API latency.
- Contract transaction references.

---

# 9. Architecture Decisions

The following ADRs establish the initial architecture.

## ADR-001: Use Ethereum EVM

**Decision:** Ethereum-compatible EVM network.

**Rationale:**

- Broad ecosystem.
- Established standards.
- Solidity compatibility.
- Large developer community.

## ADR-002: Use ERC-4626

**Decision:** Implement a tokenized vault using ERC-4626.

**Rationale:**

- Standardized vault interface.
- Share-based asset accounting.
- DeFi interoperability.
- Demonstrates practical DeFi engineering.

## ADR-003: Use Foundry

**Decision:** Foundry for smart contract development and testing.

**Rationale:**

- Solidity-native testing.
- Fuzz testing.
- Invariant testing.
- Gas reporting.
- Local blockchain integration.

## ADR-004: Use OpenZeppelin

**Decision:** OpenZeppelin Contracts.

**Rationale:**

- Standardized components.
- Established security practices.
- Reusable implementations.
- Reduced custom security-critical code.

## ADR-005: Use Java Spring Boot

**Decision:** Spring Boot for enterprise backend.

**Rationale:**

- Existing engineering expertise.
- Enterprise integration capabilities.
- Strong REST API ecosystem.
- Suitable for event-driven services.

## ADR-006: Use Web3j

**Decision:** Web3j for Java blockchain integration.

**Rationale:**

- Java-native Ethereum integration.
- Smart contract interaction.
- Transaction and event processing.
- Integration with Spring Boot.

## ADR-007: Use PostgreSQL

**Decision:** PostgreSQL for off-chain indexing.

**Rationale:**

- Transactional consistency.
- Relational querying.
- Historical transaction reporting.
- Mature database ecosystem.

## ADR-008: Use Wagmi and Viem

**Decision:** Wagmi and Viem for frontend blockchain interaction.

**Rationale:**

- Type-safe blockchain integration.
- React hooks.
- Wallet connectivity.
- Transaction management.

## ADR-009: Use Event-Driven Backend Integration

**Decision:** Blockchain events are indexed asynchronously.

**Rationale:**

- Decoupled processing.
- Better query performance.
- Recoverable event ingestion.
- Clear separation of on-chain and off-chain responsibilities.

## ADR-010: Simulated Yield Strategy

**Decision:** Implement a simulated strategy before integrating external DeFi protocols.

**Rationale:**

- Controlled testing.
- Reduced external dependencies.
- Focus on vault accounting.
- Safer development environment.

---

# 10. Quality Requirements

## 10.1 Security Scenarios

| Scenario | Expected Response |
|---|---|
| Unauthorized deposit configuration | Transaction reverts |
| Unauthorized strategy update | Access denied |
| Reentrancy attempt | Protected |
| Malicious strategy response | Validated or operation reverts |
| Paused vault deposit | Transaction reverts |
| Invalid withdrawal | Transaction reverts |

## 10.2 Reliability Scenarios

| Scenario | Expected Response |
|---|---|
| RPC unavailable | Retry and alert |
| Backend restart | Resume indexing |
| Duplicate blockchain event | Ignore duplicate |
| Blockchain reorganization | Reconcile indexed records |
| Database unavailable | Preserve checkpoint consistency |

## 10.3 Performance Scenarios

- Dashboard reads should use indexed backend data where appropriate.
- Critical financial operations execute directly through smart contracts.
- Contract gas consumption must be measured.
- Transaction history must support pagination.
- Event processing must avoid unbounded memory growth.

---

# 11. Risks and Technical Debt

| Risk | Impact | Mitigation |
|---|---|---|
| Smart contract vulnerabilities | Critical | Foundry tests and Slither |
| ERC-4626 accounting errors | Critical | Invariant testing |
| Strategy liquidity problems | High | Explicit liquidity model |
| RPC provider instability | Medium | Retry and checkpoint |
| Event indexing inconsistency | High | Reconciliation |
| Sepolia availability | Medium | Local Anvil environment |
| Web3j compatibility | Medium | Integration tests |
| Scope expansion | High | Prioritized MVP roadmap |

## 11.1 Known Limitations

The initial version does not provide:

- Real yield generation.
- Mainnet asset custody.
- External lending protocol integration.
- Cross-chain functionality.
- Production security audit.
- Institutional-grade multisignature governance.

These limitations must be clearly documented.

---

# 12. Glossary

| Term | Definition |
|---|---|
| DeFi | Decentralized Finance |
| EVM | Ethereum Virtual Machine |
| ERC-20 | Fungible token standard |
| ERC-4626 | Tokenized vault standard |
| TVL | Total Value Locked |
| APY | Annual Percentage Yield |
| Vault Share | Token representing ownership in a vault |
| Strategy | Mechanism for allocating vault assets |
| Gas | Cost of executing blockchain operations |
| RPC | Remote Procedure Call |
| Foundry | Ethereum smart contract development toolkit |
| Web3j | Java library for Ethereum integration |
| Wagmi | React library for Ethereum applications |
| Viem | TypeScript Ethereum interface library |
| Anvil | Local Ethereum development node |
| Sepolia | Ethereum public test network |

---

# Appendix A – Repository Structure

```text
nusavault/
|
+-- contracts/
|   +-- src/
|   +-- test/
|   +-- script/
|   +-- foundry.toml
|
+-- backend/
|   +-- src/
|   +-- pom.xml
|
+-- frontend/
|   +-- src/
|   +-- package.json
|
+-- infrastructure/
|   +-- docker/
|   +-- github-actions/
|
+-- docs/
|   +-- arc42.md
|   +-- REQUIREMENT.md
|   +-- SECURITY.md
|   +-- TEST_PLAN.md
|   +-- ADR/
|
+-- README.md
+-- docker-compose.yml
+-- .gitignore
```

---

# Appendix B – Architecture Evolution

## Version 1 – MVP

- ERC-4626 vault.
- Mock ERC-20.
- Simulated strategy.
- Role-based governance.
- Foundry testing.
- Spring Boot integration.
- React dashboard.
- Sepolia deployment.

## Version 2 – Advanced DeFi

- Multiple strategies.
- Multisignature governance.
- Timelock.
- Advanced risk monitoring.
- External protocol integration.
- Automated rebalancing.

## Version 3 – Enterprise Blockchain

- Institutional asset management.
- Advanced audit infrastructure.
- Cross-chain integration.
- Compliance and reporting extensions.
- Advanced analytics.

---

**End of Document**

NusaVault – arc42 Architecture Documentation
Version 1.0.0
