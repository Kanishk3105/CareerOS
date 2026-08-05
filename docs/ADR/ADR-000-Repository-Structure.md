# ADR-000: Repository Structure

| Field             | Value                                 |
| ----------------- | ------------------------------------- |
| **ADR ID**        | ADR-000                               |
| **Title**         | CareerOS Repository Structure         |
| **Status**        | Accepted                              |
| **Date**          | 2026-08-06                            |
| **Authors**       | CareerOS Architecture Team            |
| **Approvers**     | Founder, Principal Software Architect |
| **Supersedes**    | None                                  |
| **Superseded By** | None                                  |

---

# 1. Status

**Accepted**

This Architecture Decision Record establishes the official repository structure for CareerOS.

As the first ADR within the project, every future engineering decision must remain consistent with the architectural principles defined in this document.

Any future modification to the repository structure must be justified through a new ADR.

---

# 2. Context

CareerOS is an AI-first Autonomous Career Operating System.

Unlike a traditional web application, CareerOS is expected to evolve into an ecosystem composed of multiple applications, services, AI agents, automation pipelines, shared libraries, SDKs, and developer tooling.

The repository must therefore support long-term growth rather than short-term convenience.

This ADR defines the repository structure that enables CareerOS to scale from Version 1 to future enterprise-grade releases while maintaining architectural consistency.

---

# 3. Problem Statement

Traditional project structures are typically optimized for a single frontend and a single backend.

CareerOS requires significantly broader capabilities, including:

- AI Agent Orchestration
- Browser Automation
- Resume Intelligence
- Cover Letter Generation
- Interview Preparation
- Job Intelligence
- Career Memory
- Knowledge Graph
- Authentication Services
- Analytics
- API Gateway
- Shared SDKs
- Shared Prompt Libraries
- Desktop Applications
- Mobile Applications
- Browser Extensions
- Future Plugin Ecosystem

A conventional repository structure would eventually require disruptive reorganization as these capabilities expand.

The project therefore requires an architecture that supports continuous growth without repeated structural changes.

---

# 4. Decision

CareerOS adopts an enterprise-scale monorepo architecture.

The repository will be organized around logical system boundaries rather than technology boundaries.

Applications, services, shared packages, infrastructure, documentation, testing, and tooling each receive clearly defined ownership and responsibilities.

This repository structure is intended to remain stable throughout the lifetime of the project.

---

# 5. Repository Philosophy

The CareerOS repository is designed as the single source of truth for the entire CareerOS ecosystem. Every application, service, shared library, infrastructure definition, engineering document, and automation workflow lives within one repository.

The repository is not organized around programming languages or frameworks. Instead, it is organized around business capabilities and system boundaries.

This philosophy provides several long-term advantages:

- A unified engineering workflow across all components.
- Consistent development standards.
- Simplified dependency management.
- Centralized architectural governance.
- Shared tooling and automation.
- Easier onboarding for future contributors.
- A single location for documentation and architectural decisions.

Every component of CareerOS must contribute toward the goal of building an AI-first Autonomous Career Operating System rather than existing as an isolated software project.

---

# 6. Why CareerOS Uses a Monorepo

CareerOS is expected to evolve into a platform composed of multiple independent applications and services that share significant business logic, data models, AI capabilities, and infrastructure.

A monorepo provides the architectural flexibility required for this vision.

CareerOS is expected to support:

- Web Application
- Administration Portal
- Desktop Application
- Mobile Application
- Browser Extension
- Public APIs
- AI Services
- Resume Intelligence
- Interview Intelligence
- Career Memory
- Knowledge Graph
- Browser Automation
- Analytics
- Plugin Ecosystem
- Shared SDKs
- Shared Design System

Maintaining these capabilities across multiple repositories would introduce duplicated code, inconsistent standards, fragmented documentation, and complex dependency management.

A monorepo enables:

- Shared code ownership.
- Atomic cross-project changes.
- Unified versioning.
- Shared testing pipelines.
- Consistent documentation.
- Centralized CI/CD.
- Improved architectural governance.

The repository structure is therefore optimized for long-term scalability rather than short-term simplicity.

---

# 7. Monorepo Strategy

CareerOS adopts a domain-driven monorepo strategy.

The repository is divided into logical domains rather than implementation technologies.

Each domain has a clearly defined responsibility.

Applications represent user-facing experiences.

Services represent independently deployable backend capabilities.

Packages represent reusable functionality shared across multiple applications and services.

Infrastructure contains deployment, cloud, and operational resources.

Documentation captures all architectural, product, and engineering knowledge.

This separation minimizes coupling while maximizing reuse.

Each domain should evolve independently while remaining consistent with the architectural standards established by this ADR.

---

# 8. Repository Layout

The official top-level repository structure is:

```text
CareerOS/

├── apps/
│   ├── web/
│   ├── admin/
│   ├── desktop/
│   └── mobile/
│
├── services/
│   ├── ai/
│   ├── api/
│   ├── auth/
│   ├── memory/
│   ├── automation/
│   ├── analytics/
│   └── notification/
│
├── packages/
│   ├── ui/
│   ├── types/
│   ├── config/
│   ├── prompts/
│   ├── sdk/
│   └── shared/
│
├── docs/
│
├── infra/
│   ├── docker/
│   ├── kubernetes/
│   ├── terraform/
│   └── github/
│
├── tests/
│
├── scripts/
│
├── tools/
│
└── assets/
```

Each top-level directory exists to isolate responsibilities, reduce coupling, improve discoverability, and support future expansion without requiring structural reorganization.

No component should be placed outside its designated architectural boundary without an approved Architecture Decision Record.

---

# 9. Top-Level Directory Responsibilities

Each top-level directory has a single, clearly defined responsibility. Responsibilities must never overlap. Any structural change requires a new Architecture Decision Record (ADR).

## apps/

Contains all user-facing applications.

Examples:

- Web Application
- Administration Dashboard
- Desktop Application
- Mobile Application
- Future Browser Extension

Applications should contain presentation logic, user interaction, routing, and application composition only.

Applications must not contain business logic that is shared with other applications.

---

## services/

Contains independently deployable backend services.

Examples:

- AI Service
- Authentication Service
- Career Memory Service
- Browser Automation Service
- Analytics Service
- Notification Service
- API Gateway

Every service owns its own API contracts, internal business logic, configuration, and tests.

Services communicate through well-defined interfaces and must remain independently maintainable.

---

## packages/

Contains reusable modules shared by multiple applications or services.

Examples:

- UI Components
- Shared Types
- Shared Configuration
- Shared Utilities
- SDK
- Prompt Library

Packages must remain framework-independent whenever practical.

Shared packages exist to eliminate duplication across the repository.

---

## docs/

Contains all engineering documentation.

Examples:

- ADRs
- PRDs
- SRS
- Architecture
- Research
- Security
- API Specifications
- Database Design
- Roadmaps

Documentation is considered a first-class engineering artifact and must evolve alongside the implementation.

---

## infra/

Contains Infrastructure as Code (IaC) and deployment resources.

Examples:

- Docker
- Kubernetes
- Terraform
- GitHub Actions
- Deployment Configuration

Infrastructure changes should be version-controlled and reviewed with the same rigor as application code.

---

## tests/

Contains cross-project integration tests, end-to-end tests, shared testing utilities, and performance benchmarks.

Unit tests should remain close to the code they validate.

---

## scripts/

Contains repository automation scripts.

Examples:

- Build scripts
- Setup scripts
- Release automation
- Maintenance utilities
- Development tooling

Scripts must be deterministic and safe to execute repeatedly.

---

## tools/

Contains internal developer tools that are not part of the production product.

Examples:

- Code generators
- Development utilities
- Migration helpers
- Engineering productivity tools

---

## assets/

Contains shared static resources.

Examples:

- Images
- Icons
- Fonts
- Branding
- Design Assets

Assets should never contain executable logic.

---

# 10. Folder Ownership Rules

Every directory has a clearly defined owner and responsibility.

Ownership exists to maintain architectural consistency.

General ownership rules:

- Applications own presentation logic.
- Services own business logic.
- Packages own reusable functionality.
- Infrastructure owns deployment.
- Documentation owns architectural knowledge.
- Tests own verification.
- Scripts own automation.

No folder may assume responsibilities that belong to another architectural layer.

Cross-cutting functionality must be extracted into reusable packages instead of duplicated.

---

# 11. Dependency Rules

CareerOS follows a strict dependency hierarchy.

The permitted dependency direction is:

```text
Apps
    ↓
Packages
    ↓
Services
```

Infrastructure, documentation, tests, and scripts remain independent from application runtime dependencies whenever possible.

The following rules are mandatory:

- Applications may depend on packages.
- Applications may communicate with services through public APIs.
- Packages must never depend on applications.
- Services must never depend on applications.
- Shared packages must remain reusable.
- Circular dependencies are prohibited.
- Internal implementation details must never be imported across architectural boundaries.

Every dependency should have a clear justification.

---

# 12. Naming Conventions

Consistency improves maintainability and discoverability.

CareerOS adopts the following naming conventions.

## Directories

Use lowercase.

Examples:

```text
apps
services
packages
docs
infra
tests
scripts
tools
assets
```

---

## Files

Use descriptive names.

Examples:

```text
ADR-000-Repository-Structure.md

PRD-CareerOS.md

SRS-CareerOS.md
```

---

## Branches

Use the following prefixes:

```text
feature/

docs/

architecture/

bugfix/

hotfix/

release/
```

Examples:

```text
feature/browser-agent

docs/adr-001

architecture/memory-service

release/v1.0
```

---

## Commits

Follow Conventional Commits.

Examples:

```text
docs(adr): complete ADR-000

feat(memory): add vector storage

fix(auth): resolve token refresh

refactor(api): simplify routing
```

Repository consistency is considered an architectural requirement rather than a stylistic preference

---

# 13. Documentation Organization

Documentation is treated as a first-class engineering artifact within CareerOS. Every architectural decision, product requirement, technical specification, and implementation guideline must be documented and version-controlled alongside the source code.

The documentation hierarchy is intentionally structured to mirror the software development lifecycle and to provide a clear separation of responsibilities.

The official documentation structure is:

```text
docs/

├── 00_Foundation/
├── 01_PRD/
├── 02_SRS/
├── 03_Architecture/
├── 04_AI/
├── 05_Security/
├── 06_Database/
├── 07_API/
├── 08_UI_UX/
├── 09_Testing/
├── 10_Deployment/
├── ADR/
├── Research/
├── Roadmap/
```

Each directory has a distinct purpose.

- **00_Foundation** contains the foundational documents that define the project's vision, philosophy, principles, and governance.
- **01_PRD** contains Product Requirement Documents.
- **02_SRS** contains Software Requirement Specifications.
- **03_Architecture** contains system architecture, component architecture, deployment architecture, and design documents.
- **04_AI** contains AI architecture, prompt engineering, agent specifications, orchestration strategies, and model documentation.
- **05_Security** contains authentication, authorization, compliance, threat models, and security reviews.
- **06_Database** contains database schemas, ER diagrams, migration strategies, indexing strategies, and data models.
- **07_API** contains API specifications, contracts, OpenAPI definitions, and integration documentation.
- **08_UI_UX** contains design systems, user flows, wireframes, accessibility standards, and UX documentation.
- **09_Testing** contains testing strategies, quality assurance documentation, and testing standards.
- **10_Deployment** contains deployment guides, CI/CD documentation, infrastructure documentation, and operational runbooks.
- **ADR** contains all Architecture Decision Records.
- **Research** contains exploratory research, technology evaluations, and proof-of-concept findings.
- **Roadmap** contains long-term planning, milestones, releases, and project planning artifacts.

Documentation should evolve together with implementation. Outdated documentation is considered technical debt.

---

# 14. Git Branch Strategy

CareerOS follows a structured Git workflow to ensure stability, traceability, and controlled development.

The permanent branches are:

- `main`
- `develop`

The `main` branch always represents stable, production-ready code.

The `develop` branch serves as the primary integration branch for completed work.

All work must be performed on short-lived feature branches created from `develop`.

Approved branch prefixes include:

```text
feature/
docs/
architecture/
bugfix/
hotfix/
release/
research/
```

Examples:

```text
feature/resume-engine

feature/browser-automation

docs/adr-000

architecture/memory-service

bugfix/auth-refresh

release/v1.0
```

Direct commits to the `main` branch are prohibited except during controlled release processes.

Every completed branch must undergo review before being merged.

---

# 15. Contribution Workflow

Every contribution follows the same engineering workflow.

```text
Idea
    ↓
Planning
    ↓
Architecture Review
    ↓
Documentation
    ↓
Implementation
    ↓
Testing
    ↓
Review
    ↓
Approval
    ↓
Merge
```

For CareerOS, every significant engineering change must begin with documentation before implementation.

The expected workflow is:

1. Define the objective.
2. Review architectural impact.
3. Update or create relevant ADRs when required.
4. Complete supporting documentation.
5. Implement the change.
6. Perform validation and testing.
7. Conduct technical review.
8. Merge into `develop`.
9. Promote to `main` during an approved release.

This process ensures that architectural intent remains synchronized with implementation.

---

# 16. Scalability Strategy

CareerOS is designed to evolve from a single-product implementation into a comprehensive AI-powered career platform.

The repository structure must support growth without requiring disruptive restructuring.

The repository is expected to scale across multiple dimensions, including:

- Additional applications.
- Additional backend services.
- New AI agents.
- New shared packages.
- New SDKs.
- Additional deployment targets.
- New integrations.
- Third-party plugins.
- Future developer tools.

Growth should primarily occur through the addition of new modules rather than the reorganization of existing modules.

Repository stability is considered an architectural objective.

Major structural changes require a formal Architecture Decision Record.

---

# 17. Architectural Constraints

The following architectural constraints are mandatory throughout the lifetime of CareerOS.

- The repository must remain a monorepo unless superseded by a future ADR.
- Every top-level directory must have a clearly defined responsibility.
- Business logic must not be duplicated across applications.
- Shared functionality belongs in `packages`.
- Infrastructure code belongs only in `infra`.
- Documentation must remain version-controlled.
- Architecture decisions must be documented through ADRs.
- Circular dependencies are prohibited.
- Every service must expose well-defined interfaces.
- Every significant architectural change requires review before implementation.

These constraints are intended to preserve long-term maintainability, consistency, and scalability as CareerOS evolves.

---

# 18. AI Service Isolation

CareerOS is fundamentally an AI-first platform. Artificial Intelligence is not treated as an optional feature but as a core architectural capability.

To preserve modularity, maintainability, scalability, and deployment flexibility, AI-related functionality is isolated within the `services/ai` domain.

The AI service is responsible for:

- Large Language Model (LLM) orchestration
- Prompt execution
- Agent execution
- Retrieval-Augmented Generation (RAG)
- Embedding generation
- Model routing
- AI workflow orchestration
- AI response validation
- Tool execution
- AI memory interaction

Applications must never communicate directly with AI models.

Instead, all AI requests pass through the AI service.

This isolation provides:

- Vendor independence
- Easier model replacement
- Centralized prompt management
- Better observability
- Improved security
- Independent scaling

Future AI capabilities should be implemented by extending the AI service rather than embedding AI logic throughout the repository.

---

# 19. Shared Packages Strategy

Reusable functionality must be centralized inside the `packages` directory.

The purpose of shared packages is to eliminate duplication while ensuring architectural consistency across the CareerOS ecosystem.

Shared packages include, but are not limited to:

- Shared UI Components
- Shared Types
- Shared Utilities
- Shared SDK
- Shared Configuration
- Prompt Libraries
- Validation Logic

A shared package must satisfy the following principles:

- Independent of any single application.
- Reusable by multiple services or applications.
- Versioned with the repository.
- Fully documented.
- Tested independently.

If functionality is expected to be reused by more than one application or service, it should be extracted into a shared package.

---

# 20. Prompt Package Strategy

Prompt engineering is considered an architectural asset rather than application-specific code.

All production prompts are maintained within:

```text
packages/prompts/
```

Centralizing prompts provides:

- Version control
- Reusability
- Consistency
- Easier experimentation
- Simplified prompt testing
- Better governance

Prompt packages may contain:

- Resume prompts
- Cover letter prompts
- Interview coaching prompts
- Job intelligence prompts
- Career analysis prompts
- Agent system prompts
- Evaluation prompts

Applications and services should consume prompts from the shared package instead of embedding prompt text directly into source code.

---

# 21. Infrastructure Separation

Infrastructure concerns are isolated within the `infra` directory.

Infrastructure includes:

- Docker
- Kubernetes
- Terraform
- GitHub Actions
- Cloud deployment
- Monitoring
- Secrets management
- Networking

Application code must remain independent from deployment infrastructure.

Infrastructure should be reproducible, version-controlled, and automated through Infrastructure as Code (IaC).

Separating infrastructure from business logic simplifies deployment, improves portability, and reduces operational risk.

---

# 22. Adding New AI Agents

CareerOS is designed to support an expanding ecosystem of AI agents.

New agents should be introduced without requiring architectural restructuring.

The recommended process is:

1. Define the agent's responsibility.
2. Document the design.
3. Create any required prompts within `packages/prompts`.
4. Implement the agent within `services/ai`.
5. Register the agent through the orchestration layer.
6. Validate using automated tests.
7. Update documentation.

Each AI agent must have:

- A clearly defined purpose.
- Defined inputs and outputs.
- Security boundaries.
- Logging and monitoring.
- Performance metrics.
- Documentation.

---

# 23. Plugin Integration Strategy

CareerOS is designed to support a future plugin ecosystem.

Plugins enable external developers or internal teams to extend CareerOS without modifying the core platform.

Potential plugin categories include:

- Resume Templates
- ATS Optimizers
- AI Tools
- Company Intelligence
- Interview Simulators
- Analytics Extensions
- Career Coaches

Plugins should communicate through stable APIs and published extension points.

Core platform components should never depend directly on plugin implementations.

This architecture minimizes coupling while encouraging extensibility.

---

# 24. Desktop & Mobile Expansion

The repository structure reserves dedicated application directories for future platforms.

```text
apps/

web/

admin/

desktop/

mobile/
```

This structure enables CareerOS to expand beyond the web while sharing business logic, UI components, SDKs, prompts, and services.

Platform-specific code should remain isolated within each application while shared functionality continues to reside within `packages`.

---

# 25. Documentation Scaling

As CareerOS evolves, documentation will continue to expand.

Documentation must remain organized according to architectural domains rather than implementation dates.

Every major feature should include:

- Requirements
- Design
- Architecture
- API Documentation
- Database Changes
- Testing Strategy
- Deployment Notes

Documentation should evolve alongside the software and remain synchronized with implementation.

Incomplete or outdated documentation is considered technical debt.

---

# 26. Repository Evolution Strategy

The repository structure is expected to support multiple generations of CareerOS.

Expected progression:

Version 1

- Core Web Platform
- Resume Intelligence
- AI Services

Version 2

- Career Memory
- Browser Automation
- Analytics

Version 3

- Desktop Application
- Mobile Application
- Public SDK

Version 4

- Plugin Marketplace
- Third-party Integrations
- Enterprise Features

Version 5+

- Multi-tenant Deployments
- AI Agent Marketplace
- Enterprise Administration
- Advanced Knowledge Graph
- Autonomous Career Assistant

Future growth should primarily occur through the addition of new modules rather than restructuring existing ones.

---

# 27. Alternatives Considered

The following alternatives were evaluated:

### Multiple Repositories

Advantages:

- Independent deployments
- Smaller repositories

Disadvantages:

- Fragmented documentation
- Complex dependency management
- Increased operational overhead
- Difficult cross-project refactoring

### Technology-Based Repository Structure

Advantages:

- Familiar to smaller teams

Disadvantages:

- Weak separation of business domains
- Reduced scalability
- Increased coupling

The domain-driven monorepo architecture was selected because it best supports CareerOS's long-term product vision.

---

# 28. Consequences

Adopting this repository structure provides:

Positive consequences:

- Consistent architecture
- Simplified onboarding
- Shared tooling
- Improved governance
- Better scalability
- Easier maintenance
- Reduced duplication

Potential trade-offs:

- Larger repository size
- Greater initial planning effort
- Stronger governance requirements

These trade-offs are acceptable given the long-term objectives of CareerOS.

---

# 29. Future Expansion

This ADR establishes the architectural foundation for future development.

Future architectural decisions will extend this repository through additional Architecture Decision Records (ADRs).

Examples include:

- ADR-001 AI Agent Architecture
- ADR-002 Knowledge Graph
- ADR-003 Database Strategy
- ADR-004 Authentication Architecture
- ADR-005 Deployment Strategy

Every future architectural decision must remain consistent with the principles established in ADR-000 unless explicitly superseded.

---

# 30. Decision Summary

This Architecture Decision Record defines the official repository structure for CareerOS.

By adopting a domain-driven monorepo architecture, CareerOS establishes a scalable foundation capable of supporting AI agents, browser automation, career intelligence, shared packages, multiple applications, infrastructure automation, and future platform expansion.

The repository is intentionally organized around business capabilities rather than implementation technologies.

This decision prioritizes long-term maintainability, architectural consistency, modularity, extensibility, and engineering discipline.

ADR-000 serves as the foundational architectural document for CareerOS.

All future engineering artifacts, documentation, implementation decisions, and architectural changes must align with the principles established within this record.
