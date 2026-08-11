# ARCH-009 — Career Memory Architecture

---

# 1. Document Control

| Field | Value |
|---|---|
| Document ID | ARCH-009 |
| Document Name | Career Memory Architecture |
| System | CareerOS |
| Document Type | Architecture Specification |
| Version | 1.0 |
| Status | Draft |
| Date | 2026-08-11 |
| Owner | CareerOS Engineering |
| Related SRS | SRS-009 — Career Memory |
| Related Architecture | ARCH-001, ARCH-003, ARCH-004, ARCH-005, ARCH-006, ARCH-007, ARCH-008, ARCH-013, ARCH-014, ARCH-016, ARCH-020, ARCH-022 |

---

# 2. Purpose

This document defines the technical architecture for the Career Memory subsystem of CareerOS.

Career Memory provides persistent, user-scoped storage and retrieval of career-related information that can improve personalization across CareerOS features.

The architecture SHALL provide:

- persistent career context;
- structured career information;
- historical career events;
- user preferences;
- AI-relevant memories;
- controlled retrieval;
- secure user isolation;
- memory lifecycle management;
- memory correction and deletion;
- semantic retrieval where required;
- observability;
- privacy controls.

---

# 3. Scope

This architecture covers:

- career memory data model;
- memory categories;
- memory creation;
- memory updates;
- memory retrieval;
- memory ranking;
- semantic search;
- embeddings;
- memory lifecycle;
- memory ownership;
- memory authorization;
- memory versioning;
- memory confidence;
- memory expiration;
- memory deletion;
- AI integration;
- API integration;
- database integration;
- caching;
- observability;
- background processing.

This document does not replace:

- ARCH-005 for database architecture;
- ARCH-006 for API architecture;
- ARCH-007 for authentication and authorization;
- ARCH-008 for AI architecture;
- ARCH-013 for security architecture.

---

# 4. Career Memory Objectives

The subsystem SHALL:

1. Maintain persistent career context.
2. Keep memory isolated per user.
3. Support structured and unstructured career information.
4. Support AI personalization.
5. Support relevant memory retrieval.
6. Allow users to correct memory.
7. Allow users to delete memory.
8. Prevent unauthorized memory access.
9. Avoid unnecessary duplication.
10. Provide observable and auditable behavior.

---

# 5. Design Principles

## 5.1 User Ownership

Career memory SHALL belong to the user who created or authorized it.

---

## 5.2 User Control

Users SHOULD be able to:

- view memory;
- edit memory;
- delete memory;
- disable selected memory usage where supported.

---

## 5.3 Least Data

Only information useful for career personalization SHOULD be retained as memory.

---

## 5.4 Explicit Over Inferred

Explicit user-provided information SHOULD generally have higher authority than information inferred by AI.

---

## 5.5 Traceability

Memory SHOULD maintain information about its origin.

---

## 5.6 Authorization First

Memory retrieval SHALL verify user ownership and authorization before returning data.

---

## 5.7 AI Is Not the Source of Truth

AI-generated memory SHALL not automatically be treated as authoritative user facts.

---

# 6. High-Level Architecture

The logical architecture SHALL follow:

    Client
       |
       v
    API Layer
       |
       v
    Career Memory Service
       |
       +----------------------+
       |                      |
       v                      v
    Memory Repository      Retrieval Service
       |                      |
       v                      v
    Database             Vector / Search Store
       |                      |
       +----------+-----------+
                  |
                  v
             AI Services

---

# 7. Career Memory Components

The subsystem MAY contain:

- Memory API;
- Memory Service;
- Memory Repository;
- Memory Classifier;
- Memory Extractor;
- Retrieval Service;
- Ranking Service;
- Embedding Service;
- Memory Validator;
- Memory Lifecycle Manager;
- Memory Audit Service.

---

# 8. Memory Categories

Career memory MAY contain categories such as:

- career goals;
- target roles;
- preferred industries;
- technical skills;
- soft skills;
- work experience;
- education;
- certifications;
- projects;
- achievements;
- job preferences;
- location preferences;
- salary preferences;
- interview history;
- application history;
- career milestones;
- user preferences;
- coaching history;
- generated insights.

---

# 9. Memory Types

CareerOS SHOULD distinguish between memory types.

Examples:

    FACT
    PREFERENCE
    GOAL
    EXPERIENCE
    ACHIEVEMENT
    EVENT
    INSIGHT
    AI_DERIVED
    USER_NOTE

---

# 10. Memory Source

Every memory SHOULD identify its source.

Possible sources include:

    USER_INPUT
    USER_PROFILE
    RESUME
    JOB_APPLICATION
    INTERVIEW
    AI_INTERACTION
    CAREER_COACH
    SYSTEM_EVENT
    IMPORTED_DOCUMENT

---

# 11. Memory Authority

Memory MAY have authority levels.

Example:

    USER_CONFIRMED
    USER_PROVIDED
    SYSTEM_DERIVED
    AI_DERIVED

User-confirmed information SHALL generally take precedence over AI-derived information.

---

# 12. Memory Data Model

A conceptual memory record MAY contain:

    Memory
      |
      +-- id
      +-- userId
      +-- type
      +-- category
      +-- content
      +-- source
      +-- sourceId
      +-- confidence
      +-- importance
      +-- status
      +-- createdAt
      +-- updatedAt
      +-- expiresAt
      +-- version

---

# 13. Memory Identifier

Every memory SHALL have a unique identifier.

The identifier SHALL be generated by the backend.

Clients SHALL NOT be trusted to provide globally unique identifiers.

---

# 14. User Ownership

Every persistent memory SHALL be associated with a user identifier.

Example:

    userId -> memory records

Database queries SHALL include the appropriate user scope.

---

# 15. Memory Content

Memory content MAY be stored as:

- structured fields;
- text;
- JSON;
- normalized relational data;
- embedding references.

Structured data SHOULD be preferred when the information has a stable schema.

---

# 16. Structured Memory

Examples of structured memory:

    targetRole = "Backend Engineer"
    preferredLocation = "Gurgaon"
    skill = "Python"

Structured memory SHALL be stored in a way that supports deterministic querying.

---

# 17. Unstructured Memory

Unstructured memory MAY contain:

- career reflections;
- coaching notes;
- user statements;
- free-form goals;
- interview reflections.

Unstructured memory MAY be indexed for semantic retrieval.

---

# 18. Memory Confidence

AI-derived memories MAY have confidence scores.

Example:

    confidence = 0.82

Confidence SHALL NOT automatically mean truth.

---

# 19. Memory Importance

Memory MAY have an importance score.

Important memories SHOULD be prioritized during retrieval.

---

# 20. Memory Status

Memory records MAY use states such as:

    ACTIVE
    ARCHIVED
    DELETED
    EXPIRED
    PENDING_REVIEW

---

# 21. Memory Creation

Memory can be created through:

- explicit user input;
- profile updates;
- application events;
- document processing;
- AI-assisted extraction;
- career coaching;
- interview activity.

---

# 22. Explicit Memory Creation

When a user explicitly saves information as memory, the system SHOULD mark the source as user-provided.

Example:

    User:
    "I want to become a backend engineer."

The system MAY store:

    type: GOAL
    source: USER_INPUT
    authority: USER_PROVIDED

---

# 23. AI Memory Extraction

AI MAY identify potentially useful memories from conversations.

AI-derived memories SHOULD initially be treated as proposed or lower-authority information where appropriate.

---

# 24. Memory Confirmation

For important inferred information, CareerOS SHOULD allow user confirmation.

Flow:

    AI identifies memory
          |
          v
    Proposed Memory
          |
          v
    User Review
          |
       +--+--+
       |     |
      Yes    No
       |     |
       v     v
    Active  Discard

---

# 25. Memory Deduplication

The system SHOULD prevent duplicate memories.

Duplicates MAY be identified using:

- exact matching;
- normalized values;
- semantic similarity;
- source comparison.

---

# 26. Memory Conflict Resolution

Conflicting memories SHALL be handled explicitly.

Example:

    Old:
    Target Role = Frontend Engineer

    New:
    Target Role = Backend Engineer

The newer user-confirmed value SHOULD generally take precedence.

Historical information MAY remain available as an event or previous version.

---

# 27. Memory Versioning

Material memory changes SHOULD be versioned.

Version metadata MAY include:

    version
    changedAt
    changedBy
    previousValue

---

# 28. Memory History

Memory history MAY be retained for auditability and user-facing history where required.

History SHALL follow retention requirements.

---

# 29. Memory Retrieval

The Memory Service SHALL support retrieval of relevant memory.

Retrieval MAY use:

- direct lookup;
- category filtering;
- keyword search;
- semantic search;
- ranking.

---

# 30. Direct Retrieval

Direct retrieval SHOULD be used for structured facts.

Example:

    getTargetRole(userId)

This is preferred over semantic retrieval when the required value is deterministic.

---

# 31. Semantic Retrieval

Semantic retrieval MAY be used when the user request is contextual.

Example:

    "What type of work environment do I prefer?"

Relevant memories MAY be retrieved through semantic similarity.

---

# 32. Retrieval Flow

    AI Request
       |
       v
    Identify Context
       |
       v
    Build Retrieval Query
       |
       v
    Retrieve Candidate Memories
       |
       v
    Apply Authorization
       |
       v
    Rank Memories
       |
       v
    Apply Context Limit
       |
       v
    Return Relevant Memories

---

# 33. Retrieval Authorization

Authorization SHALL occur before memory is returned.

The retrieval system SHALL enforce:

    requestedUserId == authenticatedUserId

unless an explicitly authorized administrative or system workflow applies.

---

# 34. Retrieval Ranking

Relevant memories MAY be ranked using:

- semantic similarity;
- importance;
- confidence;
- recency;
- source authority;
- user confirmation;
- category relevance.

---

# 35. Ranking Priority

A conceptual ranking strategy MAY be:

    User Confirmed
        >
    User Provided
        >
    Recent Relevant
        >
    System Derived
        >
    AI Derived

The exact scoring model SHALL be defined during implementation.

---

# 36. Recency

Recent memories SHOULD generally receive higher retrieval priority when the information is time-sensitive.

Examples:

- current target role;
- current location;
- current job preference.

---

# 37. Historical Memory

Historical information MAY remain useful even when no longer current.

The system SHALL distinguish historical events from current preferences where appropriate.

---

# 38. Memory Expiration

Some memories MAY have expiration dates.

Examples:

- temporary job-search goals;
- short-term preferences;
- temporary interview plans.

Expired memories SHALL not normally be included in active context.

---

# 39. Memory Retention

Retention SHALL depend on:

- memory type;
- user settings;
- privacy requirements;
- product requirements;
- legal requirements.

---

# 40. Memory Deletion

Users SHALL be able to delete memory where supported.

Deletion SHALL remove or invalidate the memory from active retrieval.

---

# 41. Cascading Deletion

When a source record is deleted, dependent memory SHALL be reviewed.

Example:

    Resume Deleted
        |
        v
    Resume-Derived Memory
        |
        +--> Delete
        +--> Recalculate
        +--> Mark Invalid

The appropriate action SHALL depend on data ownership and retention requirements.

---

# 42. Memory Anonymization

Where deletion is not immediately possible because of legitimate retention requirements, data MAY be anonymized where appropriate.

---

# 43. Memory Privacy

Career memory MAY contain sensitive personal and professional information.

The subsystem SHALL therefore follow ARCH-013 security requirements.

---

# 44. Memory Encryption

Sensitive memory data SHOULD be encrypted:

- in transit;
- at rest where supported by infrastructure.

---

# 45. Memory Access Control

Memory access SHALL require:

- authentication;
- authorization;
- user ownership validation.

---

# 46. Administrative Access

Administrative personnel SHALL not receive unrestricted access to user memory by default.

Administrative access SHOULD be:

- role-restricted;
- auditable;
- purpose-limited.

---

# 47. Memory Audit

Material memory operations SHOULD be auditable.

Examples:

    MEMORY_CREATED
    MEMORY_UPDATED
    MEMORY_DELETED
    MEMORY_RETRIEVED
    MEMORY_CONFIRMED
    MEMORY_REJECTED

---

# 48. Audit Data

Audit records MAY include:

    userId
    memoryId
    action
    timestamp
    actor
    source

Sensitive memory content SHOULD not be copied into audit logs unnecessarily.

---

# 49. AI Integration

Career Memory SHALL integrate with ARCH-008.

AI services MAY request relevant memories when generating personalized output.

---

# 50. AI Context Construction

AI context MAY include:

    User Profile
    Career Goals
    Relevant Memories
    Job Context
    Resume Context
    Conversation Context

Only relevant authorized memory SHOULD be included.

---

# 51. Memory Context Limits

The system SHALL limit the amount of memory passed to AI models.

Limits SHOULD consider:

- token budget;
- relevance;
- model context size;
- privacy;
- cost.

---

# 52. Memory Summarization

Large collections of memories MAY be summarized.

Summaries SHALL not silently replace authoritative structured data.

---

# 53. Memory Summary Provenance

Generated summaries SHOULD retain provenance information where practical.

Example:

    summaryId
    sourceMemoryIds
    generatedAt
    model
    promptVersion

---

# 54. Embeddings

Career memory MAY be represented using embeddings for semantic retrieval.

Embeddings SHALL be associated with:

- memory ID;
- user ID;
- embedding model;
- embedding version.

---

# 55. Embedding Generation

Embedding generation MAY occur:

- synchronously for small operations;
- asynchronously for large operations;
- through background jobs.

---

# 56. Embedding Updates

When memory content changes, the associated embedding SHOULD be regenerated where required.

---

# 57. Embedding Deletion

When memory is deleted, its embedding SHALL no longer be available for active retrieval.

---

# 58. Vector Isolation

Vector queries SHALL enforce user isolation.

Conceptually:

    queryVector
        |
        v
    filter userId = authenticatedUserId
        |
        v
    candidate memories

---

# 59. Memory Search

Memory search MAY combine:

    Structured Filter
          +
    Keyword Search
          +
    Semantic Search
          +
    Ranking

This hybrid strategy MAY provide better retrieval quality than a single search technique.

---

# 60. Memory Service API

Logical API operations MAY include:

    POST   /api/v1/memory
    GET    /api/v1/memory
    GET    /api/v1/memory/{memoryId}
    PATCH  /api/v1/memory/{memoryId}
    DELETE /api/v1/memory/{memoryId}
    POST   /api/v1/memory/search
    POST   /api/v1/memory/{memoryId}/confirm

Exact API paths SHALL be finalized through ARCH-006.

---

# 61. Memory Request Validation

Memory APIs SHALL validate:

- memory type;
- category;
- content;
- ownership;
- length;
- source;
- metadata.

---

# 62. Memory Pagination

Memory listing APIs SHOULD support pagination.

The API SHALL avoid returning unbounded memory collections.

---

# 63. Memory Filtering

Memory retrieval SHOULD support filters such as:

- category;
- type;
- status;
- source;
- date range;
- importance.

---

# 64. Memory Sorting

Supported sorting MAY include:

- newest;
- oldest;
- importance;
- relevance;
- recently updated.

---

# 65. Memory Search Limits

Search requests SHALL enforce:

- maximum query size;
- maximum result count;
- timeout;
- rate limits.

---

# 66. Memory Caching

Frequently accessed structured memories MAY be cached.

Examples:

- target role;
- preferred location;
- core skills.

---

# 67. Personalized Cache Isolation

Memory caches SHALL include user scope.

A cached memory result SHALL never be returned to another user.

---

# 68. Cache Invalidation

Memory caches SHALL be invalidated when relevant memory changes.

Examples:

    Memory Updated
        |
        v
    Invalidate User Memory Cache

---

# 69. Background Processing

Background jobs MAY process:

- embedding generation;
- memory extraction;
- deduplication;
- summarization;
- memory cleanup;
- re-indexing.

These jobs SHALL integrate with ARCH-016.

---

# 70. Memory Job States

Background memory jobs MAY use:

    QUEUED
    PROCESSING
    COMPLETED
    FAILED
    CANCELLED

---

# 71. Memory Job Idempotency

Memory processing jobs SHOULD be idempotent.

Repeated execution SHALL not create uncontrolled duplicate memory or embeddings.

---

# 72. Memory Extraction Pipeline

A document or conversation MAY produce memory through:

    Source
      |
      v
    Extraction
      |
      v
    Candidate Memory
      |
      v
    Validation
      |
      v
    Deduplication
      |
      v
    User Confirmation if Required
      |
      v
    Persist
      |
      v
    Embed / Index

---

# 73. Memory Validation

Memory validation SHALL verify:

- required fields;
- source validity;
- user ownership;
- supported category;
- content limits;
- duplicate status.

---

# 74. AI-Derived Memory Validation

AI-derived memory SHALL be treated more cautiously than explicit user input.

High-impact inferred facts SHOULD require confirmation.

---

# 75. Memory Importance Calculation

Importance MAY be calculated from:

- explicit user marking;
- frequency of use;
- relevance;
- recency;
- career impact.

---

# 76. Memory Confidence Calculation

Confidence MAY be influenced by:

- source authority;
- user confirmation;
- extraction quality;
- consistency with existing data.

---

# 77. Memory Contradiction Detection

The system SHOULD detect contradictions.

Examples:

    Current Role Preference = Backend Engineer
    New AI Memory = Frontend Engineer

The system SHOULD flag or reconcile the conflict rather than silently storing contradictory active facts.

---

# 78. User Confirmation

The user SHOULD be able to confirm or reject proposed memory.

Confirmation SHOULD increase the authority of the memory.

---

# 79. Memory Correction

Users SHOULD be able to correct incorrect memory.

A correction MAY:

- update the current record;
- create a new version;
- invalidate the previous value.

---

# 80. Memory Import

Career memory MAY be initialized from existing CareerOS data.

Possible sources:

- profile;
- resume;
- applications;
- interviews;
- projects.

Imported memories SHALL preserve source information.

---

# 81. Memory Migration

When the memory schema changes:

- migrations SHALL be versioned;
- existing memories SHALL be preserved where possible;
- migration failures SHALL be recoverable.

---

# 82. Database Integration

The Career Memory Service SHALL use the persistence mechanisms defined in ARCH-005.

The service SHOULD interact through repositories or approved data-access layers.

---

# 83. Database Indexing

Indexes SHOULD exist for common access patterns such as:

    userId
    userId + category
    userId + type
    userId + status
    userId + updatedAt

---

# 84. Search Indexing

If a dedicated search index is introduced, it SHALL maintain synchronization with authoritative memory storage.

The primary database SHALL remain authoritative for persistent memory unless explicitly designed otherwise.

---

# 85. Search Consistency

Search indexes MAY be eventually consistent.

The architecture SHALL define acceptable consistency behavior for each use case.

---

# 86. Memory Transaction Boundaries

Operations that update authoritative memory state SHALL use appropriate transaction boundaries.

Example:

    Update Memory
        |
        +-- Persist Memory
        |
        +-- Update Version
        |
        +-- Emit Event

---

# 87. Memory Events

The subsystem MAY emit events such as:

    MemoryCreated
    MemoryUpdated
    MemoryDeleted
    MemoryConfirmed

Events MAY trigger:

- embedding updates;
- cache invalidation;
- audit records;
- notifications;
- analytics.

---

# 88. Event Reliability

Memory events SHOULD use reliable delivery mechanisms where required.

Background processing SHALL integrate with ARCH-016.

---

# 89. Event Ordering

Where memory changes are order-sensitive, event processing SHALL preserve or verify ordering.

---

# 90. Observability

Career Memory SHALL integrate with ARCH-014.

Observability SHOULD cover:

- memory creation;
- retrieval;
- update;
- deletion;
- search;
- embedding generation;
- retrieval latency;
- failures.

---

# 91. Memory Metrics

Recommended metrics include:

    memory_created_total
    memory_updated_total
    memory_deleted_total
    memory_retrieval_total
    memory_search_total
    memory_search_duration
    memory_embedding_total
    memory_embedding_failures_total

---

# 92. Retrieval Quality Metrics

The system SHOULD monitor:

- retrieval relevance;
- empty retrieval rate;
- duplicate retrieval rate;
- retrieval latency;
- user feedback.

---

# 93. Memory Error Handling

Memory errors SHALL be categorized.

Examples:

    ValidationError
    UnauthorizedError
    NotFoundError
    ConflictError
    SearchError
    EmbeddingError
    PersistenceError

---

# 94. Memory Availability

Failure of semantic retrieval SHALL NOT necessarily prevent access to structured memory.

The system SHOULD degrade gracefully.

Example:

    Semantic Search Unavailable
           |
           v
    Structured Retrieval
           |
           v
    Continue Request

---

# 95. Retrieval Fallback

A retrieval operation MAY fall back from:

    Semantic Search
          |
          v
    Keyword Search
          |
          v
    Structured Lookup

Fallback behavior SHALL be defined per use case.

---

# 96. Memory Security Testing

The subsystem SHALL be tested for:

- cross-user access;
- unauthorized retrieval;
- IDOR;
- malicious memory content;
- prompt injection;
- data leakage;
- deletion bypass;
- search isolation;
- embedding isolation.

---

# 97. Memory Privacy Testing

Testing SHALL verify that:

- deleted memory is not returned;
- deleted embeddings are not searchable;
- unauthorized users cannot retrieve memory;
- logs do not unnecessarily expose memory content.

---

# 98. Memory Performance

The subsystem SHOULD meet defined latency targets.

Performance SHALL consider:

- direct database retrieval;
- semantic retrieval;
- embedding generation;
- ranking;
- large memory collections.

---

# 99. Memory Scalability

Career Memory SHALL support increasing:

- users;
- memories per user;
- search volume;
- embedding count;
- AI retrieval requests.

Scaling MAY involve:

- database indexing;
- read replicas;
- vector indexing;
- caching;
- asynchronous processing.

---

# 100. Memory Consistency

Authoritative memory writes SHALL provide appropriate consistency.

Derived systems such as:

- embeddings;
- search indexes;
- caches;

MAY be eventually consistent.

---

# 101. Memory Disaster Recovery

Career memory SHALL be included in appropriate backup and recovery mechanisms defined by ARCH-020.

---

# 102. Backup

Authoritative memory storage SHALL be backed up according to system retention requirements.

---

# 103. Recovery

Recovery SHALL preserve:

- user ownership;
- memory identifiers;
- memory versions;
- relevant source relationships.

---

# 104. Disaster Scenarios

The architecture SHALL consider:

- database outage;
- vector store outage;
- search outage;
- worker outage;
- event delivery failure;
- cache failure;
- migration failure.

---

# 105. Cache Failure

If the cache is unavailable, the Memory Service SHOULD retrieve data from authoritative storage.

---

# 106. Vector Store Failure

If vector search is unavailable, the system SHOULD use deterministic retrieval where possible.

---

# 107. Background Worker Failure

Failed memory jobs SHALL be retryable where safe.

Poison jobs SHALL be isolated to prevent repeated failure loops.

---

# 108. Memory Retention Policy

Retention SHOULD be defined by memory category.

Example:

| Memory Type | Suggested Handling |
|---|---|
| Career Goal | Long-lived |
| Skill | Long-lived but updateable |
| Job Preference | Updateable |
| Interview Event | Historical |
| AI Insight | Reviewable |
| Temporary Goal | Expirable |
| User Note | User-controlled |

Final retention periods SHALL be defined by product and compliance requirements.

---

# 109. Memory Export

Users MAY be allowed to export their career memory.

Exports SHALL contain only the requesting user's authorized data.

---

# 110. Memory Import Validation

Imported memory SHALL be validated before becoming authoritative.

---

# 111. Memory Portability

The data model SHOULD avoid unnecessary provider-specific representations.

---

# 112. AI Personalization

Career Memory SHALL improve personalization for:

- resume generation;
- cover letters;
- career coaching;
- interview preparation;
- job recommendations.

---

# 113. Personalization Context

AI requests SHOULD retrieve only memories relevant to the requested task.

Example:

    Resume Generation
        |
        +-- Skills
        +-- Experience
        +-- Achievements
        +-- Target Role

Unrelated memories SHOULD be excluded.

---

# 114. Memory and Job Recommendations

Job recommendation services MAY use:

- target roles;
- preferred locations;
- skills;
- career goals;
- experience;
- historical application behavior.

The recommendation engine SHALL respect current user preferences.

---

# 115. Memory and Career Coaching

Career coaching MAY use:

- long-term goals;
- previous advice;
- user reflections;
- career milestones;
- current challenges.

---

# 116. Memory and Interview Preparation

Interview preparation MAY use:

- target role;
- previous interview performance;
- known strengths;
- known weaknesses;
- experience.

---

# 117. Memory and Resume Builder

Resume generation MAY use:

- skills;
- experience;
- projects;
- achievements;
- target roles;
- education.

---

# 118. Memory and Cover Letters

Cover letters MAY use:

- target role;
- user experience;
- achievements;
- skills;
- company-specific context.

---

# 119. Memory Access Boundaries

The following boundaries SHALL apply:

    Frontend
       |
       v
    API
       |
       v
    Memory Service
       |
       v
    Repository / Retrieval
       |
       v
    Storage

AI services SHALL request memory through approved service boundaries.

---

# 120. Direct Database Access

Frontend applications SHALL never directly access career memory storage.

---

# 121. Cross-Service Access

Other services SHALL access memory through approved interfaces.

Direct database coupling SHOULD be avoided.

---

# 122. Service Ownership

The Career Memory Service SHALL own:

- memory lifecycle;
- memory validation;
- memory retrieval;
- memory authorization;
- memory persistence;
- memory indexing coordination.

---

# 123. Source Ownership

Source systems SHALL remain authoritative for their original data.

Example:

    Profile Service
        |
        +-- owns profile data

    Career Memory
        |
        +-- owns memory representation

Career Memory SHALL not silently become the authoritative source for unrelated domain entities.

---

# 124. Memory Synchronization

When source data changes, dependent memory MAY be updated through domain events or controlled synchronization.

---

# 125. Synchronization Failure

Synchronization failures SHALL be observable and retryable where safe.

---

# 126. Memory Lifecycle

The complete lifecycle is:

    Created
       |
       v
    Validated
       |
       v
    Active
       |
       +----> Updated
       |
       +----> Confirmed
       |
       +----> Archived
       |
       +----> Expired
       |
       v
    Deleted

---

# 127. Memory Lifecycle Rules

Lifecycle transitions SHALL be controlled by the Memory Service.

Clients SHALL not directly modify internal lifecycle state without validation.

---

# 128. Architecture Constraints

The following SHALL apply:

1. Every memory SHALL be user-scoped.
2. Memory retrieval SHALL enforce authorization.
3. AI-derived memory SHALL not automatically become authoritative.
4. Sensitive memory SHALL be protected.
5. Deleted memory SHALL not remain actively searchable.
6. Embeddings SHALL respect user isolation.
7. Memory changes SHALL be observable.
8. Source ownership SHALL be preserved.
9. AI context SHALL be minimized.
10. Background processing SHALL be controlled and idempotent.

---

# 129. Quality Attributes

| Attribute | Requirement |
|---|---|
| Security | Strong user isolation |
| Privacy | User-controlled and minimized memory |
| Reliability | Recoverable persistence |
| Scalability | Support large memory collections |
| Performance | Efficient direct and semantic retrieval |
| Maintainability | Clear service boundaries |
| Observability | Memory lifecycle visibility |
| Consistency | Authoritative writes remain reliable |
| AI Integration | Relevant context only |
| Portability | Avoid unnecessary vendor lock-in |

---

# 130. Implementation Checklist

Before production approval:

- [ ] Memory data model defined.
- [ ] User ownership enforced.
- [ ] Authorization implemented.
- [ ] CRUD APIs implemented.
- [ ] Validation implemented.
- [ ] Deduplication strategy defined.
- [ ] Conflict resolution defined.
- [ ] Memory versioning defined.
- [ ] Retrieval strategy implemented.
- [ ] Semantic retrieval secured.
- [ ] Embedding lifecycle defined.
- [ ] Cache isolation implemented.
- [ ] Deletion behavior verified.
- [ ] Audit logging implemented.
- [ ] AI integration tested.
- [ ] Cross-user isolation tested.
- [ ] Backup and recovery tested.
- [ ] Observability implemented.
- [ ] Performance tested.
- [ ] Security testing completed.

---

# 131. Requirements Traceability

This architecture SHALL remain traceable to:

- SRS-009 — Career Memory;
- SRS-004 — AI Resume Builder;
- SRS-007 — AI Cover Letter Generator;
- SRS-008 — AI Career Coach;
- SRS-006 — Interview Preparation;
- SRS-010 — Job Recommendation Engine;
- SRS-012 — Security.

Exact requirement identifiers SHALL be maintained through ARCH-022.

---

# 132. Related Architecture Documents

This document is related to:

- ARCH-001 — System Architecture Overview.
- ARCH-003 — Backend Architecture.
- ARCH-004 — Service Architecture.
- ARCH-005 — Database Architecture.
- ARCH-006 — API Architecture.
- ARCH-007 — Authentication & Authorization Architecture.
- ARCH-008 — AI Architecture.
- ARCH-010 — Job Recommendation Architecture.
- ARCH-011 — Event & Notification Architecture.
- ARCH-012 — File & Document Storage Architecture.
- ARCH-013 — Security Architecture.
- ARCH-014 — Observability Architecture.
- ARCH-016 — Background Jobs & Queue Architecture.
- ARCH-018 — Deployment & Infrastructure Architecture.
- ARCH-019 — Scalability & Performance Architecture.
- ARCH-020 — Disaster Recovery & Resilience Architecture.
- ARCH-021 — Architecture Decision Records.
- ARCH-022 — Requirements Architecture Traceability.
- ARCH-023 — Final Architecture Specification.

---

# 133. Architecture Decision Records

Material Career Memory decisions SHALL be documented through ARCH-021.

Examples include:

- selecting a vector database;
- selecting an embedding provider;
- changing memory retrieval strategy;
- introducing semantic search;
- changing memory retention;
- changing memory authority rules;
- introducing a new memory category.

---

# 134. Deviation Management

Any material deviation from this architecture SHALL require architecture review.

Security-sensitive deviations SHALL receive security review.

---

# 135. Document Status

This document establishes the technical Career Memory architecture for CareerOS.

All Career Memory implementations SHALL conform to this architecture after approval.

Material deviations SHALL be documented through an Architecture Decision Record.

---

# 136. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-11 | Initial Career Memory Architecture |

---

# 137. Approval

This document establishes the approved architectural direction for the CareerOS Career Memory subsystem.

Implementation SHALL follow this architecture unless an approved Architecture Decision Record authorizes a deviation.

---

**End of ARCH-009 — Career Memory Architecture**