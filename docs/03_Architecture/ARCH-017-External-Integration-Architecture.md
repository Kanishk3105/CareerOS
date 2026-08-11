# ARCH-017 — External Integration Architecture

---

# 1. Document Control

| Field | Value |
|---|---|
| Document ID | ARCH-017 |
| Document Name | External Integration Architecture |
| System | CareerOS |
| Document Type | Architecture Specification |
| Version | 1.0 |
| Status | Draft |
| Date | 2026-08-11 |
| Owner | CareerOS Engineering |
| Related Architecture | ARCH-001 through ARCH-016 and ARCH-018 through ARCH-023 |

---

# 2. Purpose

This document defines the architecture for integrating CareerOS with external systems, providers, APIs, platforms, services, and third-party infrastructure.

The architecture SHALL provide controlled boundaries between CareerOS and external dependencies while maintaining:

- security;
- reliability;
- scalability;
- observability;
- data protection;
- provider isolation;
- failure resilience;
- maintainability.

---

# 3. Scope

This architecture covers:

- external APIs;
- authentication providers;
- AI providers;
- job-data providers;
- email providers;
- notification providers;
- file-storage providers;
- analytics providers;
- monitoring providers;
- payment providers if introduced;
- OAuth providers;
- webhooks;
- external data synchronization;
- provider credentials;
- retries;
- rate limits;
- timeouts;
- circuit breakers;
- provider failover;
- external data validation;
- integration monitoring.

---

# 4. Objectives

The integration architecture SHALL:

1. Isolate external dependencies from core business logic.
2. Protect provider credentials.
3. Handle provider failures safely.
4. Prevent uncontrolled external API usage.
5. Provide consistent internal interfaces.
6. Support provider replacement where practical.
7. Validate external data.
8. Monitor provider health.
9. Support retries for transient failures.
10. Respect provider rate limits and usage policies.
11. Prevent external data from bypassing security controls.
12. Minimize unnecessary external dependency coupling.

---

# 5. Design Principles

## 5.1 Provider Isolation

External providers SHALL be accessed through controlled integration boundaries.

---

## 5.2 Internal Abstraction

Core business services SHOULD depend on internal interfaces rather than provider-specific implementations.

---

## 5.3 Least Privilege

Provider credentials SHALL have only the permissions required.

---

## 5.4 Fail Gracefully

External provider failure SHALL not cause unnecessary failure of unrelated CareerOS functionality.

---

## 5.5 Validate External Data

External responses SHALL be treated as untrusted input until validated.

---

## 5.6 Observable Integrations

External requests SHALL be measurable and traceable.

---

## 5.7 No Provider Lock-In Where Practical

Provider-specific functionality SHOULD be isolated so replacement remains feasible.

---

# 6. High-Level Architecture

The logical integration architecture SHALL follow:

    CareerOS Service
          |
          v
    Integration Interface
          |
          v
    Provider Adapter
          |
          v
    External Provider
          |
          v
    External Response
          |
          v
    Validation / Mapping
          |
          v
    Internal Domain Model

---

# 7. Integration Layer

CareerOS SHOULD maintain a dedicated integration layer.

The integration layer SHALL handle:

- provider communication;
- authentication;
- request construction;
- response parsing;
- validation;
- retries;
- rate limits;
- error mapping;
- observability.

---

# 8. Provider Adapter

Each major external provider SHOULD have an adapter.

Example:

    AIService
       |
       v
    AIProviderInterface
       |
       +---- ProviderAAdapter
       |
       +---- ProviderBAdapter

---

# 9. Internal Interfaces

Business services SHOULD interact with stable internal interfaces.

Example:

    Recommendation Service
          |
          v
    JobDataProvider
          |
          v
    External Job Adapter

---

# 10. Provider-Specific Logic

Provider-specific logic SHALL remain inside integration adapters where practical.

Core business services SHOULD not contain provider-specific request construction.

---

# 11. External API Communication

External APIs SHALL be accessed through controlled clients.

Clients SHALL implement:

- authentication;
- timeout;
- retry;
- rate-limit handling;
- validation;
- error mapping;
- observability.

---

# 12. HTTP Client Configuration

External HTTP clients SHALL use:

- bounded connection pools;
- connection timeouts;
- request timeouts;
- response-size limits;
- secure TLS configuration.

---

# 13. Connection Pooling

Connection pooling MAY be used to reduce connection overhead.

Pool sizes SHALL be bounded.

---

# 14. Request Timeout

Every external request SHALL have a timeout.

No external request SHALL wait indefinitely.

---

# 15. Timeout Categories

Timeouts MAY be separated into:

    Connection Timeout
    Read Timeout
    Overall Request Timeout

---

# 16. Retry Strategy

Transient provider failures MAY be retried.

Retry behavior SHALL be provider-aware.

---

# 17. Retryable Errors

Examples include:

- connection reset;
- temporary network failure;
- HTTP 429;
- temporary HTTP 5xx;
- provider timeout.

---

# 18. Non-Retryable Errors

Examples include:

- invalid credentials;
- invalid request;
- unauthorized operation;
- unsupported request;
- permanent validation error.

---

# 19. Exponential Backoff

Retries SHOULD use exponential backoff.

---

# 20. Retry Jitter

Retry delays SHOULD include jitter to avoid synchronized retry bursts.

---

# 21. Maximum Retries

Every integration SHALL define a maximum retry count.

---

# 22. Retry Budget

Retries SHALL not consume unlimited resources.

The system SHOULD use retry budgets to prevent cascading failures.

---

# 23. Circuit Breaker

Critical external integrations MAY use circuit breakers.

Example:

    Normal
      |
      v
    External Provider
      |
      X repeated failures
      |
      v
    OPEN
      |
      v
    Fail Fast
      |
      v
    HALF OPEN
      |
      v
    Recovery
      |
      v
    CLOSED

---

# 24. Circuit Breaker States

A circuit breaker SHOULD support:

    CLOSED
    OPEN
    HALF_OPEN

---

# 25. Circuit Breaker Recovery

The circuit SHOULD periodically test whether the provider has recovered.

---

# 26. Rate Limits

External integrations SHALL respect provider rate limits.

---

# 27. Rate-Limit Handling

When a provider returns a rate-limit response:

1. determine retry eligibility;
2. respect provider-provided retry timing;
3. apply backoff;
4. reduce request rate;
5. record the event.

---

# 28. Internal Rate Limiting

CareerOS MAY enforce internal limits before calling external providers.

---

# 29. Provider Quotas

The system SHOULD monitor provider quotas where APIs expose them.

---

# 30. Provider Usage

Provider usage SHOULD be tracked for:

- requests;
- tokens;
- bandwidth;
- storage;
- processing;
- cost.

---

# 31. Provider Credentials

Provider credentials SHALL be stored securely.

Credentials SHALL not be committed to source control.

---

# 32. Secret Management

External credentials SHALL use the secret-management architecture defined by ARCH-013.

---

# 33. Credential Rotation

Provider credentials SHOULD support rotation.

---

# 34. Credential Expiration

Expiring credentials SHALL be monitored where provider capabilities allow.

---

# 35. OAuth Integrations

OAuth integrations SHALL securely handle:

- authorization codes;
- access tokens;
- refresh tokens;
- scopes;
- redirect URIs.

---

# 36. OAuth Token Storage

OAuth tokens SHALL be encrypted or otherwise securely protected according to their sensitivity.

---

# 37. OAuth Scope Minimization

OAuth scopes SHALL request only required permissions.

---

# 38. OAuth Token Refresh

Expired access tokens SHOULD be refreshed using secure server-side mechanisms.

---

# 39. OAuth Revocation

The system SHOULD support provider-side token revocation where available.

---

# 40. Redirect URI Security

OAuth redirect URIs SHALL be explicitly allowlisted.

---

# 41. Webhook Architecture

External providers MAY send webhooks to CareerOS.

Webhook endpoints SHALL:

- authenticate requests;
- validate signatures;
- validate payloads;
- prevent replay;
- provide idempotent processing.

---

# 42. Webhook Authentication

Webhook requests SHOULD use provider-supported signature verification.

---

# 43. Webhook Replay Protection

Webhook processing SHOULD validate:

- timestamp;
- event ID;
- signature;
- previously processed event state.

---

# 44. Webhook Idempotency

Webhook handlers SHALL tolerate duplicate delivery.

---

# 45. Webhook Processing

Webhook requests SHOULD be acknowledged quickly and processed asynchronously when processing is expensive.

---

# 46. Webhook Flow

    External Provider
          |
          v
    Webhook Endpoint
          |
          v
    Validate Signature
          |
          v
    Validate Payload
          |
          v
    Queue
          |
          v
    Background Worker
          |
          v
    Business Service

---

# 47. External Data Validation

All external responses SHALL be validated before entering business logic.

Validation SHALL cover:

- schema;
- type;
- required fields;
- ranges;
- formats;
- allowed values.

---

# 48. External Data Mapping

Provider-specific response formats SHOULD be mapped to internal domain models.

---

# 49. External Data Normalization

External data SHOULD be normalized before being stored.

---

# 50. Provider Schema Changes

Provider API changes SHALL be isolated through adapters.

---

# 51. API Versioning

External integrations SHOULD use stable provider API versions where available.

---

# 52. Provider Deprecation

Provider deprecation notices SHALL be monitored.

---

# 53. Integration Compatibility

Provider adapters SHOULD be tested against supported API versions.

---

# 54. AI Provider Integration

AI integrations SHALL follow ARCH-008 and ARCH-013.

AI providers MAY be used for:

- document analysis;
- career analysis;
- recommendation generation;
- summarization;
- skill extraction.

---

# 55. AI Provider Isolation

Core services SHOULD use an internal AI interface.

Example:

    Career Service
         |
         v
    AIService
         |
         +---- Provider Adapter A
         |
         +---- Provider Adapter B

---

# 56. AI Provider Failover

Multiple AI providers MAY be supported where business requirements justify it.

---

# 57. AI Provider Selection

Provider selection MAY depend on:

- model capability;
- latency;
- cost;
- availability;
- rate limits;
- data-processing requirements.

---

# 58. AI Provider Cost Monitoring

AI integrations SHOULD monitor:

- token usage;
- request count;
- estimated cost;
- provider limits.

---

# 59. Job Data Provider Integration

External job providers MAY supply:

- job listings;
- company information;
- job metadata;
- salary information;
- skills;
- location.

---

# 60. Job Data Validation

Imported jobs SHALL be validated before being stored or exposed to users.

---

# 61. Job Deduplication

Imported job listings SHOULD be deduplicated.

Potential identifiers include:

- provider job ID;
- canonical URL;
- normalized company;
- normalized title.

---

# 62. Job Synchronization

Job synchronization MAY run asynchronously through ARCH-016.

---

# 63. Job Synchronization Failure

Failed synchronization SHALL not corrupt existing valid job data.

---

# 64. Email Provider Integration

Email providers MAY be used for:

- verification;
- password reset;
- alerts;
- recommendations;
- notifications.

---

# 65. Email Provider Isolation

Email delivery SHALL be abstracted behind an internal notification interface.

---

# 66. Email Delivery Status

The system SHOULD track:

- accepted;
- delivered where available;
- bounced;
- rejected;
- failed.

---

# 67. Notification Provider Integration

Push or messaging providers SHALL be accessed through controlled adapters.

---

# 68. File Storage Integration

Object storage providers SHALL follow ARCH-012.

The integration layer SHALL manage:

- upload;
- download;
- deletion;
- metadata;
- signed URLs.

---

# 69. Storage Provider Credentials

Storage credentials SHALL remain server-side.

---

# 70. Analytics Integration

Analytics providers MAY receive aggregated product events.

Sensitive personal data SHOULD not be sent unless explicitly required and approved.

---

# 71. Monitoring Provider Integration

Monitoring systems SHALL receive telemetry according to ARCH-014.

---

# 72. External Service Health

Critical providers SHOULD have health monitoring.

---

# 73. Provider Health Metrics

Recommended metrics include:

    provider_requests_total
    provider_errors_total
    provider_latency
    provider_timeouts
    provider_rate_limits
    provider_retries

---

# 74. Provider Health Dashboard

A provider dashboard SHOULD show:

- availability;
- latency;
- errors;
- retries;
- rate limits;
- usage.

---

# 75. Provider Alerts

Alerts MAY trigger when:

- error rate exceeds threshold;
- latency increases significantly;
- provider becomes unavailable;
- rate limits are exceeded;
- credentials expire.

---

# 76. External Dependency Inventory

CareerOS SHOULD maintain an inventory of external dependencies.

Example:

| Provider | Purpose | Criticality | Authentication | Failure Strategy |
|---|---|---|---|---|
| AI Provider | AI Processing | High | API Key | Retry / Failover |
| Job Provider | Job Data | High | API/OAuth | Retry / Degrade |
| Email Provider | Email | Medium | API Key | Retry |
| Storage Provider | Files | High | Service Credential | Retry / Fail |
| Monitoring | Observability | Medium | API Credential | Buffer |

---

# 77. Criticality Classification

External integrations SHOULD be classified:

    CRITICAL
    HIGH
    MEDIUM
    LOW

---

# 78. Critical Integration

A critical integration failure may prevent essential functionality.

---

# 79. High Integration

A high-criticality provider failure may significantly degrade product functionality.

---

# 80. Medium Integration

A medium-criticality provider failure affects selected features but not core operation.

---

# 81. Low Integration

A low-criticality provider failure affects optional functionality.

---

# 82. Failure Isolation

External provider failures SHOULD be isolated to dependent functionality.

---

# 83. Graceful Degradation

When possible, CareerOS SHOULD provide degraded functionality instead of complete failure.

Example:

    Recommendation Provider Unavailable
              |
              v
    Show Existing Recommendations
              |
              v
    Retry Generation Later

---

# 84. Fallback Strategy

Fallbacks MAY include:

- cached result;
- secondary provider;
- reduced functionality;
- asynchronous retry;
- user-visible retry option.

---

# 85. Provider Failover

Failover MAY be implemented for critical providers.

---

# 86. Failover Conditions

Failover MAY occur after:

- repeated timeouts;
- provider outage;
- rate-limit exhaustion;
- service degradation.

---

# 87. Failover Safety

Failover SHALL not bypass:

- authorization;
- privacy controls;
- data-processing restrictions;
- security requirements.

---

# 88. External API Pagination

Integration clients SHALL correctly handle provider pagination.

---

# 89. External API Filtering

Provider-side filtering SHOULD be used when supported to reduce unnecessary data transfer.

---

# 90. External API Batch Operations

Batch APIs MAY be used to improve efficiency when supported.

---

# 91. External API Payload Limits

Clients SHALL respect provider request and response-size limits.

---

# 92. Provider Response Limits

Responses SHALL have bounded processing and memory usage.

---

# 93. External API Caching

Caching MAY be used according to ARCH-015.

Provider rules and freshness requirements SHALL be respected.

---

# 94. External API Queueing

High-volume external calls SHOULD be processed asynchronously through ARCH-016 where appropriate.

---

# 95. External API Concurrency

Concurrency SHALL be limited according to provider capacity and rate limits.

---

# 96. External API Idempotency

Where provider APIs support idempotency keys, CareerOS SHOULD use them for retryable write operations.

---

# 97. External Write Operations

External write operations SHALL be carefully protected against duplicate execution.

---

# 98. External Transactions

CareerOS SHALL not assume that external providers participate in CareerOS database transactions.

---

# 99. Partial External Failure

If an external operation succeeds but local processing fails, reconciliation SHALL be possible.

---

# 100. Reconciliation

Critical external integrations SHOULD support reconciliation jobs.

Example:

    Local State
       |
       v
    Compare
       |
       v
    External State
       |
       v
    Resolve Differences

---

# 101. Synchronization State

External synchronization MAY track:

    provider
    lastSyncAt
    syncCursor
    status
    failureCount

---

# 102. Sync Cursor

Incremental providers MAY use cursors or timestamps to avoid repeatedly processing the same data.

---

# 103. Full Synchronization

Full synchronization MAY be performed when:

- initial integration is created;
- incremental state is lost;
- reconciliation is required.

---

# 104. Incremental Synchronization

Incremental synchronization SHOULD be preferred for large datasets.

---

# 105. Synchronization Scheduling

Synchronization SHOULD use ARCH-016 for scheduled processing.

---

# 106. External Integration Security

All integrations SHALL follow ARCH-013.

---

# 107. Secret Protection

Provider credentials SHALL never be exposed to frontend clients unless explicitly required and safe.

---

# 108. TLS

External API communication SHALL use secure TLS.

---

# 109. Certificate Validation

TLS certificate validation SHALL remain enabled.

---

# 110. Request Signing

Where providers support request signing, CareerOS SHOULD use it for sensitive operations.

---

# 111. Webhook Security

Webhook endpoints SHALL verify authenticity before processing events.

---

# 112. External Data Privacy

External providers SHALL receive only data required for the requested operation.

---

# 113. Data Processing Boundaries

CareerOS SHALL identify what data may be sent to each provider.

---

# 114. Provider Data Retention

Where provider policies expose retention behavior, it SHALL be reviewed before integration.

---

# 115. External Data Deletion

When user data is deleted, integrations SHALL be reviewed for required downstream deletion or revocation.

---

# 116. Provider Terms

Integrations SHALL respect provider:

- terms of service;
- API limits;
- data-processing rules;
- acceptable-use policies.

---

# 117. External Integration Observability

All critical external integrations SHALL integrate with ARCH-014.

---

# 118. Request Logging

External requests SHOULD log safe metadata such as:

    provider
    operation
    status
    latency
    retryCount
    correlationId

Secrets SHALL never be logged.

---

# 119. Trace Propagation

Trace context SHOULD be propagated to external requests where supported.

---

# 120. External Errors

Provider errors SHALL be mapped into internal error categories.

Example:

    PROVIDER_TIMEOUT
    PROVIDER_RATE_LIMIT
    PROVIDER_UNAVAILABLE
    PROVIDER_AUTH_FAILURE
    PROVIDER_VALIDATION_ERROR

---

# 121. Error Abstraction

Business services SHOULD not depend on provider-specific error formats.

---

# 122. Provider Error Mapping

Adapters SHALL translate provider-specific errors into internal errors.

---

# 123. Integration Testing

Each integration SHALL have:

- unit tests;
- contract tests;
- integration tests;
- failure tests.

---

# 124. Mock Providers

Development and automated testing SHOULD use mock providers where appropriate.

---

# 125. Sandbox Environments

Providers offering sandbox environments SHOULD be used for testing.

---

# 126. Production Credential Protection

Production provider credentials SHALL never be used in local development unless explicitly authorized.

---

# 127. Contract Testing

Provider adapters SHOULD verify expected request and response contracts.

---

# 128. Provider API Change Detection

Critical integrations SHOULD detect breaking provider changes through automated tests or monitoring.

---

# 129. Integration Deployment

Integration changes SHOULD be deployed independently from unrelated business logic where practical.

---

# 130. Feature Flags

New external integrations MAY be introduced behind feature flags.

---

# 131. Rollback

Integration changes SHALL support controlled rollback.

---

# 132. Provider Migration

Provider migration SHALL support:

1. new adapter implementation;
2. compatibility testing;
3. controlled traffic migration;
4. monitoring;
5. rollback capability.

---

# 133. Dual Provider Operation

Critical migrations MAY temporarily run two providers for validation.

---

# 134. Provider Decommissioning

A provider SHALL be decommissioned only after:

- dependent functionality is migrated;
- credentials are revoked;
- scheduled jobs are removed;
- webhooks are disabled;
- monitoring is removed;
- data obligations are resolved.

---

# 135. Cost Monitoring

External provider costs SHOULD be monitored.

---

# 136. Cost Controls

The system MAY implement:

- quotas;
- usage limits;
- request throttling;
- provider-specific budgets.

---

# 137. Provider Abuse Protection

User-triggered external calls SHALL be rate-limited where necessary.

---

# 138. User Quotas

CareerOS MAY impose user-level quotas for expensive integrations.

---

# 139. Administrative Quotas

Administrative controls MAY configure global provider quotas.

---

# 140. Background Integration Processing

Long-running or high-volume provider operations SHOULD use ARCH-016.

---

# 141. Integration Caching

Repeated read requests MAY use ARCH-015.

---

# 142. Integration Security Monitoring

Security-relevant provider behavior SHOULD be monitored.

Examples:

- credential failures;
- unusual request volume;
- unexpected regions;
- webhook signature failures.

---

# 143. Incident Response

External provider incidents SHALL integrate with the incident-response process defined by ARCH-013 and ARCH-014.

---

# 144. Provider Outage Runbook

Critical integrations SHOULD have runbooks covering:

- detection;
- confirmation;
- impact assessment;
- failover;
- communication;
- recovery;
- reconciliation.

---

# 145. Data Reconciliation

After provider recovery, synchronization SHALL verify that local state is consistent where required.

---

# 146. External Integration Availability

Availability requirements SHALL be defined independently for each critical provider.

---

# 147. Dependency Budget

Critical workflows SHOULD minimize the number of synchronous external dependencies.

---

# 148. Synchronous Dependency Chain

The system SHOULD avoid excessive chains such as:

    API
      |
      v
    Service A
      |
      v
    Provider A
      |
      v
    Provider B
      |
      v
    Provider C

---

# 149. Asynchronous Decoupling

Where practical, non-critical external operations SHOULD be decoupled through queues.

---

# 150. Integration Architecture Constraints

The following SHALL apply:

1. External providers SHALL be isolated behind integration boundaries.
2. Provider credentials SHALL be protected.
3. External data SHALL be validated.
4. External requests SHALL have timeouts.
5. Retry behavior SHALL be bounded.
6. Provider rate limits SHALL be respected.
7. Critical integrations SHALL be observable.
8. Webhooks SHALL be authenticated.
9. Provider-specific errors SHALL be mapped to internal errors.
10. External failures SHALL not bypass CareerOS security controls.

---

# 151. Quality Attributes

| Attribute | Requirement |
|---|---|
| Reliability | Handle provider failures safely |
| Security | Protect credentials and external data |
| Scalability | Support increasing integration traffic |
| Maintainability | Isolate provider-specific logic |
| Availability | Reduce impact of provider outages |
| Performance | Use bounded and efficient requests |
| Observability | Monitor external dependencies |
| Privacy | Minimize external data sharing |
| Flexibility | Support provider replacement |
| Resilience | Retry and recover from transient failures |

---

# 152. Implementation Checklist

Before production approval:

- [ ] External provider inventory created.
- [ ] Provider criticality defined.
- [ ] Provider adapters implemented.
- [ ] Internal integration interfaces defined.
- [ ] Provider credentials secured.
- [ ] OAuth security configured where required.
- [ ] Webhook authentication implemented.
- [ ] Webhook replay protection implemented.
- [ ] External request timeouts configured.
- [ ] Retry policies configured.
- [ ] Exponential backoff configured.
- [ ] Rate-limit handling implemented.
- [ ] Circuit breakers configured where required.
- [ ] External response validation implemented.
- [ ] Provider error mapping implemented.
- [ ] External API metrics implemented.
- [ ] External tracing implemented where required.
- [ ] Provider outage alerts configured.
- [ ] Integration tests implemented.
- [ ] Contract tests implemented.
- [ ] Failure tests completed.
- [ ] Provider migration strategy documented.
- [ ] Provider decommissioning strategy documented.
- [ ] Cost monitoring configured.
- [ ] Integration runbooks created.

---

# 153. Requirements Traceability

This architecture SHALL remain traceable to applicable requirements covering:

- external APIs;
- authentication providers;
- AI providers;
- job providers;
- notification providers;
- storage;
- OAuth;
- webhooks;
- synchronization;
- external reliability;
- security;
- performance.

Exact requirement identifiers SHALL be maintained through ARCH-022.

---

# 154. Related Architecture Documents

This document is related to:

- ARCH-001 — System Architecture Overview.
- ARCH-002 — Frontend Architecture.
- ARCH-003 — Backend Architecture.
- ARCH-004 — Service Architecture.
- ARCH-005 — Database Architecture.
- ARCH-006 — API Architecture.
- ARCH-007 — Authentication & Authorization Architecture.
- ARCH-008 — AI Architecture.
- ARCH-009 — Career Memory Architecture.
- ARCH-010 — Job Recommendation Architecture.
- ARCH-011 — Event & Notification Architecture.
- ARCH-012 — File & Document Storage Architecture.
- ARCH-013 — Security Architecture.
- ARCH-014 — Observability Architecture.
- ARCH-015 — Caching Architecture.
- ARCH-016 — Background Jobs & Queue Architecture.
- ARCH-018 — Deployment & Infrastructure Architecture.
- ARCH-019 — Scalability & Performance Architecture.
- ARCH-020 — Disaster Recovery & Resilience Architecture.
- ARCH-021 — Architecture Decision Records.
- ARCH-022 — Requirements Architecture Traceability.
- ARCH-023 — Final Architecture Specification.

---

# 155. Architecture Decision Records

Material external-integration decisions SHALL be documented through ARCH-021.

Examples include:

- selecting an AI provider;
- selecting a job-data provider;
- selecting an email provider;
- selecting an OAuth provider;
- selecting a storage provider;
- introducing provider failover;
- changing provider architecture;
- changing integration protocols;
- changing synchronization strategy.

---

# 156. Deviation Management

Any material deviation from this external integration architecture SHALL require architecture review.

Security-sensitive deviations SHALL receive explicit security review.

---

# 157. Document Status

This document establishes the technical External Integration Architecture for CareerOS.

All external integrations SHALL conform to this architecture after approval.

Material deviations SHALL be documented through an Architecture Decision Record.

---

# 158. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-11 | Initial External Integration Architecture |

---

# 159. Approval

This document establishes the approved architectural direction for CareerOS external integrations.

Implementation SHALL follow this architecture unless an approved Architecture Decision Record authorizes a deviation.

---

**End of ARCH-017 — External Integration Architecture**