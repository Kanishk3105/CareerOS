# ARCH-006 — API Architecture

---

# 1. Document Control

| Field | Value |
|---|---|
| Document ID | ARCH-006 |
| Document Name | API Architecture |
| System | CareerOS |
| Document Type | Architecture Specification |
| Version | 1.0 |
| Status | Draft |
| Date | 2026-08-11 |
| Owner | CareerOS Engineering |
| Related SRS | SRS-001 through SRS-012 |
| Related Architecture | ARCH-001 through ARCH-005 and ARCH-007 through ARCH-023 |

---

# 2. Purpose

This document defines the API architecture for CareerOS.

The API layer provides the controlled interface between clients, frontend applications, backend services, AI capabilities, persistence systems, external integrations, file storage, background processing, and notification systems.

The API architecture SHALL provide:

- consistent API contracts;
- authenticated access;
- authorization enforcement;
- input validation;
- predictable response structures;
- controlled error handling;
- API versioning;
- observability;
- rate limiting;
- secure communication;
- compatibility between frontend and backend;
- traceability to approved requirements and architecture documents.

The API layer SHALL NOT contain uncontrolled business logic that belongs to dedicated backend services.

---

# 3. Scope

This architecture covers:

- external client APIs;
- frontend-to-backend APIs;
- service-to-service APIs;
- authentication APIs;
- authorization enforcement;
- user profile APIs;
- career dashboard APIs;
- resume APIs;
- job application APIs;
- interview preparation APIs;
- cover letter APIs;
- career coach APIs;
- career memory APIs;
- recommendation APIs;
- notification APIs;
- file and document APIs;
- AI APIs;
- administrative APIs;
- health and operational APIs;
- request validation;
- response formatting;
- error handling;
- API security;
- API observability;
- API versioning;
- API lifecycle management.

This document does not define detailed database schemas. Database concerns SHALL remain governed by ARCH-005.

This document does not define detailed authentication architecture. Authentication and authorization SHALL remain governed by ARCH-007.

This document does not define detailed AI model architecture. AI concerns SHALL remain governed by ARCH-008.

---

# 4. Architectural Objectives

The API architecture SHALL satisfy the following objectives:

1. Provide a stable contract between clients and backend systems.
2. Protect authenticated user resources.
3. Prevent unauthorized access to another user's resources.
4. Validate all externally supplied input.
5. Return predictable response structures.
6. Provide machine-readable errors.
7. Support API versioning.
8. Support future frontend clients.
9. Support controlled service-to-service communication.
10. Provide request correlation and tracing.
11. Support rate limiting.
12. Support pagination for collection resources.
13. Support filtering and sorting where appropriate.
14. Support idempotency for operations where duplicate execution is unsafe.
15. Avoid exposing internal implementation details.
16. Support secure file operations.
17. Support asynchronous AI and background operations.
18. Maintain traceability to requirements and architecture decisions.

---

# 5. API Architectural Principles

## 5.1 Contract First

API contracts SHALL be defined before implementation.

The contract SHALL define:

- endpoint;
- HTTP method;
- authentication requirement;
- authorization requirement;
- request parameters;
- request body;
- response body;
- status codes;
- validation rules;
- error conditions.

---

## 5.2 Resource Oriented Design

Where practical, APIs SHALL represent domain resources.

Examples:

- users;
- profiles;
- resumes;
- jobs;
- applications;
- interviews;
- cover letters;
- career memories;
- recommendations;
- notifications;
- documents.

---

## 5.3 Stateless Requests

External API requests SHALL be stateless.

Authentication state SHALL be represented through approved credentials or tokens rather than server-side assumptions about a previous request.

---

## 5.4 Explicit Contracts

Clients SHALL NOT depend on undocumented backend behavior.

Any behavior required by a client SHALL be represented by an approved API contract.

---

## 5.5 Secure by Default

APIs SHALL deny access unless authentication and authorization requirements are satisfied.

Sensitive endpoints SHALL NOT be publicly accessible unless explicitly approved.

---

## 5.6 Consistent Responses

Equivalent API operations SHALL use consistent response structures.

---

## 5.7 Predictable Errors

API failures SHALL return machine-readable errors that allow clients to determine the reason for failure without exposing sensitive implementation information.

---

## 5.8 Separation of Responsibilities

The API layer SHALL primarily handle:

- transport;
- authentication context;
- authorization enforcement;
- validation;
- request normalization;
- service invocation;
- response transformation;
- error mapping;
- observability.

Business rules SHALL remain within the appropriate backend service.

---

# 6. API Boundary

The API boundary SHALL exist between external clients and CareerOS backend capabilities.

Logical flow:

    Client
       |
       v
    API Entry Point
       |
       +----> Authentication
       |
       +----> Authorization
       |
       +----> Validation
       |
       +----> Rate Limiting
       |
       v
    API Routing
       |
       +----> User/Profile Services
       |
       +----> Career Services
       |
       +----> Job/Application Services
       |
       +----> Interview Services
       |
       +----> AI Services
       |
       +----> Career Memory
       |
       +----> Recommendation Services
       |
       +----> Notification Services
       |
       +----> File Storage
       |
       +----> Background Jobs
       |
       +----> External Integrations
       |
       v
    Response Transformation
       |
       v
    Client

The API boundary SHALL prevent clients from directly accessing internal databases, queues, internal service credentials, or infrastructure components.

---

# 7. API Consumers

The API architecture SHALL support the following consumers.

## 7.1 Web Client

The primary web frontend SHALL communicate with the backend through HTTPS APIs.

---

## 7.2 Future Mobile Client

The API contract SHOULD support future mobile applications without requiring major changes to backend domain logic.

---

## 7.3 Internal Services

Backend services MAY communicate through internal APIs where required.

Internal APIs SHALL use appropriate authentication and authorization controls.

---

## 7.4 Administrative Interfaces

Administrative interfaces SHALL use protected administrative APIs.

Administrative permissions SHALL NOT be inferred from normal user authentication.

---

## 7.5 External Integrations

Approved third-party integrations MAY communicate with CareerOS through controlled integration boundaries.

External integrations SHALL NOT receive unrestricted access to internal APIs.

---

# 8. API Protocol

The primary external API protocol SHALL be HTTPS.

The API SHALL use:

- HTTP;
- HTTPS;
- JSON for structured request and response payloads;
- multipart/form-data for supported file uploads;
- standard HTTP status codes.

HTTPS SHALL be mandatory for production traffic.

---

# 9. API Style

CareerOS SHALL primarily use REST-style APIs.

REST resources SHALL use predictable nouns.

Preferred examples:

    /api/v1/users
    /api/v1/profile
    /api/v1/resumes
    /api/v1/jobs
    /api/v1/applications
    /api/v1/interviews
    /api/v1/cover-letters
    /api/v1/career-memory
    /api/v1/recommendations
    /api/v1/notifications
    /api/v1/documents

Actions that cannot be naturally represented as resources MAY use explicit action endpoints.

Example:

    POST /api/v1/resumes/{resumeId}/generate

---

# 10. API Versioning

CareerOS SHALL use URL-based major API versioning.

The initial version SHALL be:

    /api/v1/

Example:

    GET /api/v1/profile

Future incompatible versions MAY use:

    /api/v2/profile

Breaking API changes SHALL NOT silently modify an existing major version contract.

---

# 11. Versioning Rules

Backward-compatible changes MAY be introduced within an existing API version.

Examples:

- adding optional response fields;
- adding optional request fields;
- adding new endpoints;
- adding new resources.

The following SHALL be treated as potentially breaking:

- removing fields;
- renaming fields;
- changing field types;
- changing authentication requirements;
- changing resource semantics;
- changing required request parameters;
- changing status code semantics.

---

# 12. Base URL Structure

Production API URLs SHALL follow the logical pattern:

    https://<api-domain>/api/v1/<resource>

Development and staging environments MAY use different domains.

The environment SHALL NOT change the logical API contract.

---

# 13. Resource Naming

Resource names SHALL:

- use nouns;
- use lowercase;
- use plural names for collections where appropriate;
- use hyphens where multi-word resources require them.

Examples:

    /users
    /resumes
    /job-applications
    /cover-letters
    /career-memory
    /notifications

Resource naming SHALL remain consistent across the API.

---

# 14. HTTP Methods

The API SHALL use HTTP methods according to their semantic purpose.

| Method | Purpose |
|---|---|
| GET | Retrieve resource |
| POST | Create resource or initiate operation |
| PUT | Replace resource |
| PATCH | Partially update resource |
| DELETE | Delete resource |

The API SHALL NOT use GET requests for state-changing operations.

---

# 15. GET Operations

GET operations SHALL be safe and non-mutating.

Examples:

    GET /api/v1/profile
    GET /api/v1/resumes
    GET /api/v1/jobs
    GET /api/v1/applications
    GET /api/v1/notifications

GET requests SHALL NOT create records or trigger irreversible operations.

---

# 16. POST Operations

POST SHALL be used for:

- resource creation;
- actions;
- operations that are not naturally represented by PUT or PATCH;
- asynchronous job initiation.

Examples:

    POST /api/v1/resumes
    POST /api/v1/applications
    POST /api/v1/interviews
    POST /api/v1/resumes/{resumeId}/generate

---

# 17. PUT Operations

PUT SHALL represent complete replacement of a resource where replacement semantics are appropriate.

Example:

    PUT /api/v1/profile

Clients using PUT SHALL provide the complete representation required by the contract.

---

# 18. PATCH Operations

PATCH SHALL be used for partial updates.

Example:

    PATCH /api/v1/profile

PATCH operations SHALL validate all modified fields.

---

# 19. DELETE Operations

DELETE SHALL be used when a resource can be safely removed.

Example:

    DELETE /api/v1/resumes/{resumeId}

Deletion behavior SHALL follow the data retention and security requirements defined elsewhere.

---

# 20. Authentication Boundary

Authentication SHALL be evaluated before protected business operations are executed.

Logical flow:

    Request
       |
       v
    HTTPS
       |
       v
    Authentication
       |
       +---- invalid ----> 401
       |
       v
    Authorization
       |
       +---- denied ----> 403
       |
       v
    Validation
       |
       v
    Business Service

Detailed authentication and authorization architecture SHALL be defined in ARCH-007.

---

# 21. Authorization

Every protected endpoint SHALL determine whether the authenticated principal is permitted to access the requested resource.

Authorization SHALL be evaluated using:

- authenticated identity;
- ownership;
- role;
- permissions;
- resource-level access rules.

The API SHALL NOT rely solely on the existence of a valid authentication token.

---

# 22. Resource Ownership

User-owned resources SHALL be scoped to the authenticated user.

Example:

    GET /api/v1/resumes/{resumeId}

The backend SHALL verify that the requested resume belongs to the authenticated user or that the user has an explicitly approved permission.

Clients SHALL NOT be trusted to enforce ownership.

---

# 23. Request Validation

All externally supplied input SHALL be validated.

Validation SHALL include, where applicable:

- required fields;
- field types;
- field lengths;
- allowed values;
- formats;
- ranges;
- identifiers;
- pagination parameters;
- file metadata;
- content type;
- authorization context.

Invalid input SHALL result in a suitable client error response.

---

# 24. Input Normalization

The API MAY normalize input before passing it to backend services.

Examples:

- trimming whitespace;
- normalizing supported date formats;
- normalizing case where explicitly defined;
- canonicalizing identifiers.

Normalization SHALL NOT silently alter semantic user data.

---

# 25. Request Size Limits

API endpoints SHALL enforce reasonable request size limits.

Different limits MAY apply to:

- JSON requests;
- file uploads;
- AI prompts;
- batch operations.

Oversized requests SHALL be rejected before unnecessary backend processing.

---

# 26. Content Types

JSON SHALL be the default content type for structured API requests.

Example:

    Content-Type: application/json

File upload endpoints MAY use:

    Content-Type: multipart/form-data

The API SHALL validate declared content types.

---

# 27. Response Structure

Successful responses SHALL use a consistent structure.

A logical response MAY follow:

    {
      "data": {},
      "meta": {}
    }

For collection responses:

    {
      "data": [],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 100
      }
    }

The exact response structure SHALL be documented in the API contract.

---

# 28. Single Resource Response

Single-resource responses SHOULD use:

    {
      "data": {
        "id": "...",
        "..."
      }
    }

The API SHALL avoid unnecessary duplication of resource data.

---

# 29. Collection Response

Collection endpoints SHOULD return:

    {
      "data": [],
      "meta": {
        "page": 1,
        "pageSize": 20,
        "total": 100
      }
    }

Pagination metadata SHALL be returned when pagination is supported.

---

# 30. Error Response

API errors SHALL use a consistent machine-readable format.

Recommended structure:

    {
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "The request contains invalid fields.",
        "details": [],
        "requestId": "..."
      }
    }

The API SHALL NOT expose stack traces, database errors, secrets, or internal implementation details to clients.

---

# 31. HTTP Status Codes

The API SHALL use standard HTTP status codes.

| Status | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 202 | Request accepted for asynchronous processing |
| 204 | Successful request with no response body |
| 400 | Invalid request |
| 401 | Authentication required or invalid |
| 403 | Authenticated but unauthorized |
| 404 | Resource not found |
| 409 | Resource conflict |
| 413 | Request too large |
| 415 | Unsupported media type |
| 422 | Validation or semantic failure |
| 429 | Rate limit exceeded |
| 500 | Internal server error |
| 502 | Upstream service failure |
| 503 | Service unavailable |
| 504 | Upstream timeout |

---

# 32. Error Codes

Application-level error codes SHALL be stable and machine-readable.

Examples:

    AUTHENTICATION_REQUIRED
    AUTHORIZATION_DENIED
    VALIDATION_ERROR
    RESOURCE_NOT_FOUND
    RESOURCE_CONFLICT
    RATE_LIMIT_EXCEEDED
    FILE_TYPE_NOT_SUPPORTED
    FILE_TOO_LARGE
    AI_SERVICE_UNAVAILABLE
    EXTERNAL_SERVICE_UNAVAILABLE
    INTERNAL_ERROR

Error codes SHALL NOT expose sensitive implementation information.

---

# 33. Request Correlation

Each API request SHOULD have a unique request identifier.

Example header:

    X-Request-ID: <request-id>

If the client provides a valid request identifier, the API MAY propagate it according to the approved observability design.

If no identifier is provided, the API SHALL generate one.

The request identifier SHALL be included in relevant logs.

---

# 34. Distributed Tracing

API requests SHOULD support distributed tracing across:

- API layer;
- backend services;
- database operations;
- AI services;
- background jobs;
- external integrations.

Tracing SHALL NOT expose sensitive user data.

---

# 35. Pagination

Collection endpoints SHALL support pagination when result sets may become large.

Example:

    GET /api/v1/jobs?page=1&pageSize=20

The API SHALL define:

- maximum page size;
- default page size;
- invalid page behavior;
- pagination metadata.

Clients SHALL NOT be allowed to request unlimited result sets.

---

# 36. Filtering

Where required, collection APIs MAY support filtering.

Example:

    GET /api/v1/applications?status=applied

Filters SHALL be explicitly defined by the API contract.

Unknown filters SHOULD result in validation errors rather than being silently ignored.

---

# 37. Sorting

Where required, collection APIs MAY support sorting.

Example:

    GET /api/v1/jobs?sort=createdAt&order=desc

Only approved sortable fields SHALL be exposed.

Clients SHALL NOT be allowed to provide arbitrary database expressions.

---

# 38. Searching

Search endpoints MAY support controlled search parameters.

Example:

    GET /api/v1/jobs?search=software+engineer

Search behavior SHALL be implemented by the appropriate backend service.

The API layer SHALL validate search parameters but SHALL NOT contain the search engine implementation.

---

# 39. Idempotency

Operations that may be retried and could otherwise produce duplicate side effects SHOULD support idempotency.

Example:

    Idempotency-Key: <unique-key>

Potential candidates include:

- application creation;
- payment-related operations if introduced;
- external integration actions;
- background job submission;
- document generation.

Idempotency behavior SHALL be documented per endpoint.

---

# 40. Rate Limiting

The API SHALL implement rate limiting appropriate to endpoint sensitivity and cost.

Higher-risk or expensive operations SHOULD have stricter limits.

Examples:

- authentication attempts;
- AI generation;
- resume generation;
- document processing;
- recommendation generation;
- file uploads.

Rate-limited requests SHALL return:

    429 Too Many Requests

---

# 41. AI API Protection

AI endpoints SHALL be protected against:

- excessive request volume;
- excessively large prompts;
- abusive input;
- unauthorized model access;
- uncontrolled generation costs;
- sensitive data leakage.

AI operations SHOULD support asynchronous processing where generation may take significant time.

---

# 42. Asynchronous API Operations

Long-running operations SHALL NOT require clients to keep an HTTP connection open indefinitely.

The API SHOULD use asynchronous processing.

Logical flow:

    Client
       |
       | POST
       v
    API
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
    Result Storage
       |
       v
    Client polls result

Example:

    POST /api/v1/resumes/{resumeId}/generate

Response:

    202 Accepted

The response SHOULD provide an operation identifier.

---

# 43. Operation Status

Asynchronous operations SHOULD expose a status endpoint.

Example:

    GET /api/v1/operations/{operationId}

Possible states:

    queued
    processing
    completed
    failed
    cancelled

The status contract SHALL remain stable.

---

# 44. Authentication API

Authentication-related endpoints SHALL be exposed through a controlled authentication boundary.

Examples MAY include:

    POST /api/v1/auth/register
    POST /api/v1/auth/login
    POST /api/v1/auth/logout
    POST /api/v1/auth/refresh
    POST /api/v1/auth/password-reset

Exact authentication behavior SHALL be governed by ARCH-007.

---

# 45. User API

User APIs SHALL provide controlled access to user identity and account resources.

Examples:

    GET /api/v1/users/me
    PATCH /api/v1/users/me

The API SHALL never allow a normal user to arbitrarily modify another user's identity data.

---

# 46. Profile API

Profile APIs SHALL manage career profile information.

Examples:

    GET /api/v1/profile
    PUT /api/v1/profile
    PATCH /api/v1/profile

Profile data SHALL be validated before persistence.

---

# 47. Resume API

Resume APIs SHALL support approved resume operations.

Examples:

    GET /api/v1/resumes
    POST /api/v1/resumes
    GET /api/v1/resumes/{resumeId}
    PATCH /api/v1/resumes/{resumeId}
    DELETE /api/v1/resumes/{resumeId}

AI-assisted resume operations SHALL invoke the approved AI service rather than embedding model logic in the API layer.

---

# 48. Job API

Job APIs SHALL provide access to job-related resources.

Examples:

    GET /api/v1/jobs
    GET /api/v1/jobs/{jobId}

Job search, ingestion, ranking, and recommendation logic SHALL remain within appropriate services.

---

# 49. Job Application API

Application APIs SHALL support the job application lifecycle.

Examples:

    GET /api/v1/applications
    POST /api/v1/applications
    GET /api/v1/applications/{applicationId}
    PATCH /api/v1/applications/{applicationId}
    DELETE /api/v1/applications/{applicationId}

Application ownership SHALL be enforced.

---

# 50. Interview API

Interview APIs SHALL support interview preparation and tracking.

Examples:

    GET /api/v1/interviews
    POST /api/v1/interviews
    GET /api/v1/interviews/{interviewId}
    PATCH /api/v1/interviews/{interviewId}

AI interview preparation SHALL be routed through the approved AI architecture.

---

# 51. Cover Letter API

Cover letter APIs SHALL support creation and AI-assisted generation.

Examples:

    GET /api/v1/cover-letters
    POST /api/v1/cover-letters
    GET /api/v1/cover-letters/{coverLetterId}
    PATCH /api/v1/cover-letters/{coverLetterId}

Generated content SHALL be associated with the authenticated user's appropriate resources.

---

# 52. Career Coach API

Career Coach APIs SHALL expose approved coaching capabilities.

Examples:

    POST /api/v1/career-coach/sessions
    GET /api/v1/career-coach/sessions/{sessionId}
    POST /api/v1/career-coach/sessions/{sessionId}/messages

The API SHALL not directly expose internal model credentials or provider-specific implementation details.

---

# 53. Career Memory API

Career Memory APIs SHALL support controlled retrieval and management of persistent career information.

Examples:

    GET /api/v1/career-memory
    POST /api/v1/career-memory
    PATCH /api/v1/career-memory/{memoryId}
    DELETE /api/v1/career-memory/{memoryId}

Access SHALL be restricted to the appropriate user or authorized system component.

Detailed architecture SHALL be governed by ARCH-009.

---

# 54. Recommendation API

Recommendation APIs SHALL expose job and career recommendations.

Examples:

    GET /api/v1/recommendations
    POST /api/v1/recommendations/generate

Recommendation generation MAY be asynchronous.

Recommendation APIs SHALL not expose internal scoring algorithms unless explicitly approved.

---

# 55. Notification API

Notification APIs SHALL support user notification access.

Examples:

    GET /api/v1/notifications
    PATCH /api/v1/notifications/{notificationId}
    POST /api/v1/notifications/{notificationId}/read

Notification delivery SHALL be controlled by the notification architecture.

---

# 56. File API

File APIs SHALL provide controlled upload and retrieval operations.

Examples:

    POST /api/v1/files
    GET /api/v1/files/{fileId}
    DELETE /api/v1/files/{fileId}

File APIs SHALL validate:

- authentication;
- authorization;
- file size;
- file type;
- content type;
- file ownership;
- malware/security requirements where applicable.

Detailed storage architecture SHALL be governed by ARCH-012.

---

# 57. Document API

Document APIs SHALL provide access to user-owned documents.

Examples:

    GET /api/v1/documents
    POST /api/v1/documents
    GET /api/v1/documents/{documentId}
    DELETE /api/v1/documents/{documentId}

Document metadata SHALL NOT expose internal storage paths.

---

# 58. Health API

Operational health endpoints MAY be exposed.

Examples:

    GET /health
    GET /ready
    GET /live

Health endpoints SHALL NOT expose sensitive configuration.

Detailed observability architecture SHALL be governed by ARCH-014.

---

# 59. Internal Health Checks

Internal service health checks MAY verify:

- database connectivity;
- required service dependencies;
- queue availability;
- external integration availability.

Health checks SHALL avoid performing expensive business operations.

---

# 60. API Gateway

Where an API gateway is used, it MAY provide:

- routing;
- TLS termination;
- rate limiting;
- request size limits;
- authentication integration;
- request correlation;
- access logging;
- service discovery;
- traffic management.

The gateway SHALL NOT become the primary location for business logic.

---

# 61. Service Routing

API routing SHALL map external resources to the appropriate backend service.

Logical structure:

    API Gateway
        |
        +-- User Service
        +-- Profile Service
        +-- Resume Service
        +-- Job Service
        +-- Application Service
        +-- Interview Service
        +-- AI Service
        +-- Career Memory Service
        +-- Recommendation Service
        +-- Notification Service
        +-- File Service
        +-- Integration Service

Routing rules SHALL remain explicit and maintainable.

---

# 62. Service-to-Service Communication

Internal services MAY communicate through:

- internal HTTP APIs;
- approved asynchronous queues;
- approved event mechanisms.

Internal communication SHALL use authenticated service identities where required.

Internal APIs SHALL NOT automatically become publicly accessible.

---

# 63. Database Isolation

The API layer SHALL NOT expose direct database access to clients.

Clients SHALL never receive:

- SQL queries;
- database credentials;
- internal database hostnames;
- raw database exceptions;
- unrestricted database identifiers.

The backend service SHALL control database interaction.

---

# 64. External Integration Boundary

External services SHALL be accessed through controlled integration services or adapters.

The API layer SHALL NOT expose third-party credentials.

External integration failures SHALL be mapped to safe API errors.

Examples include:

- job platforms;
- email providers;
- authentication providers;
- AI providers;
- storage providers.

Detailed integration architecture SHALL be governed by ARCH-017.

---

# 65. API Security Headers

Production APIs SHOULD use appropriate security headers.

Examples include:

- Content-Security-Policy where applicable;
- Strict-Transport-Security;
- X-Content-Type-Options;
- appropriate cache-control directives.

Security headers SHALL be configured according to the deployment environment.

---

# 66. CORS

Cross-Origin Resource Sharing SHALL be explicitly configured.

Production APIs SHALL NOT use unrestricted origins unless explicitly approved.

Allowed origins SHOULD be limited to approved CareerOS clients.

Credentials SHALL only be allowed where required by the selected authentication mechanism.

---

# 67. CSRF Protection

Where browser authentication mechanisms are vulnerable to cross-site request forgery, appropriate CSRF protection SHALL be implemented.

The exact mechanism SHALL be aligned with ARCH-007.

---

# 68. Sensitive Data Protection

The API SHALL protect sensitive data.

Sensitive data SHALL NOT be:

- logged unnecessarily;
- returned in unrelated responses;
- included in error messages;
- exposed through query parameters where avoidable;
- transmitted without encryption.

Sensitive fields SHALL be redacted from logs where required.

---

# 69. Secrets

API responses SHALL never contain:

- passwords;
- API keys;
- access tokens;
- refresh tokens unless explicitly part of the approved authentication contract;
- service credentials;
- database credentials;
- model provider credentials.

Secrets SHALL be managed by the approved security and deployment architecture.

---

# 70. File Upload Security

File upload APIs SHALL enforce:

- maximum file size;
- permitted file extensions;
- permitted MIME types;
- authentication;
- authorization;
- storage isolation;
- filename normalization;
- safe download behavior.

User-provided filenames SHALL NOT be trusted as filesystem paths.

---

# 71. Download Security

Downloads SHALL verify that the authenticated principal is authorized to access the requested file.

Direct storage URLs SHOULD NOT expose unrestricted private storage.

Temporary signed URLs MAY be used where appropriate.

---

# 72. API Logging

API logging SHALL capture enough information for operational troubleshooting without exposing sensitive information.

Recommended fields include:

- timestamp;
- request ID;
- route;
- HTTP method;
- status code;
- duration;
- service;
- environment;
- authenticated principal identifier where safe.

Sensitive request bodies SHOULD NOT be logged by default.

---

# 73. Audit Logging

Security-sensitive API operations SHOULD generate audit records.

Examples:

- authentication changes;
- authorization changes;
- account changes;
- document deletion;
- profile changes;
- administrative actions;
- security configuration changes.

Audit logging SHALL be governed by the security architecture.

---

# 74. Monitoring

API monitoring SHALL track:

- request rate;
- error rate;
- latency;
- status code distribution;
- authentication failures;
- authorization failures;
- rate-limit events;
- dependency failures;
- timeout rates.

Detailed monitoring SHALL be governed by ARCH-014.

---

# 75. API Performance

The API SHALL be designed to minimize unnecessary latency.

Performance practices SHOULD include:

- efficient database queries;
- pagination;
- caching where appropriate;
- asynchronous processing;
- connection pooling;
- avoiding unnecessary service calls;
- response size control.

API performance SHALL remain consistent with ARCH-019.

---

# 76. Caching

Responses MAY be cached where safe.

Caching SHALL NOT expose one user's private data to another user.

User-specific responses SHALL use appropriate cache controls.

Sensitive authenticated responses SHOULD generally avoid shared public caching.

Detailed caching architecture SHALL be governed by ARCH-015.

---

# 77. Timeout Policy

API requests SHALL have bounded timeouts.

Long-running operations SHALL use asynchronous processing instead of indefinite HTTP connections.

Dependency timeouts SHALL be handled gracefully.

---

# 78. Retry Policy

Retries SHALL be implemented carefully.

Retries MAY be appropriate for:

- transient network errors;
- temporary dependency failures;
- selected idempotent operations.

Retries SHALL NOT blindly repeat non-idempotent operations.

Exponential backoff SHOULD be used where appropriate.

---

# 79. Circuit Breaking

Service calls to unreliable external dependencies SHOULD support circuit-breaking behavior.

Circuit breakers SHALL prevent cascading failures.

The API SHALL return controlled errors when a dependency is unavailable.

---

# 80. API Availability

Critical APIs SHOULD remain available during partial dependency failures where possible.

For example:

- profile retrieval SHOULD remain available if recommendation generation is unavailable;
- existing resume retrieval SHOULD remain available if AI generation is unavailable;
- notification retrieval SHOULD remain available if an external notification provider is unavailable.

---

# 81. Graceful Degradation

The API SHALL support graceful degradation where practical.

Non-critical capabilities SHOULD fail independently rather than bringing down the entire API.

---

# 82. API Transaction Boundaries

The API layer SHALL avoid creating distributed transactions across unrelated services.

Business transactions SHALL be controlled by the appropriate service.

Cross-service consistency MAY use asynchronous events or compensating operations.

---

# 83. API Documentation

All public APIs SHALL be documented.

Documentation SHOULD include:

- endpoint;
- HTTP method;
- authentication;
- authorization;
- request schema;
- response schema;
- status codes;
- errors;
- examples;
- rate limits where applicable.

OpenAPI-compatible documentation SHOULD be used where practical.

---

# 84. OpenAPI Specification

The API SHALL maintain an OpenAPI specification or equivalent machine-readable contract.

The specification SHOULD be version controlled with the application source.

Changes to API contracts SHOULD be reviewed alongside implementation changes.

---

# 85. Contract Testing

API contracts SHOULD be tested automatically.

Tests SHOULD verify:

- request validation;
- response structure;
- status codes;
- authentication;
- authorization;
- error contracts;
- backward compatibility.

---

# 86. Integration Testing

Integration tests SHALL verify interactions between:

- API layer;
- backend services;
- database;
- queues;
- AI services;
- storage;
- external integrations where appropriate.

External dependencies SHOULD be mocked or sandboxed in automated tests when required.

---

# 87. Security Testing

API security testing SHALL cover:

- authentication bypass;
- authorization bypass;
- IDOR/resource ownership;
- injection;
- malformed input;
- excessive request sizes;
- rate limiting;
- file upload attacks;
- sensitive information disclosure;
- CORS configuration;
- CSRF where applicable.

---

# 88. API Lifecycle

Each API SHALL progress through controlled lifecycle stages.

Recommended lifecycle:

    Draft
      |
      v
    Review
      |
      v
    Approved
      |
      v
    Implemented
      |
      v
    Active
      |
      v
    Deprecated
      |
      v
    Retired

Deprecated APIs SHALL have a defined migration strategy.

---

# 89. Deprecation

An API SHALL NOT be removed without considering affected clients.

Deprecation SHOULD include:

- announcement;
- replacement endpoint;
- migration guidance;
- deprecation timeline;
- monitoring of remaining usage.

---

# 90. Backward Compatibility

Changes within an API version SHOULD preserve backward compatibility.

Backend implementation changes SHALL NOT unnecessarily break existing clients.

---

# 91. API Governance

API changes SHALL be reviewed when they affect:

- authentication;
- authorization;
- data ownership;
- response contracts;
- request contracts;
- public endpoints;
- service boundaries;
- security;
- external integrations.

Material architectural changes SHALL be documented through an Architecture Decision Record.

---

# 92. API Dependency Model

The API layer SHALL depend on approved backend services.

Logical dependency direction:

    Client
       |
       v
    API
       |
       v
    Domain Services
       |
       +----> Database
       +----> Cache
       +----> Queue
       +----> AI
       +----> Storage
       +----> External Integrations

The API SHALL NOT bypass service boundaries to access unrelated internal components.

---

# 93. API Request Lifecycle

A normal request SHALL follow this logical lifecycle:

    1. Client creates request
    2. HTTPS connection established
    3. API entry point receives request
    4. Request ID established
    5. Authentication evaluated
    6. Authorization evaluated
    7. Request validated
    8. Request normalized
    9. Rate limit evaluated
    10. Route selected
    11. Backend service invoked
    12. Service performs business operation
    13. Persistence or external dependency accessed
    14. Result returned to API
    15. Response transformed
    16. Observability metadata recorded
    17. Response returned to client

---

# 94. API Error Lifecycle

A failed request SHALL follow a controlled error path:

    Request
       |
       v
    Validation / Authentication / Authorization / Service
       |
       v
    Error detected
       |
       v
    Error classified
       |
       v
    Internal details removed
       |
       v
    Stable error code generated
       |
       v
    HTTP status selected
       |
       v
    Request ID attached
       |
       v
    Response returned

---

# 95. API and Background Jobs

The API SHALL integrate with background jobs for operations that are:

- long running;
- computationally expensive;
- AI intensive;
- externally dependent;
- unsuitable for synchronous requests.

Examples:

- resume generation;
- document processing;
- recommendation generation;
- large file processing;
- notification dispatch.

Detailed queue architecture SHALL be governed by ARCH-016.

---

# 96. API and AI Services

The API SHALL provide a controlled boundary to AI capabilities.

AI endpoints SHALL:

- authenticate users;
- authorize access;
- validate prompts;
- enforce input limits;
- enforce rate limits;
- invoke approved AI services;
- handle AI service failures;
- avoid exposing provider credentials.

Detailed AI architecture SHALL be governed by ARCH-008.

---

# 97. API and Career Memory

Career Memory APIs SHALL provide controlled access to persistent career context.

The API SHALL ensure that:

- users can access only authorized memory;
- memory mutations are validated;
- sensitive memory is protected;
- deletion follows retention rules;
- AI systems receive only approved context.

Detailed Career Memory architecture SHALL be governed by ARCH-009.

---

# 98. API and Recommendations

Recommendation APIs SHALL provide controlled access to recommendation results.

The API SHALL separate:

- request handling;
- recommendation generation;
- ranking logic;
- persistence;
- presentation.

Recommendation generation MAY execute asynchronously.

Detailed architecture SHALL be governed by ARCH-010.

---

# 99. API and Notifications

Notification APIs SHALL expose notification state without exposing internal delivery mechanisms.

The API SHALL allow approved operations such as:

- retrieving notifications;
- marking notifications as read;
- retrieving notification preferences.

Notification delivery SHALL remain controlled by the notification subsystem.

Detailed architecture SHALL be governed by ARCH-011.

---

# 100. API and File Storage

File APIs SHALL act as the controlled boundary between clients and private file storage.

Clients SHALL NOT receive direct storage credentials.

The API SHALL validate ownership before file retrieval or deletion.

Detailed storage architecture SHALL be governed by ARCH-012.

---

# 101. API and Security Architecture

The API SHALL comply with the security controls defined by ARCH-013.

Security controls SHALL include, where applicable:

- encryption;
- authentication;
- authorization;
- input validation;
- rate limiting;
- secure headers;
- audit logging;
- secret management;
- secure error handling.

---

# 102. API and Observability

The API SHALL provide observability signals required by ARCH-014.

At minimum, the API SHOULD expose:

- health state;
- request metrics;
- latency;
- error metrics;
- dependency failures;
- request correlation.

---

# 103. API and Caching

Caching SHALL be implemented only where it does not violate authorization or data privacy.

Cache keys SHALL account for relevant user or tenant scope where necessary.

Sensitive data SHALL NOT be placed into shared caches without appropriate isolation.

Detailed architecture SHALL be governed by ARCH-015.

---

# 104. API and Background Processing

API requests that create background work SHALL return a controlled operation state.

Example:

    POST /api/v1/recommendations/generate

Response:

    {
      "data": {
        "operationId": "...",
        "status": "queued"
      }
    }

The client MAY retrieve operation state through:

    GET /api/v1/operations/{operationId}

---

# 105. API and External Integrations

External integration APIs SHALL be isolated from direct client access where possible.

The integration layer SHALL handle:

- provider authentication;
- provider-specific formats;
- retries;
- provider errors;
- timeouts;
- provider rate limits;
- response normalization.

The public API SHALL expose CareerOS domain concepts rather than provider-specific implementation details.

---

# 106. API Security Threat Model

The API architecture SHALL consider at least:

- unauthorized access;
- broken object-level authorization;
- broken authentication;
- injection attacks;
- excessive data exposure;
- unrestricted resource consumption;
- malicious file uploads;
- replay attacks;
- credential theft;
- token leakage;
- denial of service;
- insecure third-party integrations.

Security controls SHALL be continuously reviewed.

---

# 107. Data Exposure Control

API responses SHALL follow the principle of minimum necessary data.

An endpoint SHALL return only the fields required by the client contract.

Internal fields SHALL remain internal.

Examples of fields that generally SHALL NOT be returned:

- password hashes;
- internal service metadata;
- private storage paths;
- provider credentials;
- internal database fields;
- security secrets.

---

# 108. API Consistency Rules

All API implementations SHALL follow common conventions for:

- naming;
- status codes;
- error format;
- authentication;
- pagination;
- request IDs;
- validation;
- logging;
- versioning.

Individual services SHALL NOT introduce incompatible conventions without architecture approval.

---

# 109. API Configuration

Environment-specific API configuration SHALL be externalized.

Configuration MAY include:

- allowed origins;
- rate limits;
- timeout values;
- service URLs;
- feature flags;
- API version settings.

Secrets SHALL NOT be committed to source control.

---

# 110. API Deployment

The API SHALL be deployable independently where service boundaries require independent deployment.

Deployment SHALL follow the infrastructure architecture defined by ARCH-018.

API deployment SHALL support:

- environment separation;
- configuration management;
- health checks;
- rollback;
- monitoring;
- secure secret injection.

---

# 111. API Scalability

The API layer SHOULD support horizontal scaling.

Stateless API instances SHALL allow multiple instances to process requests.

Shared mutable session state SHOULD NOT be stored exclusively in local API process memory.

Scalability SHALL remain aligned with ARCH-019.

---

# 112. API Resilience

The API SHALL be designed to tolerate partial failures.

Resilience mechanisms MAY include:

- timeouts;
- retries;
- circuit breakers;
- queues;
- graceful degradation;
- health checks;
- failover.

Detailed resilience architecture SHALL be governed by ARCH-020.

---

# 113. Disaster Recovery

API deployment SHALL support recovery from infrastructure failure.

Required mechanisms MAY include:

- redeployment from version-controlled artifacts;
- infrastructure automation;
- database recovery;
- configuration recovery;
- secret recovery;
- health validation.

Detailed disaster recovery SHALL be governed by ARCH-020.

---

# 114. Architecture Decision Records

Material API architecture decisions SHALL be documented through ARCH-021.

Examples include:

- changing API style;
- introducing a gateway;
- changing authentication mechanism;
- introducing a new API version;
- changing service boundaries;
- adopting a new API protocol;
- introducing a major integration pattern.

---

# 115. Requirements Traceability

The API architecture SHALL remain traceable to approved product and software requirements.

Relevant requirement areas include:

- user authentication;
- user profile;
- career dashboard;
- resume builder;
- job application management;
- interview preparation;
- cover letter generation;
- career coaching;
- career memory;
- job recommendation;
- notifications;
- security.

Requirement-to-architecture mapping SHALL be maintained in ARCH-022.

---

# 116. API Documentation Standards

Every API endpoint specification SHOULD define:

    Endpoint
    HTTP Method
    Authentication
    Authorization
    Request Parameters
    Request Body
    Validation
    Success Response
    Error Responses
    Rate Limit
    Idempotency
    Side Effects
    Related Services

---

# 117. Example Resource Contract

A logical resource contract MAY follow:

    GET /api/v1/applications/{applicationId}

Authentication:

    Required

Authorization:

    Authenticated user must own the application
    or have an approved permission.

Success:

    200 OK

Not Found:

    404 Not Found

Unauthorized:

    403 Forbidden

Example response:

    {
      "data": {
        "id": "application-id",
        "jobId": "job-id",
        "status": "applied",
        "createdAt": "2026-08-11T00:00:00Z",
        "updatedAt": "2026-08-11T00:00:00Z"
      }
    }

---

# 118. Example Validation Error

Example:

    {
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "One or more fields are invalid.",
        "details": [
          {
            "field": "email",
            "reason": "Invalid email format"
          }
        ],
        "requestId": "request-id"
      }
    }

---

# 119. Example Authentication Error

Example:

    {
      "error": {
        "code": "AUTHENTICATION_REQUIRED",
        "message": "Authentication is required.",
        "requestId": "request-id"
      }
    }

The response SHALL NOT reveal whether a particular account exists unless explicitly required by the approved authentication contract.

---

# 120. Example Authorization Error

Example:

    {
      "error": {
        "code": "AUTHORIZATION_DENIED",
        "message": "You are not authorized to access this resource.",
        "requestId": "request-id"
      }
    }

---

# 121. Example Rate Limit Error

Example:

    {
      "error": {
        "code": "RATE_LIMIT_EXCEEDED",
        "message": "Too many requests.",
        "requestId": "request-id"
      }
    }

The API MAY include retry timing information where appropriate.

---

# 122. Example Asynchronous Operation

Request:

    POST /api/v1/resumes/{resumeId}/generate

Response:

    202 Accepted

    {
      "data": {
        "operationId": "operation-id",
        "status": "queued"
      }
    }

Client:

    GET /api/v1/operations/{operationId}

Completed response:

    {
      "data": {
        "operationId": "operation-id",
        "status": "completed",
        "result": {
          "resumeId": "resume-id"
        }
      }
    }

---

# 123. API Contract Ownership

Each API domain SHALL have an identified technical owner.

Ownership SHALL include responsibility for:

- contract correctness;
- backward compatibility;
- security;
- documentation;
- tests;
- operational behavior;
- deprecation.

---

# 124. API Change Process

API changes SHALL follow:

    Requirement
       |
       v
    API Contract Change
       |
       v
    Architecture Review
       |
       v
    Implementation
       |
       v
    Automated Tests
       |
       v
    Security Review
       |
       v
    Deployment
       |
       v
    Monitoring

Material changes SHALL be recorded in appropriate architecture documentation.

---

# 125. API Review Checklist

Before approving an API change, reviewers SHOULD verify:

- [ ] Endpoint follows naming conventions.
- [ ] HTTP method is appropriate.
- [ ] Authentication requirement is defined.
- [ ] Authorization requirement is defined.
- [ ] Ownership rules are defined.
- [ ] Input validation is defined.
- [ ] Response structure is defined.
- [ ] Error responses are defined.
- [ ] Status codes are correct.
- [ ] Rate limiting is considered.
- [ ] Idempotency is considered.
- [ ] Sensitive data is protected.
- [ ] Logging is safe.
- [ ] Documentation is updated.
- [ ] Tests exist.
- [ ] Backward compatibility is considered.
- [ ] Related architecture documents are updated where required.

---

# 126. API Quality Attributes

The API architecture SHALL support:

| Attribute | Requirement |
|---|---|
| Security | Strong authentication, authorization and validation |
| Reliability | Controlled failures and bounded dependencies |
| Availability | Support resilient API operation |
| Performance | Predictable request latency |
| Scalability | Support horizontal scaling |
| Maintainability | Clear contracts and service boundaries |
| Observability | Request, error and latency visibility |
| Compatibility | Controlled versioning |
| Testability | Contract and integration testing |
| Extensibility | New resources without destabilizing existing APIs |

---

# 127. API Architecture Summary

CareerOS SHALL use a versioned, secure, resource-oriented API architecture.

The API SHALL provide a controlled boundary between clients and backend services.

The architecture SHALL enforce:

- authentication;
- authorization;
- validation;
- resource ownership;
- rate limiting;
- predictable responses;
- standardized errors;
- observability;
- secure file handling;
- asynchronous processing;
- controlled integrations;
- API versioning.

The API layer SHALL remain thin and SHALL delegate domain behavior to appropriate backend services.

---

# 128. Architectural Constraints

The following constraints SHALL apply:

1. Clients SHALL NOT access databases directly.
2. Clients SHALL NOT access internal queues directly.
3. Clients SHALL NOT receive internal service credentials.
4. API endpoints SHALL enforce appropriate authentication.
5. Resource ownership SHALL be enforced server-side.
6. Sensitive information SHALL NOT be exposed through errors.
7. Production APIs SHALL use HTTPS.
8. Breaking changes SHALL require versioning or an approved migration strategy.
9. Long-running operations SHOULD use asynchronous processing.
10. Material architecture deviations SHALL be documented through an ADR.

---

# 129. Related Architecture Documents

This document is related to:

    ARCH-001 — System Architecture Overview
    ARCH-002 — Frontend Architecture
    ARCH-003 — Backend Architecture
    ARCH-004 — Service Architecture
    ARCH-005 — Database Architecture
    ARCH-007 — Authentication & Authorization Architecture
    ARCH-008 — AI Architecture
    ARCH-009 — Career Memory Architecture
    ARCH-010 — Job Recommendation Architecture
    ARCH-011 — Event & Notification Architecture
    ARCH-012 — File & Document Storage Architecture
    ARCH-013 — Security Architecture
    ARCH-014 — Observability Architecture
    ARCH-015 — Caching Architecture
    ARCH-016 — Background Jobs & Queue Architecture
    ARCH-017 — External Integration Architecture
    ARCH-018 — Deployment & Infrastructure Architecture
    ARCH-019 — Scalability & Performance Architecture
    ARCH-020 — Disaster Recovery & Resilience Architecture
    ARCH-021 — Architecture Decision Records
    ARCH-022 — Requirements → Architecture Traceability
    ARCH-023 — Final Architecture Specification

---

# 130. Requirements → API Traceability

The API architecture SHALL provide technical support for requirements covering:

- authentication;
- profile management;
- career dashboard;
- AI resume generation;
- job application management;
- interview preparation;
- AI cover letter generation;
- AI career coaching;
- career memory;
- job recommendations;
- notifications;
- security;
- document management.

Exact requirement identifiers SHALL be referenced in ARCH-022.

---

# 131. Implementation Guidance

Implementation teams SHALL use this document as the architectural boundary for API development.

Implementation SHALL:

- follow approved API contracts;
- follow authentication and authorization requirements;
- preserve resource ownership;
- maintain consistent response structures;
- maintain stable error codes;
- maintain API documentation;
- implement automated tests;
- maintain observability;
- avoid undocumented behavior.

Implementation details MAY evolve without changing the architectural contract.

---

# 132. Deviations

Any material deviation from this architecture SHALL be reviewed before implementation.

A deviation MAY require an Architecture Decision Record.

Examples:

- introducing GraphQL;
- replacing REST as the primary public API;
- introducing a new gateway;
- changing API authentication;
- bypassing service boundaries;
- exposing a new internal service publicly;
- introducing a new API version.

---

# 133. Document Status

This document establishes the technical API architecture for CareerOS.

All API implementations SHALL conform to this architecture after approval.

Material changes affecting API boundaries, authentication, authorization, service communication, security, data ownership, or external integrations SHALL be evaluated against the relevant architecture documents.

---

# 134. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-11 | Initial API Architecture |

---

# 135. Approval

This document establishes the approved architectural direction for the CareerOS API layer.

All implementation teams SHALL follow the approved architecture unless an explicit architecture decision authorizes a deviation.

---

**End of ARCH-006 — API Architecture**