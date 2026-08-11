# ARCH-018 — Deployment & Infrastructure Architecture

---

# 1. Document Control

| Field | Value |
|---|---|
| Document ID | ARCH-018 |
| Document Name | Deployment & Infrastructure Architecture |
| System | CareerOS |
| Document Type | Architecture Specification |
| Version | 1.0 |
| Status | Draft |
| Date | 2026-08-11 |
| Owner | CareerOS Engineering |
| Related Architecture | ARCH-001 through ARCH-017 and ARCH-019 through ARCH-023 |

---

# 2. Purpose

This document defines the deployment and infrastructure architecture for CareerOS.

It establishes the technical foundation required to build, deploy, operate, scale, monitor, secure, and recover the CareerOS platform across development, staging, and production environments.

---

# 3. Scope

This architecture covers:

- infrastructure environments;
- deployment architecture;
- application hosting;
- frontend deployment;
- backend deployment;
- worker deployment;
- database infrastructure;
- cache infrastructure;
- queue infrastructure;
- object storage;
- networking;
- DNS;
- TLS;
- secrets;
- configuration;
- containers;
- CI/CD;
- infrastructure as code;
- scaling;
- health checks;
- observability;
- backups;
- disaster recovery;
- deployment strategies;
- rollback;
- environment isolation.

---

# 4. Objectives

The infrastructure architecture SHALL:

1. Provide reliable environments for CareerOS.
2. Support repeatable deployments.
3. Isolate development, staging, and production.
4. Support horizontal scaling.
5. Protect infrastructure and application data.
6. Minimize deployment risk.
7. Support automated CI/CD.
8. Provide observability.
9. Support backup and recovery.
10. Enable controlled rollback.
11. Support future infrastructure growth.
12. Keep infrastructure configuration reproducible.

---

# 5. Design Principles

## 5.1 Infrastructure as Code

Infrastructure SHOULD be defined through version-controlled configuration.

---

## 5.2 Environment Isolation

Development, staging, and production environments SHALL remain logically isolated.

---

## 5.3 Immutable Deployment

Application artifacts SHOULD be built once and deployed consistently.

---

## 5.4 Automation First

Build, test, deployment, and infrastructure operations SHOULD be automated where practical.

---

## 5.5 Least Privilege

Infrastructure access SHALL follow least-privilege principles.

---

## 5.6 Observability by Default

Production infrastructure SHALL expose sufficient telemetry for operational monitoring.

---

## 5.7 Recoverability

Critical infrastructure SHALL have documented recovery procedures.

---

# 6. High-Level Infrastructure Architecture

The logical architecture SHALL follow:

    Internet
       |
       v
    DNS
       |
       v
    CDN / Edge
       |
       +--------------------+
       |                    |
       v                    v
    Frontend              API Gateway / Load Balancer
                            |
                            v
                       Backend Services
                            |
              +-------------+-------------+
              |             |             |
              v             v             v
           Database       Cache         Queue
              |                           |
              |                           v
              |                        Workers
              |                           |
              +-------------+-------------+
                            |
                            v
                      Object Storage

---

# 7. Environment Architecture

CareerOS SHALL support at minimum:

    Development
    Staging
    Production

Additional environments MAY be introduced when required.

---

# 8. Development Environment

Development SHALL support:

- local development;
- feature testing;
- debugging;
- unit tests;
- integration testing.

Development infrastructure SHALL not contain production secrets.

---

# 9. Staging Environment

Staging SHALL provide a production-like environment for:

- integration testing;
- release validation;
- deployment testing;
- performance testing;
- acceptance testing.

---

# 10. Production Environment

Production SHALL host the live CareerOS application and user data.

Production infrastructure SHALL have stricter access controls and monitoring than non-production environments.

---

# 11. Environment Isolation

Environments SHALL use isolated:

- databases;
- cache namespaces;
- queues;
- credentials;
- object storage;
- application configuration.

---

# 12. Production Data Protection

Production data SHALL not be copied into development environments without explicit authorization and appropriate sanitization.

---

# 13. Application Deployment Units

CareerOS MAY deploy the following units independently:

- frontend;
- backend API;
- background workers;
- scheduled jobs;
- database migrations;
- supporting infrastructure.

---

# 14. Frontend Deployment

The frontend SHOULD be deployed through a CDN or edge-capable hosting platform.

The frontend SHALL communicate with backend APIs over HTTPS.

---

# 15. Frontend Build

Frontend deployment SHALL use a reproducible build process.

Example:

    Install Dependencies
          |
          v
    Lint
          |
          v
    Test
          |
          v
    Build
          |
          v
    Deploy Artifact

---

# 16. Backend Deployment

Backend services SHOULD be deployed as reproducible application artifacts.

Containerization SHOULD be used where appropriate.

---

# 17. Backend Instances

Production backend services SHOULD support multiple instances where availability requirements justify it.

---

# 18. Stateless Backend

Backend API instances SHOULD remain stateless wherever practical.

Shared state SHALL be stored in appropriate external infrastructure such as:

- database;
- cache;
- object storage;
- queue.

---

# 19. Load Balancing

Production backend traffic SHOULD use a load balancer or equivalent traffic-distribution layer.

---

# 20. Load Balancer Responsibilities

The load-balancing layer MAY provide:

- traffic distribution;
- TLS termination;
- health checks;
- routing;
- connection management.

---

# 21. Worker Deployment

Background workers SHALL be deployed separately from latency-sensitive API workloads where practical.

---

# 22. Worker Scaling

Workers MAY scale based on:

- queue depth;
- processing latency;
- CPU;
- memory;
- workload-specific metrics.

---

# 23. Scheduled Jobs

Scheduled jobs SHALL run through controlled scheduler infrastructure.

A scheduled job SHALL not depend on a single application instance.

---

# 24. Database Infrastructure

The database SHALL be deployed using infrastructure appropriate for:

- durability;
- availability;
- backup;
- recovery;
- scaling.

Database architecture SHALL follow ARCH-005.

---

# 25. Database Access

Application services SHALL access the database through controlled credentials and network boundaries.

---

# 26. Database High Availability

Production database infrastructure SHOULD support high availability where required.

---

# 27. Database Backups

Production databases SHALL have automated backups.

Backup policies SHALL define:

- frequency;
- retention;
- encryption;
- recovery procedures.

---

# 28. Database Restore Testing

Database backups SHALL be periodically tested through restore procedures.

---

# 29. Cache Infrastructure

Cache infrastructure SHALL follow ARCH-015.

Production cache infrastructure SHOULD be isolated and highly available where required.

---

# 30. Queue Infrastructure

Queue infrastructure SHALL follow ARCH-016.

Production queues SHALL be isolated from development and staging workloads.

---

# 31. Object Storage

Object storage SHALL follow ARCH-012.

Production storage SHALL use appropriate:

- access controls;
- encryption;
- lifecycle rules;
- versioning where required.

---

# 32. Networking

Production infrastructure SHALL use controlled network boundaries.

---

# 33. Network Segmentation

Where supported, infrastructure SHOULD be separated into logical network zones.

Example:

    Public Zone
        |
        v
    Application Zone
        |
        v
    Data Zone

---

# 34. Public Access

Only required services SHALL be publicly reachable.

Databases, caches, and internal queues SHOULD not be directly exposed to the public internet.

---

# 35. Private Services

The following SHOULD remain private:

- database;
- cache;
- queue;
- internal worker services;
- internal administration services.

---

# 36. DNS

Production services SHALL use managed DNS.

---

# 37. Domain Structure

CareerOS MAY use separate domains or subdomains for:

- application;
- API;
- administrative interfaces;
- static assets.

---

# 38. TLS

All production public traffic SHALL use HTTPS.

---

# 39. TLS Certificates

TLS certificates SHALL be automatically renewed where possible.

---

# 40. HTTP Security

Production systems SHOULD redirect insecure HTTP traffic to HTTPS.

---

# 41. Secrets Management

Secrets SHALL be stored in approved secret-management infrastructure.

Secrets SHALL not be committed to source control.

---

# 42. Secret Categories

Secrets MAY include:

- database credentials;
- API keys;
- OAuth secrets;
- signing keys;
- encryption keys;
- cloud credentials;
- queue credentials.

---

# 43. Secret Rotation

Production secrets SHOULD support controlled rotation.

---

# 44. Configuration Management

Application configuration SHALL be separated from application code.

---

# 45. Environment Variables

Environment variables MAY be used for runtime configuration.

Sensitive values SHOULD come from secret-management infrastructure.

---

# 46. Configuration Validation

Applications SHALL validate required configuration during startup.

---

# 47. Invalid Configuration

An application SHOULD fail fast when required production configuration is missing or invalid.

---

# 48. Containerization

CareerOS services SHOULD use containers where appropriate.

Containers SHALL use reproducible base images.

---

# 49. Container Image Security

Container images SHALL be scanned for known vulnerabilities.

---

# 50. Image Registry

Production container images SHALL be stored in an access-controlled image registry.

---

# 51. Image Tagging

Production deployments SHOULD use immutable image references.

Commit SHA or digest-based references SHOULD be preferred over mutable tags.

---

# 52. Base Image Management

Base images SHALL be regularly updated.

---

# 53. Container Runtime

The selected container runtime SHALL provide:

- resource limits;
- networking;
- logging;
- health checks;
- restart behavior.

---

# 54. Resource Limits

Production services SHALL define reasonable:

- CPU limits;
- memory limits;
- replica counts.

---

# 55. Resource Requests

Where supported, services SHOULD define resource requests for predictable scheduling.

---

# 56. Health Checks

Production services SHALL provide health checks.

---

# 57. Liveness Checks

Liveness checks SHALL determine whether a service is capable of continuing execution.

---

# 58. Readiness Checks

Readiness checks SHALL determine whether a service is ready to receive traffic.

---

# 59. Startup Checks

Long-starting services MAY use startup checks to prevent premature termination.

---

# 60. Health Endpoint

Backend services SHOULD expose a controlled health endpoint.

Example:

    GET /health

---

# 61. Dependency Health

Health checks MAY distinguish:

    Application Healthy
    Application Degraded
    Application Unhealthy

---

# 62. Dependency Failure

A non-critical dependency failure SHOULD not automatically make the entire application unavailable.

---

# 63. CI/CD Architecture

CareerOS SHALL use automated CI/CD for production deployment.

---

# 64. CI Pipeline

The CI pipeline SHOULD include:

    Checkout
       |
       v
    Dependency Install
       |
       v
    Lint
       |
       v
    Unit Tests
       |
       v
    Integration Tests
       |
       v
    Security Checks
       |
       v
    Build
       |
       v
    Artifact

---

# 65. CD Pipeline

The deployment pipeline SHOULD include:

    Artifact
       |
       v
    Deploy Staging
       |
       v
    Validation
       |
       v
    Approval / Automated Gate
       |
       v
    Production
       |
       v
    Verification

---

# 66. Branch Protection

The main branch SHOULD use branch protection rules.

---

# 67. Pull Requests

Production-impacting changes SHOULD be reviewed through pull requests.

---

# 68. Required Checks

Pull requests SHOULD require successful:

- tests;
- linting;
- security checks;
- build validation.

---

# 69. Artifact Promotion

The same tested artifact SHOULD be promoted from staging to production where practical.

---

# 70. Deployment Approval

Production deployment MAY require manual approval depending on release risk.

---

# 71. Automated Deployment

Low-risk deployments MAY be fully automated after required checks pass.

---

# 72. Deployment Strategy

CareerOS MAY use:

- rolling deployment;
- blue-green deployment;
- canary deployment.

The strategy SHALL depend on service criticality and infrastructure capabilities.

---

# 73. Rolling Deployment

Rolling deployment replaces application instances gradually.

---

# 74. Blue-Green Deployment

Blue-green deployment maintains separate active and candidate environments.

---

# 75. Canary Deployment

Canary deployment routes a small percentage of traffic to the new version before full rollout.

---

# 76. Deployment Health Gate

A deployment SHALL be considered successful only after health validation.

---

# 77. Deployment Verification

Verification SHOULD include:

- service health;
- error rate;
- latency;
- database connectivity;
- queue health;
- critical user flows.

---

# 78. Rollback

Every production deployment SHALL have a rollback strategy.

---

# 79. Application Rollback

Application rollback SHOULD restore the previous known-good artifact.

---

# 80. Database Migration Rollback

Database migrations SHALL be designed carefully because rollback may not always be safe.

Backward-compatible migration strategies SHOULD be preferred.

---

# 81. Expand-and-Contract Migration

For breaking schema changes:

    Expand
       |
       v
    Deploy Compatible Code
       |
       v
    Migrate Data
       |
       v
    Switch Usage
       |
       v
    Contract

---

# 82. Deployment Failure

If deployment validation fails:

1. stop rollout;
2. inspect telemetry;
3. rollback if required;
4. verify service health;
5. investigate root cause.

---

# 83. Infrastructure as Code

Infrastructure SHALL be version controlled.

Infrastructure code SHOULD define:

- networking;
- compute;
- storage;
- databases;
- queues;
- caches;
- permissions;
- monitoring.

---

# 84. Infrastructure Changes

Infrastructure changes SHOULD use pull requests and automated validation.

---

# 85. Infrastructure Drift

Infrastructure drift SHOULD be detected periodically.

---

# 86. Drift Remediation

Unexpected infrastructure changes SHALL be reviewed and reconciled.

---

# 87. Infrastructure State

Infrastructure state SHALL be protected and backed up where applicable.

---

# 88. Access Management

Infrastructure access SHALL use role-based permissions.

---

# 89. Administrative Access

Administrative access SHALL be restricted to authorized personnel.

---

# 90. Production Access

Production access SHOULD require stronger authentication and auditing.

---

# 91. Temporary Access

Temporary elevated access SHOULD expire automatically where supported.

---

# 92. Audit Logging

Infrastructure administration SHALL be auditable.

---

# 93. Cloud Provider

The cloud provider SHALL be selected through ARCH-021.

The architecture SHALL remain provider-neutral where practical.

---

# 94. Provider Abstraction

Application architecture SHOULD minimize unnecessary dependency on provider-specific services.

---

# 95. Managed Services

Managed infrastructure MAY be used for:

- database;
- cache;
- queues;
- object storage;
- DNS;
- monitoring.

---

# 96. Managed Service Evaluation

Managed services SHOULD be evaluated for:

- reliability;
- cost;
- security;
- operational burden;
- scalability;
- portability.

---

# 97. CDN

Static frontend assets SHOULD use a CDN where practical.

---

# 98. CDN Responsibilities

The CDN MAY provide:

- caching;
- compression;
- TLS;
- edge delivery;
- DDoS protection.

---

# 99. API Gateway

An API gateway MAY provide:

- routing;
- rate limiting;
- authentication integration;
- TLS;
- request limits;
- observability.

---

# 100. Request Limits

Production API infrastructure SHALL enforce appropriate:

- request-size limits;
- connection limits;
- timeout limits;
- rate limits.

---

# 101. DDoS Protection

Production public endpoints SHOULD use available DDoS protection.

---

# 102. WAF

A Web Application Firewall MAY protect public application endpoints.

---

# 103. Infrastructure Monitoring

Infrastructure SHALL be monitored through ARCH-014.

---

# 104. Infrastructure Metrics

Recommended metrics include:

    CPU
    Memory
    Disk
    Network
    Request Rate
    Error Rate
    Latency
    Queue Depth
    Database Connections

---

# 105. Infrastructure Logs

Infrastructure logs SHALL be centralized where practical.

---

# 106. Log Retention

Production logs SHALL have defined retention periods.

---

# 107. Distributed Tracing

Critical service flows SHOULD support distributed tracing.

---

# 108. Alerting

Production alerts SHALL cover:

- service outage;
- high error rate;
- high latency;
- resource exhaustion;
- database failure;
- queue backlog;
- cache failure;
- certificate expiration.

---

# 109. Alert Severity

Alerts SHOULD be classified by severity.

Example:

    Critical
    High
    Medium
    Informational

---

# 110. On-Call

Critical production infrastructure SHOULD have an operational ownership and escalation process.

---

# 111. Deployment Notifications

Production deployments SHOULD generate deployment events for observability.

---

# 112. Release Metadata

Deployments SHOULD record:

- version;
- commit SHA;
- timestamp;
- environment;
- deployer or automation identity.

---

# 113. Infrastructure Cost Monitoring

Production infrastructure costs SHOULD be monitored.

---

# 114. Cost Allocation

Where possible, infrastructure costs SHOULD be attributable to:

- environment;
- service;
- workload;
- team.

---

# 115. Autoscaling

Production services MAY use autoscaling.

---

# 116. Horizontal Scaling

Stateless services SHOULD scale horizontally.

---

# 117. Vertical Scaling

Vertical scaling MAY be used when horizontal scaling is not practical.

---

# 118. Database Scaling

Database scaling SHALL follow ARCH-005.

Potential strategies include:

- optimized queries;
- indexing;
- read replicas;
- partitioning;
- vertical scaling.

---

# 119. Cache Scaling

Cache scaling SHALL follow ARCH-015.

---

# 120. Queue Scaling

Queue workers SHALL scale according to ARCH-016.

---

# 121. Storage Scaling

Object storage SHOULD support automatic capacity growth.

---

# 122. Capacity Planning

Infrastructure SHALL be evaluated for:

- average load;
- peak load;
- expected growth;
- storage growth;
- database growth;
- queue growth.

---

# 123. Performance Baselines

Production infrastructure SHOULD have baseline measurements for:

- latency;
- throughput;
- CPU;
- memory;
- database utilization.

---

# 124. Infrastructure Security

Infrastructure SHALL follow ARCH-013.

---

# 125. Network Security

Security controls SHOULD include:

- firewalls;
- security groups;
- private networking;
- restricted ports;
- access control.

---

# 126. Port Exposure

Only required ports SHALL be exposed.

---

# 127. Database Network Access

Database access SHALL be restricted to authorized application components.

---

# 128. Cache Network Access

Cache access SHALL be restricted to authorized services.

---

# 129. Queue Network Access

Queue access SHALL be restricted to authorized producers and consumers.

---

# 130. Storage Access

Object storage SHALL use least-privilege access policies.

---

# 131. Backup Architecture

Critical data SHALL have backup mechanisms.

---

# 132. Backup Types

Backups MAY include:

- database backups;
- configuration backups;
- infrastructure state backups;
- object-storage versioning.

---

# 133. Backup Encryption

Backups SHALL be encrypted.

---

# 134. Backup Retention

Backup retention SHALL be defined according to business requirements.

---

# 135. Recovery Objectives

CareerOS SHALL define:

    RPO = Recovery Point Objective
    RTO = Recovery Time Objective

Exact targets SHALL be finalized through ARCH-020.

---

# 136. Disaster Recovery

Disaster recovery SHALL follow ARCH-020.

---

# 137. Recovery Testing

Disaster recovery procedures SHOULD be tested periodically.

---

# 138. Multi-Region Deployment

Multi-region deployment MAY be introduced when availability requirements justify its complexity and cost.

---

# 139. Region Selection

Production regions SHOULD be selected based on:

- latency;
- availability;
- compliance;
- provider capabilities;
- cost.

---

# 140. Data Residency

Data residency requirements SHALL be considered before selecting production regions.

---

# 141. Infrastructure Documentation

Infrastructure topology SHALL be documented and kept current.

---

# 142. Architecture Diagrams

Production infrastructure SHOULD have diagrams showing:

- network boundaries;
- application services;
- databases;
- queues;
- caches;
- storage;
- external integrations.

---

# 143. Environment Documentation

Each environment SHALL document:

- purpose;
- infrastructure;
- credentials;
- domains;
- deployment process;
- ownership.

---

# 144. Local Development

Local development SHOULD provide a reproducible setup.

---

# 145. Development Dependencies

Local development MAY use containers for:

- database;
- cache;
- queue;
- supporting services.

---

# 146. Developer Configuration

Developer-specific secrets SHALL remain outside source control.

---

# 147. Test Infrastructure

Automated tests SHOULD use isolated infrastructure.

---

# 148. Ephemeral Environments

Pull-request environments MAY be created for selected workflows.

---

# 149. Ephemeral Environment Cleanup

Ephemeral environments SHALL have automatic cleanup.

---

# 150. Deployment Constraints

The following SHALL apply:

1. Production deployments SHALL be reproducible.
2. Production infrastructure SHALL be isolated.
3. Production secrets SHALL be protected.
4. Public network exposure SHALL be minimized.
5. Critical data SHALL be backed up.
6. Deployment rollback SHALL be supported.
7. Infrastructure changes SHALL be reviewed.
8. Production telemetry SHALL be available.
9. Resource usage SHALL be monitored.
10. Recovery procedures SHALL be documented.

---

# 151. Quality Attributes

| Attribute | Requirement |
|---|---|
| Availability | Support reliable production operation |
| Scalability | Support horizontal and workload-based scaling |
| Security | Protect infrastructure and data |
| Deployability | Support repeatable automated deployments |
| Recoverability | Restore critical services after failure |
| Observability | Provide infrastructure and application telemetry |
| Maintainability | Keep infrastructure reproducible |
| Performance | Meet defined latency and throughput requirements |
| Cost Efficiency | Monitor and control infrastructure spending |
| Portability | Minimize unnecessary provider lock-in |

---

# 152. Implementation Checklist

Before production approval:

- [ ] Development environment defined.
- [ ] Staging environment defined.
- [ ] Production environment defined.
- [ ] Environment isolation configured.
- [ ] Frontend deployment configured.
- [ ] Backend deployment configured.
- [ ] Worker deployment configured.
- [ ] Database infrastructure configured.
- [ ] Cache infrastructure configured.
- [ ] Queue infrastructure configured.
- [ ] Object storage configured.
- [ ] DNS configured.
- [ ] TLS configured.
- [ ] Secrets management configured.
- [ ] Network boundaries configured.
- [ ] Load balancing configured.
- [ ] Health checks configured.
- [ ] CI pipeline configured.
- [ ] CD pipeline configured.
- [ ] Branch protection configured.
- [ ] Container image scanning configured.
- [ ] Infrastructure as Code configured.
- [ ] Infrastructure drift detection configured.
- [ ] Monitoring configured.
- [ ] Logging configured.
- [ ] Alerting configured.
- [ ] Backups configured.
- [ ] Restore testing completed.
- [ ] Rollback procedure tested.
- [ ] Disaster recovery procedure documented.
- [ ] Cost monitoring configured.
- [ ] Production access controls configured.
- [ ] Infrastructure runbooks created.

---

# 153. Requirements Traceability

This architecture SHALL remain traceable to applicable requirements covering:

- deployment;
- environments;
- scalability;
- availability;
- performance;
- security;
- monitoring;
- backups;
- disaster recovery;
- infrastructure;
- CI/CD;
- operational reliability.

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
- ARCH-017 — External Integration Architecture.
- ARCH-019 — Scalability & Performance Architecture.
- ARCH-020 — Disaster Recovery & Resilience Architecture.
- ARCH-021 — Architecture Decision Records.
- ARCH-022 — Requirements Architecture Traceability.
- ARCH-023 — Final Architecture Specification.

---

# 155. Architecture Decision Records

Material infrastructure decisions SHALL be documented through ARCH-021.

Examples include:

- selecting a cloud provider;
- selecting a hosting platform;
- selecting a container platform;
- selecting a database provider;
- selecting a CDN;
- selecting a queue provider;
- selecting a cache provider;
- selecting a deployment strategy;
- selecting a multi-region strategy;
- selecting infrastructure-as-code tooling.

---

# 156. Deviation Management

Any material deviation from this deployment and infrastructure architecture SHALL require architecture review.

Security-sensitive deviations SHALL receive explicit security review.

---

# 157. Document Status

This document establishes the technical Deployment & Infrastructure Architecture for CareerOS.

All infrastructure and deployment implementations SHALL conform to this architecture after approval.

Material deviations SHALL be documented through an Architecture Decision Record.

---

# 158. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-11 | Initial Deployment & Infrastructure Architecture |

---

# 159. Approval

This document establishes the approved architectural direction for CareerOS deployment and infrastructure.

Implementation SHALL follow this architecture unless an approved Architecture Decision Record authorizes a deviation.

---

**End of ARCH-018 — Deployment & Infrastructure Architecture**