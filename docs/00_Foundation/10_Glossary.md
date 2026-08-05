# Glossary

| Field | Value |
|-------|-------|
| **Document ID** | FOUNDATION-010 |
| **Title** | CareerOS Glossary |
| **Status** | Approved |
| **Version** | 1.0 |
| **Owner** | Founder |
| **Reviewers** | Principal Software Architect |
| **Last Updated** | 2026-08-06 |

---

# 1. Purpose

This glossary establishes the official terminology used throughout the CareerOS project.

Every Product Requirement Document (PRD), Software Requirement Specification (SRS), Architecture Decision Record (ADR), API Specification, Database Design, AI Specification, Testing Plan, and Implementation Guide must use the terminology defined in this document.

This glossary serves as the single source of truth for project vocabulary.

---

# 2. General Terms

## CareerOS

An AI-powered Career Operating System that assists users throughout their professional journey by combining intelligent automation, career knowledge, long-term memory, analytics, and personalized recommendations.

---

## User

Any individual using CareerOS to manage, improve, or advance their professional career.

---

## Career Profile

The structured representation of a user's professional identity.

It includes:

- Personal Information
- Education
- Experience
- Skills
- Projects
- Certifications
- Achievements
- Career Goals

---

## Master Career Profile

The authoritative source of all career-related information maintained by CareerOS.

All resumes, cover letters, interview preparation, recommendations, and analytics are generated from the Master Career Profile.

---

# 3. AI Terms

## AI Agent

A specialized AI component responsible for a specific domain or task.

Examples include:

- Resume Agent
- Interview Agent
- Career Advisor Agent
- Learning Agent
- Job Intelligence Agent
- Research Agent

---

## Agent Orchestrator

The component responsible for coordinating communication and collaboration between multiple AI agents.

---

## Prompt

Structured instructions provided to an AI model to perform a specific task.

Prompts are treated as reusable engineering assets and are stored within shared packages.

---

## Context Window

The information provided to an AI model during a single interaction.

CareerOS should maximize relevant context while minimizing unnecessary information.

---

## Explainability

The ability of the platform to communicate why an AI recommendation or decision was generated.

---

# 4. Career Intelligence Terms

## Resume Intelligence

The collection of AI capabilities responsible for creating, optimizing, analyzing, and tailoring resumes.

---

## Cover Letter Intelligence

AI functionality responsible for generating personalized cover letters aligned with user profiles and job descriptions.

---

## Job Intelligence

AI capabilities related to discovering, evaluating, tracking, prioritizing, and recommending employment opportunities.

---

## Interview Intelligence

AI capabilities that support interview preparation through question generation, mock interviews, evaluation, and personalized feedback.

---

## Career Memory

The long-term structured memory maintained by CareerOS.

Career Memory enables AI agents to personalize recommendations based on historical interactions and professional growth.

---

## Knowledge Graph

A structured network representing relationships between users, skills, jobs, companies, projects, technologies, certifications, learning resources, and career objectives.

---

# 5. Engineering Terms

## Monorepo

A single repository containing all applications, services, shared packages, infrastructure, documentation, and tooling.

---

## Service

An independently maintainable backend capability responsible for a specific business function.

Examples:

- Authentication
- AI
- Memory
- Analytics
- Automation

---

## Package

Reusable code or assets shared across multiple applications and services.

Examples:

- UI Components
- Shared Types
- SDK
- Prompts
- Configuration

---

## Infrastructure

Resources responsible for deployment and operations, including Docker, Kubernetes, Terraform, GitHub Actions, monitoring, and cloud configuration.

---

# 6. Documentation Terms

## Foundation Document

A document that establishes the long-term strategic direction and governance of CareerOS.

---

## PRD

Product Requirements Document.

Defines product features, user stories, acceptance criteria, and business requirements.

---

## SRS

Software Requirements Specification.

Defines technical requirements necessary to implement approved PRDs.

---

## ADR

Architecture Decision Record.

Documents significant architectural decisions and their rationale.

---

## RFC

Request for Comments.

A proposal under discussion that has not yet become an official architectural decision.

---

# 7. User Experience Terms

## Personalization

The process of adapting recommendations, workflows, and AI behavior to an individual user's profile and history.

---

## User Journey

The complete sequence of interactions a user experiences while achieving a specific objective.

---

## Workflow

A sequence of related tasks performed by the user or automated by CareerOS.

---

# 8. Security Terms

## Authentication

The process of verifying a user's identity.

---

## Authorization

The process of determining what an authenticated user is allowed to access.

---

## Least Privilege

A security principle that grants only the minimum permissions necessary to perform a task.

---

# 9. Governance Terms

## Product Scope

The officially approved boundaries defining what CareerOS includes and excludes.

---

## Non Goals

Capabilities intentionally excluded from CareerOS to maintain focus and prevent uncontrolled scope expansion.

---

## Success Metrics

Objective measurements used to evaluate product quality, engineering performance, AI effectiveness, user satisfaction, and business outcomes.

---

# 10. Decision Summary

This glossary establishes a shared vocabulary for CareerOS.

Using consistent terminology improves communication, reduces ambiguity, strengthens documentation quality, and ensures alignment across product, engineering, AI, architecture, testing, and implementation.

Future documents should reference this glossary whenever introducing or using project terminology.

---

# 11. Related Documents

- 01_Documentation_Structure.md
- 02_Vision.md
- 03_Product_Principles.md
- 04_Mission.md
- 05_Core_Values.md
- 06_Product_Scope.md
- 07_Non_Goals.md
- 08_User_Personas.md
- 09_Success_Metrics.md