# AI-001: Intelligence Architecture

| Field | Value |
|-------|-------|
| **Document ID** | AI-001 |
| **Title** | CareerOS Intelligence Architecture |
| **Status** | Draft |
| **Version** | 1.0 |
| **Owner** | CareerOS Architecture Team |
| **Reviewers** | Founder, Principal Software Architect |
| **Approved By** | Founder, Principal Software Architect |
| **Last Updated** | 2026-08-08 |
| **Related Documents** | FDN-002, FDN-003, FDN-004, FDN-005, FDN-006, FDN-007, FDN-010, PRD-000, ADR-000 |

---

# 1. Metadata

This document is classified as an **Architecture Document** under `docs/04_AI/`, as defined by DOC-001 (Documentation Structure).

It is **not** a Product Requirements Document and **not** a Software Requirements Specification. It does not define user stories, acceptance criteria, or implementation details. It defines the architecture that all AI-related PRDs and SRS documents must build upon.

This document is the **parent architecture reference** for:

- PRD-008 — AI Career Coach
- PRD-009 — Career Memory
- PRD-010 — Job Recommendation Engine
- Every future AI-related PRD and SRS document

---

# 2. Executive Summary

CareerOS is an AI-first Career Operating System, as established in FDN-002 (Vision) and FDN-004 (Mission). Artificial Intelligence is not a feature layered on top of CareerOS — it is the foundation the platform is built on.

This document defines the **Intelligence Architecture**: the shared structure, responsibilities, boundaries, terminology, and communication patterns used by every AI component in CareerOS. It describes how AI Agents are organized, how they share context and memory, how they communicate with one another and with the rest of the platform, and which services are shared rather than duplicated.

Individual AI capabilities — the AI Career Coach, Career Memory, and the Job Recommendation Engine — are defined in detail in their respective PRDs. This document exists so those PRDs do not need to redefine shared architecture, terminology, or boundaries independently.

---

# 3. Purpose

The purpose of this document is to:

- Define the overall architecture of the CareerOS AI subsystem.
- Define the responsibilities and boundaries of each AI module.
- Define shared AI services used across all AI modules.
- Define shared terminology used by all AI-related documentation.
- Define how AI modules communicate with each other and with the rest of the platform.
- Define how context, memory, and events flow through the AI subsystem.
- Establish the architectural principles that all future AI PRDs and SRS documents must follow.
- Provide a stable foundation that allows new AI modules to be added without re-architecting the subsystem.

---

# 4. Scope

## In Scope

- The architecture of the AI subsystem as a whole.
- The responsibilities and boundaries of AI Agents.
- Shared AI services, shared data model, and shared APIs.
- The AI request lifecycle, event flow, and context management.
- Security, privacy, safety, scalability, reliability, and observability at the architectural level.

## Out of Scope

- Detailed functional requirements for individual AI capabilities (defined in PRD-008, PRD-009, PRD-010, and future AI PRDs).
- Technical implementation details such as database schemas, model selection, prompt text, or infrastructure configuration (defined in future SRS and `docs/06_Database`, `docs/07_API` documents).
- UI and interaction design (defined in `docs/08_UI_UX`).

This document remains at the architectural level. Anything more specific belongs downstream, in a PRD or an SRS.

---

# 5. AI Vision

CareerOS AI exists to act as a **trusted career partner** rather than a passive tool, as defined in FDN-002.

Every AI module in CareerOS should work toward the same long-term outcome: an intelligent system that understands a user's experience, skills, ambitions, and history well enough to guide their professional journey with the same continuity a human career partner would provide, while remaining transparent and under user control.

The Intelligence Architecture exists to make that vision technically achievable — by ensuring every AI module shares the same memory, the same context, the same terminology, and the same safety guarantees, instead of behaving as isolated, disconnected features.

---

# 6. AI Design Philosophy

The AI subsystem is designed around the AI-related principles established in FDN-003 (Product Principles):

- **AI-First** — AI is the foundation of CareerOS, not an add-on.
- **Explainable AI** — every recommendation must be traceable to a reason a user can understand.
- **Human-in-the-Loop** — AI assists; it never replaces user judgment on consequential decisions.
- **Modular Architecture** — each AI module has a single, clearly defined responsibility.
- **Extensibility** — new AI Agents must be addable without modifying existing ones.

In addition, the AI subsystem follows one architecture-specific philosophy:

> **Shared intelligence, not isolated intelligence.**

No AI Agent maintains its own private understanding of the user. Every Agent draws from the same Master Career Profile and Career Memory, and contributes back to that shared understanding through well-defined interfaces, so that what one Agent learns benefits every other Agent.

---

# 7. Architectural Principles

The following principles govern every AI module in CareerOS:

1. **Single Responsibility** — each AI Agent owns one domain and does not duplicate the responsibility of another Agent.
2. **Shared Memory, Not Shared State** — Agents read from and write to Career Memory through defined interfaces; Agents do not share internal state directly with one another.
3. **Orchestration Over Direct Coupling** — Agents do not call each other directly. Coordination happens through the Agent Orchestrator, as defined in FOUNDATION-010 (Glossary).
4. **Context Minimization** — Agents receive only the context relevant to the task at hand, consistent with the Context Window definition in the Glossary.
5. **Explainability by Default** — every AI output that influences a user decision must carry a reason that can be surfaced to the user.
6. **Non-Destructive AI** — AI output never overwrites user-authored data without explicit user confirmation, consistent with FOUNDATION-007 (Non Goals).
7. **Event-Driven Awareness** — Agents stay informed of relevant changes elsewhere in the platform through events rather than polling or tight coupling.
8. **Stateless Agent Execution** — an individual Agent invocation is stateless; all durable state lives in Career Memory or the Master Career Profile, never inside the Agent itself.
9. **Extensible by Construction** — the architecture must support new Agents and new Shared AI Services without breaking existing ones.

---

# 8. High-Level AI Architecture

The AI subsystem sits behind the CareerOS API Gateway, alongside the platform's other backend services, as defined in ADR-000 (`services/ai`, `services/memory`).

```mermaid
flowchart TB
    subgraph Clients["CareerOS Applications"]
        Web["Web App"]
        Mobile["Mobile App"]
        Desktop["Desktop App"]
        Ext["Browser Extension"]
    end

    Gateway["API Gateway"]

    subgraph AISubsystem["AI Subsystem"]
        Orchestrator["Agent Orchestrator"]

        subgraph Agents["AI Agents"]
            Coach["AI Career Coach"]
            Memory["Career Memory"]
            JobRec["Job Recommendation Engine"]
            Future["Future AI Agents"]
        end

        subgraph Shared["Shared AI Services"]
            ContextMgr["Context Manager"]
            PromptLib["Prompt Library"]
            ModelGateway["Model Gateway"]
            Safety["Safety & Moderation Service"]
            Explain["Explainability Service"]
        end
    end

    subgraph DataLayer["Shared Data Layer"]
        Profile["Master Career Profile"]
        KG["Knowledge Graph"]
        MemStore["Career Memory Store"]
        EventBus["Event Bus"]
    end

    Clients --> Gateway --> Orchestrator
    Orchestrator --> Coach
    Orchestrator --> Memory
    Orchestrator --> JobRec
    Orchestrator --> Future
    Coach --> ContextMgr
    Memory --> ContextMgr
    JobRec --> ContextMgr
    ContextMgr --> PromptLib --> ModelGateway
    ModelGateway --> Safety --> Explain
    Coach --> MemStore
    Memory --> MemStore
    JobRec --> MemStore
    MemStore --> Profile
    MemStore --> KG
    Orchestrator <--> EventBus
```

The Agent Orchestrator is the single entry point into the AI subsystem. It receives requests, resolves which Agent (or combination of Agents) should handle them, assembles context through the Context Manager, and returns results. No client application communicates with an individual AI Agent directly.

---

# 9. Core AI Components

| Component | Responsibility |
|---|---|
| **Agent Orchestrator** | Routes requests to the correct AI Agent(s), coordinates multi-agent workflows, and enforces shared policies (safety, context limits, authorization). |
| **AI Career Coach** | Provides conversational career guidance, planning, and advice. Defined in full by PRD-008. |
| **Career Memory** | Owns the long-term structured memory of the user's career journey. Defined in full by PRD-009. |
| **Job Recommendation Engine** | Owns job discovery and matching intelligence. Defined in full by PRD-010. |
| **Context Manager** | Assembles the minimal, relevant context for a given AI request. |
| **Prompt Library** | Stores and versions reusable prompt templates, per the `packages/prompts` convention in ADR-000. |
| **Model Gateway** | Provides a single, model-agnostic interface for invoking underlying AI models. |
| **Safety & Moderation Service** | Applies safety checks to AI input and output before it reaches the user or is written to memory. |
| **Explainability Service** | Attaches human-readable reasoning to AI outputs and recommendations. |

Each component is independently maintainable, consistent with the Modular Architecture principle in FDN-003.

---

# 10. AI Career Coach

The AI Career Coach is the conversational AI Agent responsible for career guidance: answering questions, helping users plan next steps, and offering advice grounded in the user's Master Career Profile and Career Memory.

**Responsibilities:** conversational interaction, career guidance reasoning, drawing on Career Memory for continuity across sessions.

**Boundaries:** the Career Coach does not own career data — it reads from the Master Career Profile and Career Memory through shared interfaces and does not maintain its own private user model. It does not perform job matching (owned by the Job Recommendation Engine) and does not persist long-term memory directly (owned by Career Memory).

Full functional requirements, conversation design, and acceptance criteria are defined in **PRD-008**.

---

# 11. Career Memory

Career Memory is the AI Agent and shared service responsible for maintaining the long-term structured memory defined in FOUNDATION-010 (Glossary): a record of the user's career journey that enables every AI Agent to personalize its behavior based on history.

**Responsibilities:** capturing significant career events and interactions, structuring them into durable memory records, and serving relevant memory back to other Agents through the Context Manager.

**Boundaries:** Career Memory does not generate career advice or recommendations itself — it supplies context that other Agents reason over. It does not own the Master Career Profile, which remains the authoritative source of structured profile data; Career Memory owns the historical and interaction layer built on top of it.

Full functional requirements, memory lifecycle, and data model are defined in **PRD-009**.

---

# 12. Job Recommendation Engine

The Job Recommendation Engine is the AI Agent responsible for discovering, evaluating, and ranking job opportunities relevant to a user, consistent with the Job Intelligence capability defined in FOUNDATION-006 (Product Scope).

**Responsibilities:** matching job opportunities against the user's Master Career Profile, Career Memory, and stated preferences; ranking and explaining recommendations.

**Boundaries:** the Job Recommendation Engine does not apply to jobs on the user's behalf and does not manage the application lifecycle — those responsibilities belong to the Job Application Manager (PRD-005). It does not generate resumes or cover letters tailored to a specific job — that responsibility belongs to Resume Intelligence and Cover Letter Intelligence.

Full functional requirements and matching logic are defined in **PRD-010**.

---

# 13. Shared AI Services

Shared AI Services exist so that no individual Agent reimplements common AI infrastructure. All Agents depend on these services rather than owning equivalent logic themselves.

- **Context Manager** — assembles the Context Window for a request, combining relevant Master Career Profile data, Career Memory, and request-specific input, while excluding irrelevant information.
- **Prompt Library** — the canonical, versioned source of Prompts, shared through `packages/prompts` per ADR-000.
- **Model Gateway** — abstracts the underlying AI model(s) behind a single interface, allowing model changes without Agent-level changes.
- **Safety & Moderation Service** — screens input and output for policy violations before content reaches the user or is persisted.
- **Explainability Service** — generates the human-readable rationale attached to AI outputs, supporting the Explainability principle in FDN-003.
- **Telemetry Service** — records AI performance and usage signals for the metrics defined in FOUNDATION-009 (Success Metrics).

---

# 14. Shared Data Model

All AI Agents operate over the same shared data model rather than maintaining independent copies of user data.

| Entity | Owned By | Description |
|---|---|---|
| **Master Career Profile** | User Profile Service | The authoritative record of the user's professional identity, as defined in the Glossary. |
| **Career Memory Record** | Career Memory | A structured, timestamped unit of long-term memory derived from user interactions and career events. |
| **Knowledge Graph Entity** | Knowledge Graph | Structured relationships between users, skills, companies, jobs, and technologies, as defined in the Glossary. |
| **AI Interaction Log** | Agent Orchestrator | A record of AI requests and responses, used for telemetry, safety review, and explainability. |
| **Recommendation** | Producing Agent (e.g. Job Recommendation Engine) | A ranked, explainable AI output presented to the user, distinct from verified user data. |

AI Agents must never treat AI-generated content as equivalent to user-verified data. This distinction, established in PRD-004, applies across the entire AI subsystem.

---

# 15. Shared APIs

The AI subsystem exposes a single logical API surface through the Agent Orchestrator. Individual Agents do not expose separate public APIs; they are invoked internally by the Orchestrator.

Shared API operation categories include:

- **Invoke Agent** — submit a request to a named AI Agent through the Orchestrator.
- **Retrieve Context** — request the assembled context for a given user and task, via the Context Manager.
- **Query Career Memory** — retrieve relevant memory records for a given context.
- **Submit Feedback** — record user acceptance, rejection, or correction of an AI output, feeding the Telemetry Service.
- **Retrieve Explanation** — retrieve the reasoning behind a specific AI output.

Detailed request/response contracts belong in `docs/07_API`, once defined, and must remain consistent with the categories above.

---

# 16. AI Request Lifecycle

Every AI request, regardless of which Agent handles it, follows the same lifecycle.

```mermaid
sequenceDiagram
    participant Client as Application
    participant Gateway as API Gateway
    participant Orch as Agent Orchestrator
    participant Ctx as Context Manager
    participant Agent as AI Agent
    participant Model as Model Gateway
    participant Safety as Safety & Moderation

    Client->>Gateway: Submit AI request
    Gateway->>Orch: Authenticated request
    Orch->>Orch: Resolve target Agent
    Orch->>Ctx: Request context
    Ctx-->>Orch: Assembled context
    Orch->>Agent: Invoke with context
    Agent->>Model: Generate output
    Model-->>Agent: Raw output
    Agent->>Safety: Validate output
    Safety-->>Agent: Approved / flagged
    Agent-->>Orch: Result + explanation
    Orch-->>Gateway: Response
    Gateway-->>Client: Result
```

Key rules governing this lifecycle:

- Every request is authenticated and authorized before reaching an Agent.
- Context is always assembled before an Agent is invoked; Agents never fetch raw user data directly.
- Every output passes through the Safety & Moderation Service before it is returned or persisted.
- Every response that influences a user decision includes an explanation, produced alongside the output rather than after the fact.

---

# 17. Event Flow

AI Agents remain aware of relevant platform activity through events rather than direct calls, consistent with the Event-Driven Awareness principle in Section 7.

```mermaid
flowchart LR
    A["Profile Updated"] --> Bus["Event Bus"]
    B["Resume Generated"] --> Bus
    C["Job Application Tracked"] --> Bus
    D["Interview Completed"] --> Bus
    Bus --> Memory["Career Memory"]
    Bus --> Coach["AI Career Coach"]
    Bus --> JobRec["Job Recommendation Engine"]
    Memory --> Update["Memory Updated Event"] --> Bus
```

When a relevant event occurs elsewhere in CareerOS — a profile change, a completed interview, a tracked application — it is published to the Event Bus. Career Memory subscribes to these events to keep long-term memory current, and other Agents subscribe to Career Memory's own "Memory Updated" event to stay informed without needing to poll or query memory directly.

---

# 18. Context Management

Context Management follows the Context Window definition in FOUNDATION-010 (Glossary): the information provided to an AI model during a single interaction, kept as relevant and minimal as possible.

The Context Manager is responsible for:

- Selecting relevant Master Career Profile fields for the current task.
- Selecting relevant Career Memory records, prioritized by recency and relevance to the request.
- Including request-specific input (e.g. a job description, a conversation turn).
- Excluding information that is not relevant to the current task, to control cost, latency, and noise.

No AI Agent assembles its own context independently. This ensures that context rules — including privacy filtering — are enforced consistently across every Agent.

---

# 19. AI Decision Flow

For requests that produce a recommendation or piece of advice, the AI subsystem follows a consistent decision flow so that every output remains explainable.

```mermaid
flowchart TD
    Start["Request received"] --> Gather["Gather context: Profile + Career Memory"]
    Gather --> Reason["Agent reasons over context"]
    Reason --> Generate["Generate candidate output"]
    Generate --> Check["Safety & Moderation check"]
    Check -->|Fails| Reject["Reject / regenerate"]
    Check -->|Passes| Explain["Attach explanation"]
    Explain --> Deliver["Deliver to user"]
    Deliver --> Feedback["Capture user feedback"]
    Feedback --> Memory["Feed back into Career Memory"]
```

This flow applies to the AI Career Coach's advice, the Job Recommendation Engine's rankings, and any future recommendation-producing Agent. User feedback is always captured and fed back into Career Memory, so the user's response to a recommendation becomes part of the context for future recommendations.

---

# 20. Security Considerations

- All AI requests must be authenticated and authorized before reaching the Agent Orchestrator, per FOUNDATION-010.
- Agents may only access data belonging to the authenticated user; cross-user access is prohibited at the Context Manager level.
- Prompts and model inputs must be constructed to resist prompt injection from user-supplied content (e.g. job descriptions, uploaded documents).
- The AI Interaction Log must carry the same access controls as other sensitive user data.
- Shared AI Services must enforce Least Privilege when accessing the Master Career Profile and Career Memory.

---

# 21. Privacy Considerations

- Career Memory and the Master Career Profile are treated as highly sensitive, per FDN-005.
- The Context Manager applies data minimization: only context relevant to the current task is assembled.
- AI-generated content must remain clearly distinguishable from user-verified data.
- Users must retain the ability to view, correct, and remove Career Memory records, with the mechanism defined in PRD-009.
- AI Agents must not use one user's data to influence outputs generated for another user.

---

# 22. AI Safety Principles

The AI subsystem inherits the AI boundaries defined in FOUNDATION-007 (Non Goals):

- No Agent fabricates qualifications, experience, or achievements on behalf of the user.
- No Agent takes irreversible action (e.g. submitting a job application) without explicit confirmation.
- No Agent modifies user-authored data without explicit user approval.
- Every recommendation is presented as a suggestion, never a mandatory action.
- Safety & Moderation is a mandatory lifecycle step and cannot be bypassed by an individual Agent.

---

# 23. Scalability Strategy

- Agents are stateless at execution time; durable state lives in the Career Memory Store and Master Career Profile, allowing horizontal scaling.
- The Orchestrator and Shared AI Services scale independently, consistent with the Service boundaries in ADR-000.
- The Model Gateway abstracts model providers, allowing model changes without redesigning Agents.
- New Agents register with the Orchestrator without modifying existing ones, per the Extensibility principle.
- Event-driven communication lets subscribers scale independently of event producers.

---

# 24. Reliability & Fault Tolerance

- The Orchestrator degrades gracefully if a downstream Agent or Shared AI Service is unavailable, rather than failing the whole request.
- The Model Gateway supports retries and fallback handling for transient model failures.
- Failures must never corrupt the Master Career Profile or Career Memory Store; writes commit only after validation succeeds.
- Partial failures (e.g. output without an explanation) are surfaced transparently rather than silently discarded, per FDN-005.

---

# 25. Observability & Telemetry

- The Telemetry Service captures the AI Performance Metrics defined in FOUNDATION-009, including recommendation relevance, context awareness, and hallucination reduction.
- Every AI request is recorded in the AI Interaction Log for debugging, safety review, and explainability audits.
- Explanations from Section 19 are logged alongside the recommendation they support.
- Observability data feeds engineering monitoring and product success measurement without exposing more personal data than monitoring requires.

---

# 26. Future Expansion

Consistent with FOUNDATION-006, the architecture is designed to grow without structural rework:

- Additional Agents (e.g. Resume Agent, Interview Agent, Learning Agent, Research Agent) register with the Orchestrator following the Section 16 lifecycle.
- Additional Shared AI Services can be introduced as new cross-cutting needs emerge (e.g. multilingual support, agent-to-agent negotiation).
- Multi-agent collaboration can be layered onto the existing Orchestrator without changing individual Agent boundaries.
- External integrations (LinkedIn, GitHub, learning platforms) enter through the Context Manager and Event Bus, not direct Agent-to-external coupling.

Any expansion is evaluated against the Architectural Principles in Section 7 before implementation.

---

# 27. Related Documents

- FDN-002 — Vision Statement
- FDN-003 — Product Principles
- FDN-004 — Mission Statement
- FDN-005 — Core Values
- FDN-006 — Product Scope
- FDN-007 — Non Goals
- FDN-010 — Glossary
- PRD-000 — Product Overview
- PRD-004 — AI Resume Builder
- PRD-005 — Job Application Manager
- PRD-008 — AI Career Coach
- PRD-009 — Career Memory
- PRD-010 — Job Recommendation Engine
- ADR-000 — Repository Structure

---

# 28. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-08 | Initial AI-001 Intelligence Architecture |

---

# 29. Approval

This document defines the master architecture for the CareerOS AI subsystem.

PRD-008, PRD-009, PRD-010, and every future AI-related PRD or SRS must remain consistent with the responsibilities, boundaries, terminology, and communication patterns defined here.

Any change that materially affects the architecture defined in this document requires architectural review and, where applicable, a corresponding Architecture Decision Record.
