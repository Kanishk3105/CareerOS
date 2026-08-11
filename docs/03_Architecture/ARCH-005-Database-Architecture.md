# ARCH-005 — Database Architecture

| Field | Value |
|---|---|
| **Document ID** | ARCH-005 |
| **Title** | Database Architecture |
| **Status** | Draft |
| **Version** | 1.0 |
| **Owner** | Principal Software Architect |
| **Reviewers** | Founder, Backend Lead, Security Lead |
| **Last Updated** | 2026-08-10 |

---

# 1. Purpose

This document defines the technical database architecture for CareerOS.

The database architecture establishes the data persistence model, database responsibilities, ownership boundaries, consistency requirements, indexing strategy, transaction model, security controls, backup strategy, scalability approach, and operational standards required by the CareerOS platform.

The architecture SHALL provide reliable, secure, scalable, and maintainable persistence for CareerOS users, career data, applications, AI-generated data, career memory, authentication data, documents, notifications, and supporting platform entities.

---

# 2. Database Architecture Goals

The database architecture SHALL:

- provide durable persistence for CareerOS business data;
- maintain clear ownership of stored data;
- enforce data integrity;
- support transactional operations;
- support horizontal application scaling;
- provide efficient query performance;
- protect sensitive user information;
- support auditability;
- support backup and recovery;
- minimize unnecessary data duplication;
- support future platform growth;
- maintain compatibility with the approved system architecture.

---

# 3. Architectural Principles

The database architecture SHALL follow these principles:

1. **Data Ownership**
   Each major domain SHALL have a clearly defined data owner.

2. **Least Privilege**
   Services SHALL receive only the database permissions required for their responsibilities.

3. **Transactional Integrity**
   Operations that require atomicity SHALL execute within appropriate database transactions.

4. **Security by Default**
   Sensitive information SHALL be protected through encryption, access controls, and secure credential management.

5. **Schema Discipline**
   Database schema changes SHALL be version controlled and migration based.

6. **Traceability**
   Important data changes SHALL be traceable where required by business or security requirements.

7. **Performance Awareness**
   Queries, indexes, joins, and data access patterns SHALL be designed according to expected workloads.

8. **Recoverability**
   Database data SHALL be backed up and recoverable according to defined recovery objectives.

9. **Separation of Concerns**
   Operational transactional data SHALL remain separate from AI processing, analytics, caching, and file-storage concerns where appropriate.

10. **Future Scalability**
    The architecture SHALL allow database capacity and supporting infrastructure to scale as CareerOS grows.

---

# 4. Database Technology Strategy

CareerOS SHALL use a relational database as the primary system of record for transactional platform data.

The primary relational database SHALL provide:

- ACID transactions;
- relational integrity;
- foreign keys;
- indexing;
- constraints;
- transaction isolation;
- reliable persistence;
- backup and restore capabilities;
- connection pooling;
- migration support.

PostgreSQL is the preferred relational database technology unless an approved Architecture Decision Record establishes an alternative.

---

# 5. Database Responsibilities

The primary database SHALL be responsible for persisting:

- user accounts;
- authentication metadata;
- user profiles;
- career information;
- education information;
- skills;
- work experience;
- resumes;
- job applications;
- job records;
- interview preparation data;
- AI-generated artifacts;
- career memory metadata;
- recommendation metadata;
- notification records;
- system configuration where appropriate;
- audit records;
- references to uploaded documents.

The database SHALL NOT be used as the primary storage mechanism for large binary files.

Binary documents SHALL be stored using the approved file/document storage architecture.

---

# 6. Logical Database Domains

The database SHALL be logically organized around major CareerOS domains.

Expected domains include:

- Identity
- User Profile
- Career
- Resume
- Job
- Job Application
- Interview
- AI
- Career Memory
- Recommendation
- Notification
- Document
- Audit
- System

Each domain SHALL have clearly defined entities and relationships.

---

# 7. Identity Data

Identity data SHALL contain information required to identify and authenticate users.

Expected entities include:

- User
- Credential
- Email Verification
- Password Reset
- Session
- Trusted Device
- Authentication Event

Sensitive authentication credentials SHALL never be stored in plaintext.

Password data SHALL be stored only as secure password hashes using an approved password hashing algorithm.

---

# 8. User Profile Data

The user profile domain SHALL contain user-specific career and personal profile information.

Expected entities include:

- User Profile
- Personal Information
- Contact Information
- Education
- Experience
- Skill
- Certification
- Achievement
- Preference

Profile data SHALL be associated with the authenticated user identity.

---

# 9. Career Data

Career data SHALL support the user's professional history and career development.

Expected entities include:

- Career Goal
- Career Interest
- Skill
- Experience
- Education
- Certification
- Project
- Achievement
- Career Milestone

Career data SHALL remain owned by the corresponding user.

---

# 10. Resume Data

The resume domain SHALL support resume creation, storage metadata, versioning, and generated resume artifacts.

Expected entities include:

- Resume
- Resume Version
- Resume Section
- Resume Template
- Resume Generation
- Resume Export

Resume content SHALL remain associated with the owning user.

Generated files SHALL be stored through the file/document storage architecture.

---

# 11. Job Data

The job domain SHALL represent jobs and job-related information.

Expected entities include:

- Job
- Job Source
- Job Organization
- Job Location
- Job Skill
- Job Requirement
- Job Metadata

Job records MAY originate from external integrations.

External-source identifiers SHOULD be retained when required for synchronization and deduplication.

---

# 12. Job Application Data

The job application domain SHALL track applications submitted or managed by users.

Expected entities include:

- Job Application
- Application Status
- Application Event
- Application Note
- Application Document
- Application Timeline

Each application SHALL be associated with a user and, where applicable, a job.

Application state transitions SHOULD be recorded where auditability is required.

---

# 13. Interview Data

The interview domain SHALL support interview preparation and tracking.

Expected entities include:

- Interview
- Interview Stage
- Interview Question
- Interview Answer
- Interview Feedback
- Interview Session
- Interview Preparation Artifact

Interview data SHALL remain associated with the owning user.

---

# 14. AI Data

The AI domain SHALL store metadata and persistent artifacts produced by CareerOS AI capabilities.

Expected entities MAY include:

- AI Request
- AI Response Metadata
- AI Generation
- AI Artifact
- AI Evaluation
- AI Usage Record
- AI Prompt Metadata

Raw model interactions SHALL not be stored indefinitely unless required by an approved product or compliance requirement.

Sensitive user information SHALL not be unnecessarily duplicated into AI-specific tables.

---

# 15. Career Memory Data

The career memory domain SHALL support persistent user career context.

Expected entities include:

- Memory
- Memory Category
- Memory Source
- Memory Version
- Memory Metadata
- Memory Consent State

Career memory SHALL have explicit ownership boundaries.

Memory records SHALL be associated with the relevant user.

Memory retention and deletion SHALL follow applicable privacy requirements.

---

# 16. Recommendation Data

The recommendation domain SHALL store recommendation-related metadata.

Expected entities include:

- Recommendation
- Recommendation Score
- Recommendation Reason
- Recommendation Source
- Recommendation Feedback
- Recommendation Snapshot

Recommendation results MAY be regenerated and therefore SHALL be treated differently from authoritative user-owned data.

The database SHALL store only the information necessary to support recommendation history, personalization, analytics, and user experience.

---

# 17. Notification Data

The notification domain SHALL store notification state and delivery metadata.

Expected entities include:

- Notification
- Notification Preference
- Notification Delivery
- Notification Event
- Notification Template

Notification delivery state SHALL support statuses such as:

- Pending
- Processing
- Delivered
- Failed
- Cancelled

Notification payloads SHALL avoid unnecessary sensitive information.

---

# 18. Document Metadata

The database SHALL store metadata for uploaded and generated documents.

Expected fields MAY include:

- Document ID
- User ID
- Document Type
- File Name
- Storage Provider
- Storage Key
- MIME Type
- File Size
- Checksum
- Version
- Created At
- Updated At
- Deleted At

The database SHALL NOT be responsible for storing large binary document contents unless explicitly approved.

---

# 19. Audit Data

Audit records SHALL provide traceability for security-sensitive and materially important operations.

Expected audit events include:

- authentication events;
- password changes;
- account changes;
- session events;
- security events;
- important data modifications;
- administrative operations;
- permission changes;
- document operations.

Audit records SHALL be append-oriented where practical.

Audit records SHALL avoid storing plaintext secrets.

---

# 20. Entity Relationships

The logical relationship model SHALL follow user ownership.

A simplified relationship structure is:

```text
User
 |
 +-- Authentication
 |
 +-- Profile
 |    |
 |    +-- Education
 |    +-- Experience
 |    +-- Skills
 |    +-- Certifications
 |    +-- Projects
 |
 +-- Resumes
 |
 +-- Jobs
 |    |
 |    +-- Applications
 |
 +-- Interviews
 |
 +-- Career Memory
 |
 +-- AI Artifacts
 |
 +-- Recommendations
 |
 +-- Notifications
 |
 +-- Documents
 |
 +-- Audit Records

 # 21. Data Model Boundaries

The database SHALL maintain clear ownership boundaries between CareerOS domains.

Each domain SHALL define:

- entities;
- relationships;
- ownership;
- lifecycle;
- retention;
- access requirements;
- consistency requirements.

Cross-domain references SHOULD use stable identifiers rather than duplicating complete records.

---

# 22. User Ownership

All user-owned database records SHALL be associated with the appropriate user identifier.

User ownership SHALL be enforced through:

- application authorization;
- service-layer authorization;
- database constraints where appropriate;
- repository-level filtering;
- audit controls.

A user SHALL NOT be able to access another user's private records through normal application operations.

---

# 23. Tenant and Isolation Model

CareerOS SHALL use logical user-level data isolation.

The primary isolation boundary SHALL be the authenticated user.

Every user-owned query SHALL include the appropriate ownership context.

Administrative or system-level operations SHALL use explicitly elevated authorization.

---

# 24. Repository Access Pattern

Application services SHOULD access the database through repository or data-access abstractions.

Repositories SHALL encapsulate:

- query construction;
- persistence operations;
- transaction participation;
- entity mapping;
- pagination;
- filtering.

Business logic SHOULD remain outside the persistence layer.

---

# 25. Service-to-Database Access

Services SHALL access only the database data required by their responsibilities.

Service access SHOULD follow:

```text
Client
   |
   v
API Layer
   |
   v
Application Service
   |
   v
Repository / Data Access Layer
   |
   v
Database

# 26. Cross-Service Data Access

Cross-service database access SHOULD be avoided where independent service boundaries are established.

A service SHOULD obtain another domain's information through an approved service or API boundary.

Direct cross-domain database access MAY be permitted when explicitly approved by the architecture.

---

# 27. Referential Integrity Across Domains

Relationships crossing domain boundaries SHALL be carefully defined.

Where a foreign key is appropriate, it MAY be enforced at the database level.

Where independent service ownership prevents database-level constraints, referential integrity SHALL be maintained through application-level mechanisms.

---

# 28. Data Lifecycle

Each persistent entity SHALL have a defined lifecycle.

A typical lifecycle is:

```text
Created
   |
   v
Active
   |
   +------> Updated
   |
   +------> Archived
   |
   +------> Soft Deleted
   |
   v
Permanently Deleted

# 26. Cross-Service Data Access

Cross-service database access SHOULD be avoided where independent service boundaries are established.

A service SHOULD obtain another domain's information through an approved service or API boundary.

Direct cross-domain database access MAY be permitted when explicitly approved by the architecture.

---

# 27. Referential Integrity Across Domains

Relationships crossing domain boundaries SHALL be carefully defined.

Where a foreign key is appropriate, it MAY be enforced at the database level.

Where independent service ownership prevents database-level constraints, referential integrity SHALL be maintained through application-level mechanisms.

---

# 28. Data Lifecycle

Each persistent entity SHALL have a defined lifecycle.

A typical lifecycle is:

Created
   |
   v
Active
   |
   +------> Updated
   |
   +------> Archived
   |
   +------> Soft Deleted
   |
   v
Permanently Deleted

Not every entity SHALL require every lifecycle state.

Lifecycle behavior SHALL be defined by the owning domain.

---

# 29. Entity State Management

Entities with explicit lifecycle states SHALL use controlled state transitions.

Invalid state transitions SHALL be rejected.

Example:

Pending
   |
   v
Processing
   |
   +------> Failed
   |
   v
Completed

State transitions SHOULD be auditable where business significance requires it.

---

# 30. Database Transactions and Domain Operations

A domain operation involving multiple dependent changes SHALL use an appropriate transaction.

Example:

Create Job Application
        |
        +-- Create Application
        |
        +-- Create Initial Status
        |
        +-- Create Timeline Event
        |
        +-- Create Audit Event
        |
        v
     COMMIT

If a transaction fails, the operation SHALL preserve database consistency.

---

# 31. Atomicity Requirements

The following operations SHOULD be atomic where applicable:

- account creation;
- authentication state changes;
- profile updates;
- application status transitions;
- document metadata creation;
- notification state transitions;
- important audit events;
- user deletion workflows.

Operations that do not require atomic execution MAY use asynchronous processing.

---

# 32. Eventual Consistency

Derived data MAY use eventual consistency.

Examples include:

- recommendation scores;
- AI-generated summaries;
- search indexes;
- analytics;
- notification delivery;
- cached representations.

The source of truth SHALL remain clearly defined.

---

# 33. Database Events

Database-level triggers SHOULD be minimized.

Application-level events are preferred for business workflows.

Database triggers MAY be used for:

- mandatory audit metadata;
- simple integrity enforcement;
- database-level invariants.

Complex business logic SHALL NOT be hidden inside database triggers.

---

# 34. Audit Event Strategy

Important operations SHOULD generate application-level audit events.

Audit events MAY contain:

- event ID;
- user ID;
- actor ID;
- action;
- entity type;
- entity ID;
- timestamp;
- request ID;
- metadata.

Sensitive values SHALL NOT be unnecessarily included.

---

# 35. Request Correlation

Database operations associated with API requests SHOULD be traceable using a request or correlation identifier.

The correlation identifier MAY connect:

API Request
    |
    +-- Application Service
    |
    +-- Database Query
    |
    +-- Background Job
    |
    +-- External Integration

This SHALL support debugging and observability.

---

# 36. Database Error Classification

Database errors SHALL be classified into appropriate categories.

Examples include:

- connection failure;
- timeout;
- constraint violation;
- deadlock;
- serialization failure;
- authentication failure;
- unavailable database;
- invalid query;
- migration failure.

Application services SHALL convert internal database errors into appropriate service-level errors.

---

# 37. Constraint Error Handling

Constraint violations SHALL be handled explicitly.

Examples include:

- duplicate email;
- duplicate external identifier;
- invalid foreign key;
- invalid state;
- uniqueness conflict.

The application SHALL return appropriate user-safe errors.

Internal database details SHALL not be exposed unnecessarily.

---

# 38. Timeout Management

Database operations SHALL use bounded timeouts.

Timeouts SHALL prevent requests from waiting indefinitely.

Timeout configuration SHALL consider:

- normal query duration;
- transaction duration;
- workload;
- infrastructure capacity.

Long-running operations SHOULD be moved to asynchronous processing.

---

# 39. Connection Failure Recovery

When the database becomes temporarily unavailable:

1. The service SHALL detect the failure.
2. Safe transient operations MAY be retried.
3. Retries SHALL use bounded backoff.
4. Requests SHALL eventually fail gracefully.
5. The failure SHALL be observable.
6. Recovery SHALL occur automatically when connectivity returns.

---

# 40. Database Health Checks

The application SHALL expose database health information through appropriate health-check mechanisms.

Health checks SHOULD verify:

- database connectivity;
- connection availability;
- basic query execution;
- migration compatibility where appropriate.

Health checks SHALL avoid expensive queries.

---

# 41. Database Capacity Monitoring

Database capacity SHALL be monitored.

Metrics SHOULD include:

- storage utilization;
- connection utilization;
- CPU utilization;
- memory utilization;
- I/O utilization;
- query latency;
- transaction rate;
- lock activity.

Capacity thresholds SHALL trigger operational alerts.

---

# 42. Storage Growth

Database storage growth SHALL be monitored over time.

Growth analysis SHOULD identify:

- rapidly growing tables;
- large indexes;
- audit data growth;
- event data growth;
- obsolete records;
- archival candidates.

---

# 43. Large Table Management

Large tables SHALL be reviewed for:

- indexing;
- partitioning;
- archival;
- retention;
- query performance;
- vacuum or maintenance requirements.

Large operational tables SHALL not be allowed to grow without monitoring.

---

# 44. Database Maintenance

Database maintenance SHALL be performed according to the selected database technology.

Maintenance MAY include:

- vacuuming;
- analyzing statistics;
- index maintenance;
- storage optimization;
- partition maintenance;
- archival.

Managed database services MAY automate portions of this work.

---

# 45. Statistics and Query Planning

Database statistics SHALL remain sufficiently current for reliable query planning.

Statistics SHOULD be monitored for high-volume tables.

Performance regressions caused by stale statistics SHALL be investigated.

---

# 46. Index Lifecycle

Indexes SHALL be reviewed throughout the database lifecycle.

A new index SHALL be justified by:

- query requirements;
- performance measurements;
- uniqueness requirements;
- relationship access.

Unused or redundant indexes SHOULD be removed after validation.

---

# 47. Unique Business Identifiers

Entities requiring business-level uniqueness SHALL define explicit unique constraints.

Examples include:

- user email;
- external job identifier;
- provider identifier;
- idempotency key;
- document storage key where appropriate.

Application checks alone SHALL not replace critical uniqueness constraints.

---

# 48. Sensitive Data Classification

Database fields SHALL be classified according to sensitivity.

Potential classifications include:

- Public;
- Internal;
- Private;
- Sensitive;
- Highly Sensitive.

Access, logging, retention, and encryption requirements SHALL follow the classification.

---

# 49. Personally Identifiable Information

Personally identifiable information SHALL be minimized.

Potential PII includes:

- name;
- email;
- phone number;
- address;
- education information;
- employment information;
- resume information;
- career history.

PII SHALL be accessed only when required for the operation being performed.

---

# 50. Secrets and Credentials

The database SHALL never intentionally store:

- plaintext passwords;
- API keys;
- access tokens;
- private cryptographic keys;
- infrastructure credentials.

If credential metadata must be persisted, only the minimum required representation SHALL be stored.

---

# 51. Password Storage

Passwords SHALL be stored only as secure password hashes.

The database SHALL NOT store reversible password encryption.

Password hashing SHALL use a modern approved password hashing mechanism with appropriate work factors.

---

# 52. Session Data

Session persistence MAY be stored in the database when required.

Session records SHOULD contain:

- session identifier;
- user identifier;
- creation time;
- expiration time;
- revocation state;
- device metadata where required.

Session secrets SHALL be protected.

---

# 53. Authentication Event Storage

Authentication events MAY be persisted for security monitoring.

Events MAY include:

- login;
- logout;
- failed login;
- password reset;
- account verification;
- session revocation;
- suspicious authentication activity.

---

# 54. Authorization Data

Authorization-related data MAY include:

- roles;
- permissions;
- user-role relationships;
- service permissions;
- administrative privileges.

Authorization data SHALL be protected against unauthorized modification.

---

# 55. Administrative Access

Administrative database access SHALL be restricted.

Administrative operations SHALL:

- require appropriate authorization;
- use dedicated credentials;
- be logged;
- be auditable;
- avoid direct modification of application data unless necessary.

---

# 56. Production Data Access

Production database access SHALL be limited to authorized personnel and services.

Developers SHOULD use non-production environments for routine development and debugging.

Production access SHALL follow established operational procedures.

---

# 57. Backup Encryption

Database backups SHALL be encrypted.

Backup encryption keys SHALL be managed separately from application source code.

Backup access SHALL be restricted.

---

# 58. Backup Verification

Backup jobs SHALL report:

- success;
- failure;
- duration;
- backup size;
- retention status.

Failures SHALL generate operational alerts.

---

# 59. Point-in-Time Recovery

Where supported and justified, production databases SHOULD provide point-in-time recovery.

Point-in-time recovery SHALL allow restoration to an appropriate timestamp within the configured recovery window.

---

# 60. Recovery Validation

After database recovery, the platform SHALL validate:

- schema version;
- database connectivity;
- required tables;
- constraints;
- application compatibility;
- critical data availability.

Recovery SHALL not be considered complete until application functionality is validated.

---

# 61. Disaster Recovery Procedure

A database disaster recovery procedure SHALL define:

1. Detection.
2. Incident declaration.
3. Database assessment.
4. Recovery target selection.
5. Backup selection.
6. Restoration.
7. Schema validation.
8. Application validation.
9. Traffic restoration.
10. Post-recovery review.

---

# 62. Recovery Objectives

The final production deployment SHALL define explicit:

**RPO**

Maximum acceptable data loss measured in time.

**RTO**

Maximum acceptable recovery duration.

Database backup and replication strategies SHALL support the approved objectives.

---

# 63. Disaster Recovery Testing

Disaster recovery procedures SHALL be tested periodically.

Testing SHOULD validate:

- backup restoration;
- failover;
- application reconnection;
- data integrity;
- operational procedures;
- recovery timing.

---

# 64. Database Security Review

Material database architecture changes SHALL undergo security review.

Security review SHOULD consider:

- data exposure;
- permissions;
- encryption;
- credentials;
- auditability;
- injection risks;
- backup protection;
- retention;
- deletion.

---

# 65. Database Architecture Traceability

The database architecture SHALL remain aligned with the wider CareerOS architecture.

The database SHALL support the requirements established by:

- Product Requirements;
- SRS;
- System Architecture;
- Frontend Architecture;
- Backend Architecture;
- Service Architecture;
- API Architecture;
- Authentication Architecture;
- AI Architecture;
- Security Architecture.

---

# 66. Architecture Traceability

This document SHALL remain traceable to:

Requirements
     |
     v
SRS
     |
     v
System Architecture
     |
     +--> Backend Architecture
     |
     +--> Service Architecture
     |
     +--> Database Architecture
     |
     +--> API Architecture
     |
     +--> Security Architecture
     |
     +--> AI Architecture
     |
     v
Implementation

Relevant requirement identifiers SHOULD be referenced when available.

---

# 67. Related Architecture Documents

This document is related to:

- ARCH-001 — System Architecture Overview.
- ARCH-002 — Frontend Architecture.
- ARCH-003 — Backend Architecture.
- ARCH-004 — Service Architecture.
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
- ARCH-017 — External Integration Architecture.
- ARCH-018 — Deployment & Infrastructure Architecture.
- ARCH-019 — Scalability & Performance Architecture.
- ARCH-020 — Disaster Recovery & Resilience Architecture.
- ARCH-021 — Architecture Decision Records.
- ARCH-022 — Requirements → Architecture Traceability.
- ARCH-023 — Final Architecture Specification.

---

# 68. Implementation Rules

Database implementation SHALL conform to this architecture after approval.

Implementation teams SHALL:

- follow approved schema conventions;
- use migrations;
- protect sensitive data;
- follow ownership boundaries;
- maintain appropriate indexes;
- use transactions where required;
- maintain backup and recovery procedures;
- monitor production database health.

---

# 69. Architecture Deviations

Any material deviation from this architecture SHALL be documented.

A deviation SHALL include:

- reason;
- affected components;
- technical impact;
- security impact;
- performance impact;
- operational impact;
- migration considerations;
- approval.

Architecture Decision Records SHALL be used where appropriate.

---

# 70. Document Status

This document defines the technical database architecture for CareerOS.

The architecture SHALL be treated as the authoritative database design after approval.

Implementation SHALL remain consistent with the approved architecture.

---

# 71. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-10 | Initial Database Architecture |

---

# 72. Approval

This document establishes the database architecture for CareerOS.

All database schemas, migrations, repositories, persistence logic, backup procedures,
recovery mechanisms, and database infrastructure SHALL conform to this architecture
after approval.

Material changes SHALL require architecture review.

---

**End of ARCH-005 — Database Architecture**