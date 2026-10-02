<p align="center">
  <img src="docs/assets/careeros-hero.svg" width="100%" alt="CareerOS — Your career, held in one orbit. An orbit system where each ring is a pipeline stage.">
</p>

<h1 align="center">CareerOS</h1>

<p align="center">
  <b>Your career, held in one orbit.</b><br>
  A career operating system: one record of who you are, roles scored against it with the reasons why,<br>
  applications sent to exactly the role you chose, interview practice, and a clear next step — all connected.
</p>

<p align="center">
  <a href="LICENSE"><img src="docs/assets/badges/license.svg" alt="License: MIT"></a>
  <img src="docs/assets/badges/typescript.svg" alt="Language: TypeScript">
  <img src="docs/assets/badges/react.svg" alt="UI: React 19">
  <img src="docs/assets/badges/three.svg" alt="3D: three.js and React Three Fiber">
  <img src="docs/assets/badges/vite.svg" alt="Build: Vite 8">
  <img src="docs/assets/badges/express.svg" alt="API: Express 5">
  <img src="docs/assets/badges/sqlite.svg" alt="Data: SQLite">
  <img src="docs/assets/badges/vitest.svg" alt="Tests: Vitest">
</p>

<p align="center">
  <a href="#the-careeros-loop">The loop</a> ·
  <a href="#how-careeros-works">How it works</a> ·
  <a href="#product-interface">Interface</a> ·
  <a href="#features">Features</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#api">API</a> ·
  <a href="#testing">Testing</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="docs/">Specifications</a>
</p>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Why CareerOS

A job search usually lives in a dozen places: a resume file, job boards, a spreadsheet of applications, the same form questions answered again and again, interview notes, half-remembered goals. None of them know about each other.

CareerOS keeps one career record and builds everything on it:

- **Your profile is the source of truth.** Your resume fills it — but only with what you review and keep.
- **Every role is scored against it** with a deterministic matcher, and every recommendation says *why* and *what's missing*.
- **Applying reuses what CareerOS already knows** — profile fields and answers you chose to remember — and applies to exactly the posting you picked.
- **The pipeline, interview practice and analytics** all read from the same record, so Control can tell you the single most useful thing to do next.

No number on screen is invented. Scores come from the matcher, readiness is a count of named checks, and rates come from your own outcomes.

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## The CareerOS loop

<p align="center">
  <img src="docs/assets/careeros-loop.svg" width="100%" alt="The CareerOS loop: Profile, Resume, Recommendations, Easy Apply, Applications, Interviews, Insights and Memory around one career record, with seven agents in the centre.">
</p>

```mermaid
flowchart TB
    subgraph U["1 · Understand"]
        direction LR
        R["Resume<br/>upload · review"] --> P["Profile<br/>source of truth"] --> I["Readiness &amp;<br/>career direction"]
    end
    subgraph D["2 · Decide"]
        direction LR
        M["Job matching<br/>job-matching-v2"] --> Rec["Recommendations<br/>with reasons"]
    end
    subgraph A["3 · Act"]
        direction LR
        E["Easy Apply"] --> Ap["Applications<br/>pipeline"] --> IP["Interview<br/>preparation"]
    end
    subgraph L["4 · Learn"]
        direction LR
        In["Insights"] --> Mem["Career memory &amp; saved answers<br/>feed back into the profile"]
    end
    U --> D --> A --> L
    Ag(["7 agents · propose, you approve"]) -.-> D
```

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## How CareerOS works

<table>
  <tr>
    <td width="50%" valign="top">
      <sub><code>01</code> · <code>/app/welcome</code></sub><br>
      <b>Start with your resume</b><br>
      Upload a PDF, Word (.docx) or text file. CareerOS reads it deterministically — name, contact, links, roles, education, skills, projects.
    </td>
    <td width="50%" valign="top">
      <sub><code>02</code> · <code>/app/profile/resume/:id</code></sub><br>
      <b>Review what it read</b><br>
      Every value shows the resume line it came from. Keep, correct or untick — nothing reaches your profile until you save.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <sub><code>03</code> · <code>/app/welcome</code></sub><br>
      <b>Fill only the gaps</b><br>
      Onboarding asks just for what the profile still lacks — target roles, work mode, phone — and never asks again.
    </td>
    <td valign="top">
      <sub><code>04</code> · <code>/app/recommendations</code></sub><br>
      <b>See roles that fit, and why</b><br>
      Every active posting is scored against your profile and sorted into high alignment, good fit, stretch and skill-building.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <sub><code>05</code> · <code>/app/jobs/:jobId/apply</code></sub><br>
      <b>Easy Apply</b><br>
      Known answers are filled in, only the unknown ones are asked, sensitive ones are confirmed by you — then it applies to that exact posting.
    </td>
    <td valign="top">
      <sub><code>06</code> · <code>/app/applications</code></sub><br>
      <b>Track every application</b><br>
      A ten-stage pipeline with enforced transitions, deadlines, follow-ups, activities and the record of exactly what was sent.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <sub><code>07</code> · <code>/app/interviews</code></sub><br>
      <b>Prepare for interviews</b><br>
      A plan built from the posting and your own experience, practice with a structure check, and timed mock interviews.
    </td>
    <td valign="top">
      <sub><code>08</code> · <code>/app</code> · <code>/app/analytics</code></sub><br>
      <b>Act on what's next</b><br>
      Control ranks next best actions from real state; agents report what they found; analytics show rates from your own outcomes.
    </td>
  </tr>
</table>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Product interface

Real screens from the running app, captured with [`docs/assets/tools/capture-screenshots.mjs`](docs/assets/tools/capture-screenshots.mjs) for a fictional user against the development job catalog (fictional companies).

<table>
  <tr>
    <td colspan="2"><img src="docs/assets/screenshots/landing.webp" width="100%" alt="Landing page: 'Your career, held in one orbit.' beside a 3D orbit and a 13-chapter index"><br><sub><b>Landing</b> — a scroll-driven 3D journey through 13 chapters, each with an honest status tag.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/control.webp" width="100%" alt="Control: greeting, status line, readouts and the next best action"><br><sub><b>Control</b> — what needs you now, the next best action, and what the agents are doing.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/recommendations.webp" width="100%" alt="Recommendations: three scored role cards with reasons and gaps"><br><sub><b>Recommendations</b> — deterministic scores, the reasons behind them, and what's missing.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/resume-review.webp" width="100%" alt="Resume review: extracted fields with the resume line each came from"><br><sub><b>Resume review</b> — every extracted value with its source line; you decide what's saved.</sub></td>
    <td><img src="docs/assets/screenshots/easy-apply.webp" width="100%" alt="Easy Apply final review with a stepper and the exact posting being applied to"><br><sub><b>Easy Apply</b> — final review of everything that will be sent, to exactly this posting.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/applications.webp" width="100%" alt="Applications pipeline with stage counts and application rows"><br><sub><b>Applications</b> — pipeline stages as filters, with each row's next action and resume.</sub></td>
    <td><img src="docs/assets/screenshots/interview-practice.webp" width="100%" alt="Interview practice: an answer with its structure check and a 1-5 confidence rating"><br><sub><b>Interview practice</b> — a rule-based structure check, then your own confidence rating.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/agents.webp" width="100%" alt="Agent proposals with why, what approving does, and what's still needed"><br><sub><b>Agents</b> — proposals explain why, what approving does, and what's still needed.</sub></td>
    <td><img src="docs/assets/screenshots/job-universe.webp" width="100%" alt="Job universe: postings as stars coloured by fit"><br><sub><b>Job universe</b> — every posting a star, coloured by how well it fits your profile.</sub></td>
  </tr>
</table>

<details>
<summary><b>More screens</b> — onboarding, job match, interview plan, memory, profile, analytics, mobile</summary>
<br>
<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/onboarding.webp" width="100%" alt="Onboarding: start with your resume"><br><sub><b>Onboarding</b> — resume first; nothing saved without review.</sub></td>
    <td width="50%"><img src="docs/assets/screenshots/job-match.webp" width="100%" alt="Job match: score dial, met requirements, gaps and the questions the application asks"><br><sub><b>Job match</b> — met requirements, gaps, and the questions this application asks.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/interview-plan.webp" width="100%" alt="Interview plan: topic cards with sources and progress"><br><sub><b>Interview plan</b> — topics from the posting, your profile and the interview type.</sub></td>
    <td><img src="docs/assets/screenshots/memory.webp" width="100%" alt="Memory: what CareerOS remembers, with source, date and visibility"><br><sub><b>Memory</b> — what CareerOS remembers, where it came from, and who may use it.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screenshots/profile.webp" width="100%" alt="Profile: skills row, resume panel and readiness checklist"><br><sub><b>Profile</b> — the source of truth, with readiness as named checks.</sub></td>
    <td><img src="docs/assets/screenshots/analytics.webp" width="100%" alt="Analytics: rates, funnel and stages"><br><sub><b>Analytics</b> — rates from submitted applications only, never predictions.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/screenshots/mobile-control.webp" width="260" alt="Control on a phone"><br><sub><b>Control</b> on a phone</sub></td>
    <td align="center"><img src="docs/assets/screenshots/mobile-interview.webp" width="260" alt="Interview preparation on a phone"><br><sub><b>Interview prep</b> on a phone</sub></td>
  </tr>
</table>
</details>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Features

<table>
  <tr>
    <td width="33%" valign="top"><b><a href="#control--next-best-actions">Control</a></b><br><sub>Next best actions ranked from real state, a live status line, readouts and agent activity.</sub></td>
    <td width="33%" valign="top"><b><a href="#resume-intelligence">Resume intelligence</a></b><br><sub>PDF, .docx and text read deterministically, every value traceable to its source line.</sub></td>
    <td width="33%" valign="top"><b><a href="#profile--readiness">Profile &amp; readiness</a></b><br><sub>The single source of truth, with readiness as named checks — no invented percentages.</sub></td>
  </tr>
  <tr>
    <td valign="top"><b><a href="#job-matching">Job matching</a></b><br><sub>A deterministic, versioned matcher with skill aliases and full provenance.</sub></td>
    <td valign="top"><b><a href="#recommendations">Recommendations</a></b><br><sub>Sections, reasons, gaps, your strongest direction and the skills that open most roles.</sub></td>
    <td valign="top"><b><a href="#easy-apply">Easy Apply</a></b><br><sub>Idempotent, transactional, and bound to the exact posting you chose.</sub></td>
  </tr>
  <tr>
    <td valign="top"><b><a href="#career-memory--saved-answers">Career memory</a></b><br><sub>Dated facts with provenance and visibility, plus answers reused only for the same question.</sub></td>
    <td valign="top"><b><a href="#application-tracking">Application tracking</a></b><br><sub>Ten stages, enforced transitions, deadlines, activities and an append-only history.</sub></td>
    <td valign="top"><b><a href="#interview-preparation">Interview preparation</a></b><br><sub>Plans from real context, practice with a structure check, timed simulated mocks.</sub></td>
  </tr>
  <tr>
    <td valign="top"><b><a href="#agents">Agents</a></b><br><sub>Seven deterministic agents with real run states and approvals for anything that changes your pipeline.</sub></td>
    <td valign="top"><b><a href="#insights">Insights</a></b><br><sub>Response, interview and offer rates, funnel, stages and monthly activity from your own history.</sub></td>
    <td valign="top"><b><a href="#experience-layer">Experience layer</a></b><br><sub>3D scenes, inertial scroll, view transitions and a custom cursor — all with accessible fallbacks.</sub></td>
  </tr>
</table>

### Control & next best actions

The landing route after sign-in (`/app`). A status line built from real counts, readouts from the application analytics, the **next best action** as a hero card, the rest of the ranked list, what each agent last did, recommended roles, the pipeline orbit, readiness, deadlines, interviews and recent activity.

<details>
<summary>How next best actions are chosen</summary>

Rules over your real state (`backend/src/services/nextActions`), each with the fact that triggered it, a call to action and a link — ranked by urgency:

| Kind | Triggered by |
|---|---|
| `DEADLINE_OVERDUE` · `DEADLINE_SOON` | An open deadline that has passed, or is due within 3 days |
| `OFFER_DECISION` | An application at the offer stage |
| `INTERVIEW_SOON` · `INTERVIEW_PREP` | An interview within 3 days, or an interview-stage application with (or without) a preparation plan |
| `UPLOAD_RESUME` · `REVIEW_RESUME` | No resume yet, or one that hasn't been reviewed |
| `FOLLOW_UP` | An applied application with no recorded activity for 10 days |
| `FINISH_APPLICATION` | A saved or in-progress application for a catalog posting |
| `APPLY_TOP_MATCH` | The best high-alignment role you haven't acted on |
| `COMPLETE_PROFILE` | The most useful missing profile or application check |
| `BUILD_SKILL` | The required skill you're missing most often across roles you otherwise fit |

</details>

### Resume intelligence

<details>
<summary>Upload, extraction, review and reuse</summary>

- **Upload** — `POST /api/v1/resumes` with the file as the body. The type is decided from the bytes, not the name: PDF, Word `.docx` (zip with `word/document.xml`) or UTF-8 text; legacy `.doc`, HTML and anything else are refused. Up to 5 MB and 20 resumes per user; the same file twice is detected by SHA-256.
- **Extraction** — PDF text via `unpdf`, `.docx` through a small built-in zip reader, then a deterministic parser (`resume-parser-v1`) for name, headline, email, phone, location, LinkedIn/GitHub/portfolio, summary, roles with dates, education, skills (a fixed vocabulary plus the Skills section), projects, certifications and achievements. Years of experience are derived from date ranges, with overlaps merged.
- **Evidence** — every extracted value carries the resume line it came from; ambiguous role/employer splits are flagged with a one-click swap.
- **Review & apply** — `POST /api/v1/resumes/:id/apply-to-profile` writes only what you kept. Single values replace; lists only gain entries that aren't there yet.
- **Management** — primary resume, rename, download the original, delete (the stored file is erased), and *used in N applications*.

</details>

### Profile & readiness

<details>
<summary>The source of truth, and two readiness checklists</summary>

The profile holds identity, contact (email, phone), location, links (LinkedIn, GitHub, portfolio, website), summary, current role, years of experience, skills, interests, experience, education, projects, certifications, achievements, career goals and preferences (target roles, preferred locations, work mode, salary expectation, relocation). Recommendations are scored live from it, so a profile change shows up immediately.

Readiness is a list of named checks — the score is checks met ÷ checks, shown as lit segments:

| Career understanding (10 checks) | Ready to apply (7 checks) |
|---|---|
| Resume uploaded and reviewed · Current role or headline · Professional summary · At least 5 skills · Experience or education · Years of experience · Target roles · Where and how you want to work · Projects or achievements · A professional link | Your name · Contact email · Phone number · Your location · A primary resume · LinkedIn or portfolio link · Common questions answered |

**Onboarding** (`/app/welcome`) starts with the resume, sends you through review, then asks only the essentials the profile still lacks. Once answered — or deliberately skipped — it never asks again.

</details>

### Job matching

<details>
<summary>How a match score is computed</summary>

`computeMatch` in `backend/src/services/matching` is pure and deterministic — the same inputs always give the same score:

| Component | Weight | Basis |
|---|---|---|
| Skills | 55% | Required-skill coverage (70%) and preferred-skill coverage (30%); aliases such as *Postgres → PostgreSQL* and *K8s → Kubernetes* are normalised |
| Experience | 20% | Your years against the posting's minimum |
| Role | 15% | Whether the title matches a target role from your profile (or memory you shared for matching) |
| Location | 10% | Remote, a preferred location, or a mismatch with a remote-only preference |

Each stored match records the algorithm version (`job-matching-v2`), the profile and job versions it used, the requirements met and missing, risks, a recommendation band and a confidence level.

</details>

### Recommendations

<details>
<summary>Sections, reasons, direction and gaps</summary>

`GET /api/v1/recommendations` scores every active posting live and returns:

- **Sections** — *High alignment* (score ≥ 75, no required skill missing), *Good fit* (≥ 60, at most one missing), *Stretch* (≥ 45, at least half of the requirements met), *Skill-building* (roles whose gap is one of your most common missing skills, or a stated interest), *Saved* and *Already applied*.
- **Reasons and gaps** — derived from the same comparison as the score: required skills you have, target-role alignment, bonus skills, experience against the minimum, location; missing skills, years below the minimum, on-site versus remote. Entry-level postings are flagged for experienced profiles rather than ranked as top fits.
- **Strongest direction** — the role family your best-aligned roles concentrate in, with the evidence.
- **Skill gaps** — the missing required skills that would open the most roles you otherwise fit.

The job catalog (`/app/jobs`) shows the same scores on a 3D job universe and a searchable list.

</details>

### Easy Apply

<details>
<summary>Exactly that role — and no success screen until it's saved</summary>

- **Prepare** (`GET /api/v1/jobs/:jobId/apply`) — applicant details from the profile, your resumes, and every question the posting asks marked *known* (from the profile or a saved answer), *to confirm* (sensitive) or *missing*.
- **Ask only what's unknown**, then a **final review** of everything that will be sent.
- **Sensitive answers** — work authorisation, sponsorship, salary and demographic questions — must be confirmed on every application, and are only remembered if you ask.
- **Submit** (`POST /api/v1/jobs/:jobId/apply`) — validated against the posting in the URL; the application, its status change and a snapshot of what was sent are written in **one transaction**. An idempotency key makes retries return the original result; a second application to the same role is refused; a saved application for that role is completed instead of duplicated.
- **Delivery** — postings in the CareerOS catalog receive the application directly; the development catalog says plainly that no real employer receives it.

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant UI as Easy Apply (web)
    participant API as POST /api/v1/jobs/:jobId/apply
    participant DB as SQLite
    You->>UI: Review every answer, confirm sensitive ones
    UI->>API: resumeId, answers, confirmedSensitive, idempotencyKey
    API->>API: Posting active? Not already applied? Required answered? Sensitive confirmed?
    alt Any check fails
        API-->>UI: 409 or 422 with details, nothing written
        UI-->>You: Answers kept, the problem highlighted
    else All checks pass
        API->>DB: One transaction: application, status change, submission snapshot
        DB-->>API: Committed
        API-->>UI: 201 with application and snapshot
        UI-->>You: Confirmation, shown only after the commit
    end
```

</details>

### Career memory & saved answers

<details>
<summary>What CareerOS remembers, and how answers are reused</summary>

- **Memory** (`/app/memory`) — small dated facts in categories (goals, job preferences, interests, decisions…), each with its source, date and visibility — *private*, or switched on for *use for matching*. Matching only reads goals, target roles and interests you made available to it. Editing keeps the previous version as superseded history.
- **What CareerOS remembers** — a summary of what the profile and resume contribute, each linked to where you change it.
- **Saved answers** — answers to standard application questions, reused only for the *same* question key: work authorisation for the EU is never reused for the UK, and employer-specific questions ("Why us?") are never reused. You can pre-answer common questions, edit or forget any of them.

</details>

### Application tracking

<details>
<summary>The pipeline and its rules</summary>

Ten statuses with transitions enforced by the backend; every change is recorded in an append-only history with its source and actor. Applications also hold contacts, tags, notes, documents (including which resume was sent), activities (recruiter contact, screens, assessments, interviews, offers…) and deadlines (submission, assessment, interview, offer response, follow-up) whose overdue state comes from the clock.

```mermaid
stateDiagram-v2
    direction LR
    state "Saved" as PLANNED
    state "Preparing" as DRAFT
    state "Applied" as APPLIED
    state "Assessment" as SCREENING
    state "Interview" as INTERVIEWING
    state "Offer" as OFFER
    state "Accepted" as ACCEPTED
    state "Rejected" as REJECTED
    [*] --> PLANNED
    PLANNED --> DRAFT
    DRAFT --> PLANNED
    PLANNED --> APPLIED
    DRAFT --> APPLIED
    APPLIED --> SCREENING
    APPLIED --> INTERVIEWING
    SCREENING --> INTERVIEWING
    APPLIED --> OFFER
    SCREENING --> OFFER
    INTERVIEWING --> OFFER
    OFFER --> ACCEPTED
    APPLIED --> REJECTED
    SCREENING --> REJECTED
    INTERVIEWING --> REJECTED
    OFFER --> REJECTED
```

Any live application can also be **Withdrawn**, and any application **Archived**; archiving restores only to the stage it came from.

</details>

### Interview preparation

<details>
<summary>Plans, practice and mock interviews</summary>

- **Plan** — created from an application (its posting's required skills and its interview date) or entered by hand. Topics come from the posting's skills (flagging ones missing from your profile as gaps), your real roles, projects and achievements, the company, and the interview type (behavioural, technical, coding, system design, screening, managerial or mixed). Every topic and question is labelled with its source.
- **Practice** — write the answer you'd give out loud, with a timer and word count. A rule-based structure check reports length, STAR structure, a measurable result, *I* versus *we*, naming the skill and trade-offs, complexity and edge cases, or system-design coverage — and says it cannot judge whether an answer is correct. You then rate your confidence from 1 to 5.
- **Mock interviews** — 3–8 questions, least-practised first and spread across topics, each against a countdown; always labelled *simulated — no employer involved*.
- **Readiness** — named checks: every topic practised, questions answered, three complete STAR stories, confidence on most answers, skill gaps addressed, a full mock, and the date set.

</details>

### Agents

<details>
<summary>Seven deterministic agents, with approvals</summary>

Agents run real, recorded work over your data — no AI model is connected, and none is simulated. States are *Ready*, *Running*, *Completed*, *Failed* and *Needs approval*. Agents whose work only reads and computes run automatically when you open Control (at most every 30 minutes) or when you press *Run now*.

| Agent | What it does |
|---|---|
| Resume | Reports what was read from your primary resume and what still needs review |
| Profile | Checks career-understanding and application readiness |
| Job discovery | Scans the CareerOS catalog for postings added since its last run |
| Matching | Scores every active posting against your profile |
| Skill gap | Finds the required skills you're missing most often |
| Career strategy | Names the role family you align with best, with evidence |
| Application | Prepares your best-aligned roles and **proposes** saving them — each proposal shows why, what approving does, and what's still needed to apply |

Approving a proposal saves the role to your pipeline; declining records the decision and it isn't proposed again. Submitting an application always stays with you, in Easy Apply.

</details>

### Insights

<details>
<summary>Analytics from your own history</summary>

`/app/analytics` shows applications, active applications, and **response, interview and offer rates** calculated with submitted applications as the base; a funnel (submitted → response → interviewed → offer → accepted); applications by stage; applications tracked per month over the last six months; and outcomes (accepted, rejected, withdrawn, archived). Every activity in CareerOS is also listed in an **activity trail** built from the audit log.

</details>

### Experience layer

<details>
<summary>3D, motion and accessibility</summary>

- **Landing** — a pinned 3D stage behind 13 chapters (*Career → Education → Experience → Skills → Projects → Career memory → Job universe → Job matching → AI agent → Applications → Interviews → Analytics → Future*), a horizontal track for the record chapters, and a chapter index — each chapter tagged *Live*, *Partial* or *Next*.
- **3D where position carries meaning** — the pipeline orbit (each application is a body on the ring for its stage), the job universe (postings as stars coloured by fit) and the agent core, a GLB model generated from source by `npm run models`. Scenes are lazy-loaded and fall back to static SVG under reduced motion, data saver, without WebGL, or on low-end devices; mid-range devices get lighter scenes.
- **Motion** — inertial scrolling (Lenis), view transitions that open from the point you clicked, word-by-word headlines, magnetic buttons, a custom cursor that names the action, a pointer spotlight on cards, and a skills row that drifts slowly and pauses on hover, focus, drag or the *Pause* control.
- **Accessibility** — a skip link, focus moved to each page's heading on navigation, keyboard-operable controls, 44 px touch targets, and `prefers-reduced-motion` honoured throughout.

</details>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Architecture

<p align="center">
  <img src="docs/assets/careeros-architecture.svg" width="100%" alt="CareerOS architecture: web client, HTTP API, application, domain and services, repositories and SQLite, beside sixteen backend modules.">
</p>

```mermaid
flowchart TD
    B["Browser<br/>React 19 single-page app"] -->|"/api/v1 · one origin via the Vite proxy in development"| X["Express 5"]
    X --> MW["Auth middleware<br/>JWT · revocation · rate limits"]
    MW --> C["Controllers<br/>backend/src/api"]
    C --> U["Use cases<br/>backend/src/application"]
    U --> S["Pure services<br/>matching · recommendations · readiness<br/>next actions · resume parsing · interview plans"]
    U --> R["Repository interfaces<br/>backend/src/repositories"]
    U --> AU["Audit events"]
    R --> DB[("SQLite<br/>better-sqlite3")]
    AU --> DB
```

<details>
<summary>Engineering notes</summary>

- **Vertical slices** — each module goes domain types → repository interface → SQLite repository → pure services → use cases (with an injected clock and id generator) → controller and routes → unit and HTTP tests.
- **Ownership** — modules read each other through interfaces, never each other's tables; the profile is authoritative for professional data and the Job Application Manager for application lifecycle.
- **Isolation** — every query is scoped to the authenticated user; another user's resource returns the same 404 as a missing one.
- **Integrity** — version-guarded updates return 409 on conflict; multi-row writes (Easy Apply, resume upload, interview plans) run in one transaction.
- **Sessions** — access token in memory only; refresh token in an HttpOnly, SameSite=Strict cookie scoped to the auth routes and honoured only with the web client header; rotation with reuse detection revokes the whole token family; password changes revoke every session; failed sign-ins lock an account after 5 attempts.
- **Audit** — security and data events are recorded with ids and field names, never note text, answers or contact details.

</details>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Tech stack

| Layer | Technologies (from `package.json`) |
|---|---|
| **Frontend** | React 19 · React Router 8 · TanStack Query 5 · three.js 0.186 + React Three Fiber 9 · Motion 13 · Lenis 1 · Fontsource (Instrument Serif, Geist, Geist Mono) |
| **Backend** | Node.js · Express 5 · TypeScript 7 · jsonwebtoken 9 · bcryptjs 3 · unpdf 1 (PDF text) |
| **Database** | SQLite through better-sqlite3 13 |
| **Testing** | Vitest 5 · Testing Library (React, user-event, jest-dom) · jsdom · Supertest |
| **Tooling** | Vite 8 · tsx · a model build script for the agent-core GLB · a screenshot capture script for this README |

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Project structure

<details>
<summary><b>Repository layout</b></summary>

```text
CareerOS/
├── backend/
│   ├── scripts/            seed-jobs.ts (development job catalog) · smoke.ts (real-HTTP smoke test)
│   ├── src/
│   │   ├── api/            Express routes, controllers, auth and rate-limit middleware, error handler
│   │   ├── application/    use cases per module: auth, profile, resumes, memory, matching,
│   │   │                   applications, apply, career, agents, interviews, dashboard, activity
│   │   ├── domain/         types per module
│   │   ├── services/       pure logic: matching, recommendations, readiness, next actions,
│   │   │                   resume parsing, application rules, interview plans and checks
│   │   ├── repositories/   interfaces and SQLite implementations (db.ts holds the schema)
│   │   ├── app.ts          composition root
│   │   └── server.ts       entry point
│   └── tests/              unit/ and integration/ (Supertest over the real app)
├── frontend/
│   ├── public/             favicon and models/agent-core.glb
│   ├── scripts/            build-models.mjs (generates the GLB)
│   ├── src/
│   │   ├── app/            route table and the app shell (grouped navigation)
│   │   ├── features/       one folder per area: landing, auth, onboarding, dashboard, profile,
│   │   │                   resumes, career-memory, recommendations, jobs, apply, applications,
│   │   │                   interviews, agent, analytics, insights
│   │   ├── components/     ui primitives, three/ (3D scenes), experience/ (scroll, cursor, motion)
│   │   ├── services/api/   the single HTTP client: tokens, refresh, uploads, errors
│   │   ├── styles/         design tokens and base styles
│   │   └── types/          the API's JSON contracts
│   └── DESIGN.md           design direction and rules
├── docs/                   product, requirements and architecture specifications; README assets
├── .github/                contributing guide, code of conduct, security policy
└── LICENSE
```

</details>

| Start here | Why |
|---|---|
| [`backend/src/app.ts`](backend/src/app.ts) | Wires every module: repositories, use cases, controllers and routes |
| [`backend/src/repositories/sqlite/db.ts`](backend/src/repositories/sqlite/db.ts) | The whole schema and its additive migrations |
| [`frontend/src/app/routes.tsx`](frontend/src/app/routes.tsx) | Every page, lazy-loaded behind the app shell |
| [`frontend/DESIGN.md`](frontend/DESIGN.md) | Visual language, motion rules and honesty rules |

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Getting started

**Requirements:** Node.js 22.12 or newer (the backend loads an ES-module PDF library from CommonJS; developed on Node 24) and npm.

```bash
# 1. Clone
git clone https://github.com/Kanishk3105/CareerOS.git
cd CareerOS

# 2. Install
cd backend && npm install
cd ../frontend && npm install

# 3. Seed the development job catalog (24 fictional postings) into a database file
cd ../backend
DB_PATH=./careeros.sqlite npm run seed:jobs

# 4. Start the API on http://localhost:4000
DB_PATH=./careeros.sqlite npm run dev

# 5. In a second terminal, start the web client on http://localhost:5173
cd frontend
npm run dev
```

Open **http://localhost:5173** and create an account. The dev server proxies `/api` and `/health` to the backend, so the browser talks to one origin.

<details>
<summary>Windows PowerShell</summary>

```powershell
cd backend
$env:DB_PATH = "./careeros.sqlite"; npm run seed:jobs
$env:DB_PATH = "./careeros.sqlite"; npm run dev
```

</details>

<details>
<summary>Configuration</summary>

| Variable | Used by | Default | Purpose |
|---|---|---|---|
| `PORT` | backend | `4000` | API port |
| `DB_PATH` | backend | `:memory:` | SQLite file; without it, data is lost on restart |
| `JWT_SECRET` | backend | a development value | Signing secret — **required** when `NODE_ENV=production` |
| `SECURE_COOKIES` | backend | on in production | Marks the refresh cookie `Secure` (HTTPS only) |
| `BCRYPT_COST_FACTOR` | backend | `12` | Password hashing cost |
| `ACCESS_TOKEN_TTL_SECONDS` · `REFRESH_TOKEN_TTL_SECONDS` | backend | 15 min · 7 days | Token lifetimes |
| `LOGIN_LOCKOUT_THRESHOLD` · `LOGIN_LOCKOUT_DURATION_SECONDS` | backend | `5` · 15 min | Account lockout after failed sign-ins |
| `API_TARGET` | frontend | `http://localhost:4000` | Where the dev server proxies the API |

Email isn't connected to a provider: verification and password-reset links are printed in the backend console as `[email-stub] …`.

</details>

<details>
<summary>Build for production</summary>

```bash
cd backend && npm run build      # TypeScript → backend/dist
cd frontend && npm run build     # type-check, then Vite build → frontend/dist
npm run preview                  # serve the frontend build with the same API proxy
```

</details>

<details>
<summary>Regenerate the README screenshots</summary>

With the backend (on a throwaway database seeded with `npm run seed:jobs`) and the web client running:

```bash
cd frontend && npm i --no-save playwright-core
node ../docs/assets/tools/capture-screenshots.mjs
```

The script registers a fictional demo user, uploads a generated PDF resume, reviews it, applies with Easy Apply, practises an interview question, runs the agents and saves each screen as WebP in `docs/assets/screenshots/`. It needs Google Chrome; set `CHROME_PATH`, `BASE` or `API` to override the defaults.

</details>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## API

All endpoints are under `/api/v1`, return `{ data, meta }`, report errors as `{ error: { code, message, details?, request_id } }`, and act only on the authenticated user's data. `GET /health` reports liveness.

<details>
<summary><b>Auth</b> — <code>/api/v1/auth</code></summary>

| Method | Path | |
|---|---|---|
| POST | `/register` · `/login` · `/refresh` · `/logout` | Sessions (refresh via HttpOnly cookie for the web client) |
| POST | `/change-password` · `/password-reset/request` · `/password-reset/confirm` | Passwords |
| POST | `/verify-email` · `/verify-email/resend` | Email verification |
| GET | `/session` | The current session |

</details>

<details>
<summary><b>Profile, resumes, memory &amp; answers</b></summary>

| Method | Path | |
|---|---|---|
| POST · GET · PATCH | `/profile` | Create, read, update the profile |
| POST · GET | `/resumes` | Upload (raw body) · list |
| GET · PATCH · DELETE | `/resumes/:resumeId` | Detail with text and usage · rename or make primary · delete |
| GET | `/resumes/:resumeId/file` | Download the original |
| POST | `/resumes/:resumeId/apply-to-profile` | Save reviewed values to the profile |
| POST · GET | `/memory` | Add · list memory items |
| PATCH · DELETE | `/memory/:itemId` | Revise · forget |
| GET | `/answers` | Saved answers and the standard questions |
| PUT · DELETE | `/answers/:questionKey` | Save · forget an answer |

</details>

<details>
<summary><b>Jobs, matching, recommendations &amp; insights</b></summary>

| Method | Path | |
|---|---|---|
| GET | `/jobs` · `/jobs/:jobId` | Catalog (search, paging) · posting |
| POST | `/jobs/:jobId/match` | Run the matcher |
| GET | `/matches` · `/matches/:matchId` | Match history · a match |
| GET | `/recommendations` | Sections, direction and skill gaps |
| GET | `/readiness` | Career-understanding and application readiness |
| GET | `/next-actions` | Ranked next best actions |
| GET | `/dashboard` | Control's aggregated sections |
| GET | `/activity` | The activity trail |

</details>

<details>
<summary><b>Easy Apply &amp; applications</b></summary>

| Method | Path | |
|---|---|---|
| GET · POST | `/jobs/:jobId/apply` | Prepare · submit an application |
| POST · GET | `/applications` | Create · list (search, filters, sort, paging) |
| GET | `/applications/analytics` | Rates, funnel and stage counts |
| GET · PATCH · DELETE | `/applications/:applicationId` | Detail with history · update · delete |
| POST | `/applications/:applicationId/status` | Change status (transitions enforced) |
| GET · POST | `/applications/:applicationId/activities` | Activities |
| POST · PATCH | `/applications/:applicationId/deadlines` · `/deadlines/:deadlineId` | Deadlines |
| GET | `/applications/:applicationId/submissions` | What Easy Apply sent |

</details>

<details>
<summary><b>Interview preparation</b></summary>

| Method | Path | |
|---|---|---|
| GET · POST | `/interview-preps` | List · create a plan |
| GET · PATCH · DELETE | `/interview-preps/:prepId` | Detail with readiness · update · delete |
| POST | `/interview-preps/:prepId/questions` | Add your own question |
| PATCH | `/interview-preps/:prepId/questions/:questionId` | Hide or show a question |
| POST | `/interview-preps/:prepId/questions/:questionId/attempts` | Practise (returns the structure check) |
| PATCH | `/interview-preps/:prepId/attempts/:attemptId` | Rate your confidence |
| POST | `/interview-preps/:prepId/mocks` · `/mocks/:mockId/complete` | Start · finish a mock interview |

</details>

<details>
<summary><b>Agents &amp; approvals</b></summary>

| Method | Path | |
|---|---|---|
| GET | `/agents` · `/agents/runs` | Agents with state · recent runs |
| POST | `/agents/:agent/run` · `/agents/refresh` | Run one · run the ones that are due |
| GET | `/approvals` | Proposals (pending by default) |
| POST | `/approvals/:approvalId/approve` · `/reject` | Decide |

</details>

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Testing

```bash
cd backend
npm test              # Vitest: unit and Supertest integration tests
npm run typecheck
npm run smoke         # starts the real server on a TCP port and drives it with fetch()

cd ../frontend
npm test              # Vitest + Testing Library component and unit tests
npm run typecheck
```

| Suite | Files | Covers |
|---|---|---|
| Backend unit | 28 | Matching, recommendations, readiness, next actions, resume parsing, application rules, interview plans and answer checks, repositories, use cases |
| Backend integration | 12 | Every HTTP module over the real Express app: auth and cookies, profile, resumes (real PDF and .docx files), memory, matching, catalog, applications, Easy Apply, career, agents, interviews, dashboard |
| Backend smoke | 1 script | The compiled server end to end over real HTTP |
| Frontend | 16 | Easy Apply flow, job-page state isolation, interview workspace, onboarding, sign-in, new-application dialog, the API client, the skills marquee, primitives, 3D scene layouts |

At the time of writing: **430** backend tests and **62** frontend tests, all passing. No coverage percentage is measured.

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Design philosophy

<table>
  <tr>
    <td width="50%" valign="top"><b>A system, not a set of screens.</b><br><sub>Every page reads from the same career record and feeds the next step; Control ties them together.</sub></td>
    <td width="50%" valign="top"><b>Your data is the colour.</b><br><sub>A near-black canvas and neutral chrome; one accent — chartreuse — means only attention or "you are here".</sub></td>
  </tr>
  <tr>
    <td valign="top"><b>Every number is real.</b><br><sub>Scores from the matcher, readiness as named checks, rates from outcomes. Unfinished parts carry honest status tags.</sub></td>
    <td valign="top"><b>3D only where position means something.</b><br><sub>Rings are pipeline stages, stars are postings. Each scene has an accessible list and a static fallback.</sub></td>
  </tr>
  <tr>
    <td valign="top"><b>Motion communicates state.</b><br><sub>Things rise when they arrive, light up when they're met, and stand still when you ask for reduced motion.</sub></td>
    <td valign="top"><b>You stay in control.</b><br><sub>Resume data is reviewed before it's saved, sensitive answers are confirmed every time, and agents propose rather than act.</sub></td>
  </tr>
</table>

The full rationale lives in [`frontend/DESIGN.md`](frontend/DESIGN.md).

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Roadmap

| ✅ Implemented | 🚧 Partial | 🧭 Future |
|---|---|---|
| Accounts, sessions, password reset, email verification | **Job discovery** — reads the CareerOS catalog only; external job boards aren't connected | **AI layer** — model-backed assistance ([AI-001](docs/04_AI/AI-001-Intelligence-Architecture.md)) |
| Profile, readiness and onboarding | **Agents** — deterministic today; no AI model behind them | **AI resume builder** — generating resumes ([PRD-004](docs/01_PRD/PRD-004-AI-Resume-Builder.md)) |
| Resume upload, extraction, review and management | **Email** — printed by a console stub, not sent | **AI cover letters** ([PRD-006](docs/01_PRD/PRD-006-AI-Cover-Letter-Generator.md)) |
| Career memory and saved answers | **Easy Apply delivery** — to the CareerOS catalog; no employer integrations | **AI career coach** ([PRD-008](docs/01_PRD/PRD-008-AI-Career-Coach.md)) |
| Job catalog, matching and recommendations | | **Notifications** ([SRS-011](docs/02_SRS/SRS-011-Notifications.md)) |
| Easy Apply and application tracking | | **External job ingestion** and integrations ([ARCH-017](docs/03_Architecture/ARCH-017-External-Integration-Architecture.md)) |
| Interview preparation with mock interviews | | **Export and deletion of your whole record** |
| Seven agents with approvals | | **PostgreSQL** in place of SQLite ([ARCH-005](docs/03_Architecture/ARCH-005-Database-Architecture.md)) |
| Control, analytics and the activity trail | | |
| 3D landing, job universe, pipeline orbit | | |

<p align="center"><img src="docs/assets/divider.svg" width="100%" alt=""></p>

## Documentation

The product was specified before it was built. [`docs/`](docs/) holds the [foundation](docs/00_Foundation/) (vision, principles, scope, personas), [product requirements](docs/01_PRD/), [software requirements](docs/02_SRS/), [architecture](docs/03_Architecture/) (ARCH-001 to ARCH-023), the [AI architecture](docs/04_AI/) and [ADRs](docs/ADR/). Code comments cite the requirement or architecture section they implement.

Contributing: [CONTRIBUTING](.github/CONTRIBUTING.md) · [Code of conduct](.github/CODE_OF_CONDUCT.md) · [Security policy](.github/SECURITY.md)

## License

[MIT](LICENSE) © 2026 Kanishk Chhachra
