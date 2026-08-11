# ARCH-004 — Service Architecture

| Field | Value |
|---|---|
| **Document ID** | ARCH-004 |
| **Title** | Service Architecture |
| **Status** | Approved |
| **Version** | 1.0 |
| **Owner** | Founder |
| **Reviewers** | Principal Software Architect |
| **Last Updated** | 2026-08-11 |

---

# 1. Purpose

This document defines the service-level architecture of CareerOS.

The service architecture establishes how major CareerOS capabilities are organized, how responsibilities are separated, how services communicate, and how the system maintains clear ownership boundaries.

The architecture SHALL support modular development, independent testing, controlled dependencies, scalability, security, observability, reliability, and future evolution.

---

# 2. Architectural Goals

The service architecture SHALL:

- Separate major business capabilities into well-defined domains.
- Maintain clear ownership of business logic.
- Prevent uncontrolled coupling between domains.
- Provide stable interfaces between major subsystems.
- Support horizontal scaling where required.
- Support asynchronous processing for long-running operations.
- Centralize cross-cutting concerns where appropriate.
- Maintain clear data ownership.
- Support secure service communication.
- Support observability across all major services.
- Maintain traceability to approved requirements and architecture decisions.

---

# 3. Service Architecture Principles

CareerOS SHALL follow the following principles:

1. Single responsibility.
2. Explicit service boundaries.
3. High cohesion.
4. Low coupling.
5. Contract-first communication.
6. Secure-by-default communication.
7. Observable operations.
8. Stateless request processing where practical.
9. Asynchronous processing for long-running workloads.
10. Domain-owned data.
11. Controlled dependency direction.
12. Backward-compatible contract evolution.
13. Failure isolation.
14. Idempotent processing where required.
15. Infrastructure independence for business logic.

---

# 4. Logical Service Architecture

The logical service architecture is:

```text
                         ┌─────────────────────────┐
                         │       Web Client         │
                         │    React / Frontend      │
                         └────────────┬────────────┘
                                      │
                                      ▼
                         ┌─────────────────────────┐
                         │       API Gateway        │
                         │ Routing / Auth / Limits  │
                         └────────────┬────────────┘
                                      │
             ┌────────────────────────┼────────────────────────┐
             │                        │                        │
             ▼                        ▼                        ▼
    ┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐
    │ Identity / Auth │      │   User / Career │      │ Application     │
    │     Service     │      │     Services    │      │    Service      │
    └─────────────────┘      └─────────────────┘      └─────────────────┘
             │                        │                        │
             └────────────────────────┼────────────────────────┘
                                      │
                                      ▼
                           ┌──────────────────────┐
                           │      AI Service      │
                           │ Orchestration Layer  │
                           └──────────┬───────────┘
                                      │
                  ┌───────────────────┼───────────────────┐
                  │                   │                   │
                  ▼                   ▼                   ▼
          ┌───────────────┐   ┌───────────────┐   ┌───────────────┐
          │ Career Memory │   │ Recommendation│   │ Resume / File │
          │    Service    │   │    Service    │   │    Services   │
          └───────────────┘   └───────────────┘   └───────────────┘
                  │                   │                   │
                  └───────────────────┼───────────────────┘
                                      │
                                      ▼
                           ┌──────────────────────┐
                           │ Event / Queue Layer  │
                           └──────────┬───────────┘
                                      │
                    ┌─────────────────┼─────────────────┐
                    ▼                 ▼                 ▼
              Notifications      Background Jobs    Integrations

5. Service Boundaries

The primary logical services are:

Service	Primary Responsibility
Identity Service	Authentication and identity
User Service	User profile and preferences
Career Service	Career information and goals
Resume Service	Resume management and generation
Job Application Service	Job application tracking
Interview Service	Interview preparation
AI Service	AI orchestration
Career Memory Service	Long-term career context
Recommendation Service	Job and career recommendations
Notification Service	User notifications
File Service	File and document management
Background Job Service	Asynchronous processing
API Service	External application boundary
Observability Service	Logs, metrics and traces

These boundaries are logical boundaries and do not require each service to initially be deployed as a separate process.

6. Identity Service

The Identity Service SHALL manage authentication and identity-related operations.

Responsibilities SHALL include:

User registration.
User login.
User logout.
Password management.
Password reset.
Email verification.
Authentication tokens.
Session management.
Device sessions.
Account lockout.
Authentication security events.

The Identity Service SHALL NOT own:

Career history.
Resume content.
Job applications.
AI memory.
Job recommendations.
Interview records.
7. User Service

The User Service SHALL manage user-specific profile information.

Responsibilities SHALL include:

User profile.
Professional information.
User preferences.
Career preferences.
User settings.
Profile metadata.
User personalization settings.

The User Service SHALL consume authenticated identity information from the Identity Service.

8. Career Service

The Career Service SHALL manage career-related information.

Responsibilities SHALL include:

Career goals.
Skills.
Experience.
Education.
Career interests.
Career milestones.
Professional history.
Career progression data.

Career data SHALL remain isolated from authentication data.

9. Resume Service

The Resume Service SHALL manage resume-related operations.

Responsibilities SHALL include:

Resume records.
Resume versions.
Resume templates.
Resume generation requests.
Resume metadata.
Resume export operations.
Resume history.

AI-powered resume generation SHALL be delegated to the AI Service.

10. Job Application Service

The Job Application Service SHALL manage job application records.

Responsibilities SHALL include:

Job application creation.
Application status.
Application dates.
Company information.
Job information.
Recruiter information.
Application notes.
Application history.
Application-related events.
11. Interview Service

The Interview Service SHALL manage interview preparation and tracking.

Responsibilities SHALL include:

Interview records.
Interview preparation.
Interview questions.
Preparation sessions.
Interview feedback.
Interview history.
Interview scheduling information.
12. AI Service

The AI Service SHALL provide the primary AI orchestration boundary.

Responsibilities SHALL include:

AI model selection.
Prompt orchestration.
Context assembly.
AI request validation.
AI response normalization.
AI provider abstraction.
Token and usage tracking.
AI safety controls.
AI request auditing where required.
Model fallback handling.

Business services SHALL NOT directly couple themselves to a specific external AI provider.

13. Career Memory Service

The Career Memory Service SHALL manage persistent career context used for personalization.

Responsibilities SHALL include:

Career facts.
User preferences.
Previous relevant interactions.
Career events.
AI-relevant context.
Memory retrieval.
Memory updates.
Memory lifecycle management.

The service SHALL enforce authorization before exposing personal career context.

14. Recommendation Service

The Recommendation Service SHALL manage recommendation generation and storage.

Responsibilities SHALL include:

Job recommendations.
Career recommendations.
Recommendation scoring.
Candidate-job matching.
Recommendation history.
Recommendation explanations.
Recommendation refresh operations.

Recommendation generation MAY use data from:

User profile.
Career history.
Skills.
Job applications.
Career memory.
User preferences.
15. Notification Service

The Notification Service SHALL manage user notifications.

Responsibilities SHALL include:

In-app notifications.
Email notifications.
Notification preferences.
Notification delivery status.
Notification templates.
Notification events.
Notification retry handling.

Long-running notification delivery SHALL be processed asynchronously.

16. File Service

The File Service SHALL manage uploaded and generated files.

Responsibilities SHALL include:

Resume files.
Cover letters.
Certificates.
Uploaded documents.
Generated documents.
File metadata.
File access permissions.
File lifecycle management.

Binary files SHALL NOT be stored directly inside the primary relational database unless explicitly approved.

17. Background Job Service

The Background Job Service SHALL process operations that do not need to block the user's request.

Examples include:

AI generation.
Document processing.
Email delivery.
Recommendation refresh.
File processing.
Analytics processing.
Scheduled maintenance.
Data synchronization.

Background jobs SHALL support:

Retry.
Failure handling.
Idempotency where required.
Dead-letter handling.
Monitoring.
18. API Service

The API Service SHALL provide the external application boundary.

Responsibilities SHALL include:

Request routing.
Authentication enforcement.
Authorization enforcement.
Request validation.
Response formatting.
API versioning.
Rate limiting.
Error normalization.
Request correlation.
API documentation.

The API layer SHALL NOT contain large amounts of domain business logic.

19. Observability Service

The Observability layer SHALL provide cross-service visibility.

Responsibilities SHALL include:

Structured logging.
Metrics collection.
Distributed tracing.
Error tracking.
Request correlation.
Service health monitoring.
Performance monitoring.
Alerting integration.
20. Service Communication

Services SHALL communicate using the appropriate communication mechanism.

Supported communication patterns SHALL include:

Synchronous HTTP/REST.
Asynchronous events.
Background queues.
Internal service interfaces.

The communication method SHALL be selected based on latency, consistency, reliability, and workload requirements.

21. Synchronous Communication

Synchronous communication SHALL be used when:

An immediate response is required.
The operation is short-lived.
The caller requires the result before continuing.
Request-level consistency is required.
The operation does not create unnecessary coupling.

Examples include:

API → Identity Service
API → User Service
API → Career Service
API → Application Service
API → Resume Service
22. Asynchronous Communication

Asynchronous communication SHALL be preferred for:

AI generation.
Email delivery.
Document processing.
Recommendation refresh.
Large file processing.
Scheduled operations.
External synchronization.
Non-critical secondary workflows.

Asynchronous processing SHALL prevent long-running operations from unnecessarily blocking user-facing requests.

23. Event Architecture

Services MAY publish domain events.

Examples include:

UserRegistered
EmailVerified
UserLoggedIn
PasswordChanged
ResumeCreated
ResumeUpdated
ResumeGenerated
ApplicationCreated
ApplicationStatusChanged
InterviewScheduled
RecommendationGenerated
NotificationRequested
FileUploaded
FileProcessed

Events SHALL contain only the information required by consumers.

Sensitive information SHALL NOT be unnecessarily included in events.

24. Event Consumers

Consumers SHALL process only events relevant to their responsibilities.

For example:

ApplicationCreated
        │
        ├──> Career Memory Service
        │
        ├──> Notification Service
        │
        └──> Analytics / Observability

Consumers SHALL be independently deployable where the architecture requires independent deployment.

25. Dependency Rules

Services SHALL NOT create circular dependencies.

A service SHALL:

Depend only on approved contracts.
Avoid direct access to another service's internal implementation.
Avoid direct modification of another service's data.
Avoid hidden runtime dependencies.
Keep dependency direction explicit.
26. Database Ownership

Each major domain SHALL own its data.

Examples:

Identity Service       → Identity Data
User Service           → User Data
Career Service         → Career Data
Resume Service         → Resume Data
Application Service    → Application Data
Interview Service      → Interview Data
Memory Service         → Memory Data
Recommendation Service → Recommendation Data
Notification Service   → Notification Data

Cross-domain data access SHALL occur through service contracts or approved read models.

27. Cross-Service Data Access

A service SHALL NOT directly modify another service's owned database tables.

If another domain's data is required, the consuming service SHALL use one of:

Service API.
Approved shared read model.
Domain event.
Materialized projection.

Direct database coupling SHALL require explicit architecture approval.

28. Transaction Boundaries

Transactions SHALL normally remain inside a single service boundary.

Distributed transactions SHALL be avoided unless explicitly required.

For multi-service workflows, CareerOS SHOULD prefer:

Events.
Saga-like workflows.
Compensating actions.
Idempotent operations.
29. API Contract Rules

Service APIs SHALL define:

Request schema.
Response schema.
Authentication requirements.
Authorization requirements.
Validation rules.
Error codes.
Versioning rules.
Idempotency requirements where applicable.

Breaking API changes SHALL require versioning or an approved migration strategy.

30. Error Handling

Services SHALL return standardized errors.

Errors SHOULD include:

Error code.
Human-readable message.
Request identifier.
Optional validation details.

Internal implementation details SHALL NOT be exposed to clients.

Stack traces SHALL NOT be returned to users.

31. Security Between Services

Service-to-service communication SHALL use appropriate security controls.

Controls SHALL include where applicable:

TLS.
Authentication.
Authorization.
Service identity.
Secure secrets.
Request validation.
Rate limiting.
Network restrictions.

Services SHALL follow the security architecture defined by ARCH-013.

32. Authentication Propagation

Authenticated requests SHALL carry trusted identity context.

The identity context MAY include:

User ID
Session ID
Authentication method
Authorization context
Request ID

Services SHALL validate the authenticity of identity information before using it for authorization decisions.

33. Authorization

Authentication SHALL establish identity.

Authorization SHALL determine whether the authenticated identity may perform the requested operation.

Authorization checks SHALL occur at the appropriate service boundary.

A service SHALL NOT assume authorization merely because a request originated from another internal component.

34. Service Observability

Every production service SHALL provide:

Structured logs.
Request identifiers.
Health checks.
Error metrics.
Latency metrics.
Dependency metrics.
Important business metrics where applicable.
35. Request Correlation

A unique request or correlation identifier SHOULD be propagated across service boundaries.

Example:

Client
  |
  | Request-ID: abc-123
  v
API
  |
  | Request-ID: abc-123
  v
Application Service
  |
  | Request-ID: abc-123
  v
Notification Service

This SHALL allow failures to be traced across multiple services.

36. Health Checks

Production services SHOULD expose health endpoints.

Recommended endpoints:

/health
/ready

/health SHALL indicate process-level availability.

/ready SHALL indicate whether the service is ready to accept traffic and required dependencies are available.

37. Resilience

Services SHALL support appropriate resilience mechanisms.

These MAY include:

Timeouts.
Retries.
Circuit breakers.
Idempotency.
Graceful degradation.
Queue-based recovery.
Dead-letter queues.
Fallback responses.

Retries SHALL NOT be used blindly for non-idempotent operations.

38. Failure Isolation

Failure of one service SHOULD NOT unnecessarily bring down the entire platform.

Examples:

Notification failure SHALL NOT prevent application creation.
Recommendation failure SHALL NOT prevent profile access.
AI provider failure SHALL NOT prevent basic career management.
File processing failure SHALL NOT corrupt the original upload.
Analytics failure SHALL NOT block core business operations.
39. Scalability

Stateless services SHOULD be horizontally scalable.

Potential scaling candidates include:

API service.
AI workers.
Recommendation workers.
File processors.
Notification workers.
Background job workers.

Stateful components SHALL use appropriate persistence and scaling strategies.

40. Service Statelessness

User-facing request services SHOULD remain stateless where practical.

Persistent state SHALL be stored in approved data stores.

Session state SHALL use the centralized authentication/session architecture rather than local process memory.

41. Configuration Management

Service configuration SHALL be externalized.

Configuration SHALL NOT be hard-coded when it is environment-specific.

Configuration categories MAY include:

Database configuration.
API endpoints.
Queue configuration.
AI provider configuration.
Feature flags.
Rate limits.
Timeout values.

Secrets SHALL NOT be committed to source control.

42. Secret Management

Sensitive credentials SHALL be managed using approved secret-management mechanisms.

Examples include:

Database passwords.
API keys.
OAuth secrets.
Signing keys.
Encryption keys.
Service credentials.

Secrets SHALL NOT appear in:

Source code.
Git history.
Logs.
Error messages.
Client responses.
43. Service Versioning

Service contracts SHALL be versioned when breaking changes are introduced.

API versions SHOULD follow a predictable convention:

/api/v1/...
/api/v2/...

Non-breaking changes SHOULD remain backward compatible whenever possible.

44. Backward Compatibility

Service consumers SHALL NOT be broken unnecessarily.

When a contract change is required, the implementation SHOULD follow:

Old Contract
     |
     v
Compatibility Period
     |
     v
Migration of Consumers
     |
     v
New Contract
     |
     v
Removal of Old Contract
45. Idempotency

Operations that may be retried SHALL support idempotency where appropriate.

Examples include:

Payment-like operations.
File processing.
Event handling.
Notification delivery.
Background jobs.
External API synchronization.

Duplicate requests SHALL NOT create unintended duplicate business records.

46. Background Processing Model

Long-running operations SHALL use background processing where practical.

Example:

User Request
     |
     v
API Service
     |
     v
Create Job
     |
     v
Queue
     |
     v
Worker
     |
     v
Process Operation
     |
     v
Persist Result
     |
     v
Notify User

The API SHOULD return promptly instead of waiting for long-running processing.

47. Queue Processing

Queue consumers SHALL support:

Retry policies.
Visibility timeout where applicable.
Dead-letter handling.
Duplicate detection.
Idempotent processing.
Failure logging.
Processing metrics.

Poison messages SHALL not cause infinite retry loops.

48. Deployment Model

The initial CareerOS implementation MAY use a modular monolith.

The logical service structure SHOULD remain explicit even when deployed as a single backend application.

Recommended structure:

backend/
├── api/
├── auth/
├── users/
├── career/
├── resumes/
├── applications/
├── interviews/
├── ai/
├── memory/
├── recommendations/
├── notifications/
├── files/
├── jobs/
└── infrastructure/
49. Modular Monolith Requirements

If multiple logical services are deployed together:

Module boundaries SHALL remain explicit.
Modules SHALL have clear ownership.
Cross-module access SHALL use defined interfaces.
Direct database access across modules SHALL be controlled.
Circular dependencies SHALL be avoided.
Extraction into independent services SHALL remain possible.
50. Future Service Extraction

Services MAY be extracted into independently deployable services when justified by:

Scaling requirements.
Team ownership.
Reliability requirements.
Security isolation.
Deployment independence.
Performance requirements.
Domain maturity.

Service extraction SHALL require an Architecture Decision Record.

51. Technology Independence

Business services SHALL avoid unnecessary coupling to infrastructure implementations.

Domain logic SHOULD remain independent from:

Specific databases.
Specific cloud providers.
Specific queue providers.
Specific AI providers.
Specific storage vendors.

Infrastructure implementations SHALL be replaceable where practical.

52. Testing Strategy

Each service SHALL support appropriate testing.

Testing SHOULD include:

Unit tests.
Integration tests.
API contract tests.
End-to-end tests.
Failure-path tests.
Security tests.
Performance tests where required.

Service contracts SHALL be tested independently of internal implementation details.

53. Contract Testing

Services communicating through APIs or events SHOULD have contract tests.

Contract tests SHALL verify:

Request compatibility.
Response compatibility.
Required fields.
Data types.
Error behavior.
Version compatibility.
54. Service Ownership

Every production service SHALL have an identified owner.

Ownership SHALL include responsibility for:

Code.
Documentation.
Deployment.
Monitoring.
Incident response.
Security.
Dependency management.
Architecture compliance.
55. Operational Requirements

Each production service SHALL have:

Owner.
Deployment procedure.
Rollback procedure.
Health check.
Logging.
Monitoring.
Alerting.
Dependency documentation.
Failure handling documentation.
Configuration documentation.
56. Architecture Constraints

The following constraints apply:

Authentication SHALL remain centralized.
Domain ownership SHALL remain explicit.
Services SHALL not bypass authorization.
Sensitive data SHALL not be logged.
Service contracts SHALL be documented.
Database ownership SHALL not be violated.
AI providers SHALL be abstracted.
Long-running operations SHALL use asynchronous processing where appropriate.
Circular service dependencies SHALL be avoided.
Secrets SHALL never be committed to source control.
57. Architectural Risks
Risk	Mitigation
Excessive service coupling	Strict service contracts
Premature microservices	Start with modular architecture
Distributed transaction complexity	Event-driven workflows
AI provider lock-in	Provider abstraction
Database coupling	Domain ownership
Queue failures	Retry and dead-letter handling
Service failure	Timeouts and graceful degradation
Inconsistent contracts	Contract testing
Duplicate processing	Idempotency
Configuration drift	Centralized configuration management
Secret exposure	Dedicated secret management
Excessive synchronous dependencies	Asynchronous events and queues
58. Migration Strategy

If CareerOS begins as a modular monolith, migration toward independent services SHALL occur incrementally.

The recommended migration sequence is:

Modular Monolith
      |
      v
Stable Domain Boundaries
      |
      v
Clear Data Ownership
      |
      v
Stable Service Contracts
      |
      v
Identify Scaling Bottleneck
      |
      v
Extract Service
      |
      v
Independent Deployment
      |
      v
Independent Scaling

Service extraction SHALL be driven by measurable architectural requirements rather than by preference alone.

59. Service Extraction Criteria

A module SHOULD be considered for extraction when one or more conditions are present:

It requires independent scaling.
It requires independent deployment.
It has substantially different availability requirements.
It has different security requirements.
It has independent operational ownership.
It has significantly different workload characteristics.
It creates unacceptable resource contention with other modules.
60. External Integration Boundary

External integrations SHALL be isolated from core business logic.

External providers MAY include:

AI providers.
Email providers.
OAuth providers.
Job platforms.
Cloud storage.
Analytics services.

External integrations SHOULD be accessed through dedicated adapters or integration modules.

61. Integration Failure Handling

External integration failures SHALL be isolated.

The system SHALL support:

Timeouts.
Retry policies.
Provider error mapping.
Fallback behavior where available.
Failure logging.
Monitoring.
Circuit breaking where appropriate.

External provider errors SHALL NOT expose internal implementation details to users.

62. Service Security Logging

Security-relevant service events SHOULD be recorded.

Examples include:

Authentication failures.
Authorization failures.
Privilege changes.
Suspicious requests.
Token failures.
Account lockouts.
Administrative actions.

Logs SHALL avoid exposing passwords, tokens, secrets, or unnecessary personal data.

63. Performance Requirements

Service architecture SHALL support the performance objectives defined by the applicable SRS and API specifications.

Performance SHALL be monitored using:

Request latency.
Throughput.
Error rate.
Queue latency.
Worker processing time.
External dependency latency.

Performance bottlenecks SHALL be addressed based on measured system behavior.

64. Resource Management

Services SHALL avoid uncontrolled resource consumption.

Resource controls MAY include:

Connection pool limits.
Request limits.
Queue limits.
Worker concurrency limits.
File-size limits.
AI token limits.
Timeout limits.
65. Service Documentation

Each service SHALL maintain documentation describing:

Purpose.
Responsibilities.
Dependencies.
APIs.
Events.
Data ownership.
Configuration.
Security requirements.
Operational procedures.

Documentation SHALL remain synchronized with implementation.

66. Architecture Traceability

This document SHALL remain traceable to:

PRD requirements.
SRS requirements.
Security requirements.
API architecture.
Database architecture.
AI architecture.
Deployment architecture.
Observability architecture.

Relevant requirement identifiers SHOULD be referenced where available.

67. Related Architecture Documents

This document is related to:

ARCH-001 — System Architecture Overview.
ARCH-002 — Frontend Architecture.
ARCH-003 — Backend Architecture.
ARCH-005 — Database Architecture.
ARCH-006 — API Architecture.
ARCH-007 — Authentication & Authorization Architecture.
ARCH-008 — AI Architecture.
ARCH-009 — Career Memory Architecture.
ARCH-010 — Job Recommendation Architecture.
ARCH-011 — Event & Notification Architecture.
ARCH-012 — File & Document Storage Architecture.
ARCH-013 — Security Architecture.
ARCH-014 — Observability Architecture.
ARCH-016 — Background Jobs & Queue Architecture.
ARCH-017 — External Integration Architecture.
ARCH-018 — Deployment & Infrastructure Architecture.
ARCH-019 — Scalability & Performance Architecture.
ARCH-020 — Disaster Recovery & Resilience Architecture.
ARCH-021 — Architecture Decision Records.
ARCH-022 — Requirements → Architecture Traceability.
ARCH-023 — Final Architecture Specification.
68. Document Status

This document establishes the approved service architecture for CareerOS.

Implementation SHALL conform to this architecture after approval.

Any material architectural deviation SHALL be documented through an Architecture Decision Record.

69. Revision History
Version	Date	Description
1.0	2026-08-11	Initial Service Architecture
70. Approval

This document establishes the technical service architecture for CareerOS.

All implementation, API, database, security, testing, deployment, and operational artifacts related to service architecture SHALL remain consistent with this specification.

Material changes affecting service boundaries, communication patterns, data ownership, authentication, security, or major dependencies SHALL require review and approval by the Founder and Principal Software Architect.
