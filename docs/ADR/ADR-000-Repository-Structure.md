# ADR-000: Repository Structure

| Field | Value |
|-------|-------|
| **ADR ID** | ADR-000 |
| **Title** | CareerOS Repository Structure |
| **Status** | Accepted |
| **Date** | 2026-08-06 |
| **Authors** | CareerOS Architecture Team |
| **Approvers** | Founder, Principal Software Architect |
| **Supersedes** | None |
| **Superseded By** | None |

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