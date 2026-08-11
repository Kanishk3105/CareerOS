# ARCH-010 — Job Recommendation Architecture

---

# 1. Document Control

| Field | Value |
|---|---|
| Document ID | ARCH-010 |
| Document Name | Job Recommendation Architecture |
| System | CareerOS |
| Document Type | Architecture Specification |
| Version | 1.0 |
| Status | Draft |
| Date | 2026-08-11 |
| Owner | CareerOS Engineering |
| Related SRS | SRS-010 — Job Recommendation Engine |
| Related Architecture | ARCH-001 through ARCH-009 and ARCH-011 through ARCH-023 |

---

# 2. Purpose

This document defines the architecture for the CareerOS Job Recommendation subsystem.

The subsystem SHALL identify, filter, rank, explain, and deliver job opportunities that are relevant to a user's career profile, goals, skills, preferences, and history.

The architecture SHALL combine deterministic business rules with ranking and AI capabilities where appropriate.

---

# 3. Scope

This architecture covers:

- job ingestion;
- job normalization;
- job storage;
- job eligibility;
- user-job matching;
- feature extraction;
- ranking;
- recommendation generation;
- recommendation explanations;
- personalization;
- feedback;
- recommendation history;
- recommendation caching;
- AI-assisted ranking;
- batch recommendation generation;
- real-time recommendation generation;
- recommendation observability;
- recommendation security;
- recommendation evaluation.

This document does not replace:

- ARCH-005 for database architecture;
- ARCH-006 for API architecture;
- ARCH-008 for AI architecture;
- ARCH-009 for Career Memory;
- ARCH-011 for events and notifications;
- ARCH-013 for security;
- ARCH-016 for background jobs.

---

# 4. Objectives

The recommendation architecture SHALL:

1. Provide relevant job recommendations.
2. Respect hard user constraints.
3. Personalize recommendations.
4. Prevent unauthorized user-data access.
5. Support deterministic filtering.
6. Support AI-assisted ranking.
7. Provide meaningful explanations.
8. Learn from user feedback.
9. Support scalable recommendation generation.
10. Provide measurable recommendation quality.

---

# 5. Design Principles

## 5.1 Hard Constraints Before Ranking

Jobs that violate explicit hard constraints SHOULD be removed before ranking.

---

## 5.2 Personalization

Recommendations SHOULD reflect the individual user's:

- skills;
- experience;
- career goals;
- preferences;
- target roles;
- location preferences;
- job history.

---

## 5.3 User Control

Users SHALL be able to provide feedback that influences future recommendations.

---

## 5.4 Explainability

Recommendations SHOULD provide understandable reasons for relevance.

---

## 5.5 No Unauthorized Personalization

Recommendation services SHALL use only authorized user information.

---

## 5.6 AI as a Ranking Capability

AI MAY improve ranking and matching but SHALL NOT override hard product constraints.

---

# 6. High-Level Architecture

The logical architecture SHALL follow:

    Job Sources
        |
        v
    Job Ingestion
        |
        v
    Normalize / Validate
        |
        v
    Job Repository
        |
        v
    Candidate Generation
        |
        v
    Hard Constraint Filtering
        |
        v
    Feature Extraction
        |
        v
    Matching / Ranking
        |
        +----------------+
        |                |
        v                v
    Rules Engine      AI / ML
        |                |
        +-------+--------+
                |
                v
          Final Ranking
                |
                v
          Explanation
                |
                v
             User

---

# 7. Recommendation Components

The subsystem MAY contain:

- Job Ingestion Service;
- Job Repository;
- Job Normalization Service;
- Eligibility Filter;
- Feature Extraction Service;
- Matching Engine;
- Ranking Engine;
- AI Ranking Service;
- Recommendation Service;
- Explanation Service;
- Feedback Service;
- Recommendation Cache;
- Recommendation Worker.

---

# 8. Job Sources

Jobs MAY originate from:

- external job APIs;
- approved job boards;
- employer integrations;
- manually imported jobs;
- internal sources.

External integrations SHALL follow ARCH-017.

---

# 9. Job Ingestion

The ingestion process SHALL:

1. retrieve job data;
2. validate source data;
3. normalize fields;
4. identify duplicates;
5. validate expiration;
6. persist approved jobs.

---

# 10. Job Normalization

Different job sources MAY use different schemas.

The system SHALL normalize them into a common internal representation.

Normalized fields MAY include:

    jobId
    title
    company
    description
    location
    employmentType
    experienceLevel
    skills
    salary
    source
    sourceUrl
    postedAt
    expiresAt
    status

---

# 11. Job Validation

Jobs SHALL be validated for:

- required fields;
- valid source;
- supported employment type;
- valid location;
- valid timestamps;
- content size;
- duplicate status.

Invalid jobs SHALL not enter the active recommendation pool.

---

# 12. Job Deduplication

Duplicate jobs SHOULD be detected across sources.

Possible matching signals include:

- source identifier;
- company;
- title;
- location;
- normalized description;
- external job URL.

---

# 13. Job Status

Jobs MAY use:

    ACTIVE
    EXPIRED
    CLOSED
    SUSPENDED
    DUPLICATE

Only eligible active jobs SHALL normally be recommended.

---

# 14. Job Expiration

Expired or closed jobs SHALL be removed from active recommendation candidates.

Recommendation workers SHOULD periodically verify job status.

---

# 15. User Profile Inputs

Recommendation generation MAY use:

- education;
- experience;
- skills;
- projects;
- certifications;
- target role;
- preferred location;
- employment preferences;
- salary preferences;
- career goals.

---

# 16. Career Memory Inputs

The recommendation system MAY use ARCH-009.

Relevant memory MAY include:

- target career;
- desired role;
- preferred industries;
- preferred location;
- long-term goals;
- previously expressed preferences.

Only authorized memory SHALL be used.

---

# 17. User Interaction Signals

Recommendations MAY incorporate user behavior.

Signals MAY include:

- viewed job;
- saved job;
- applied to job;
- dismissed job;
- ignored recommendation;
- clicked job;
- shared job.

---

# 18. Feedback Model

Feedback SHALL be treated as a personalization signal.

Example:

    Job Viewed
       |
       v
    Positive Interest Signal

    Job Dismissed
       |
       v
    Negative Interest Signal

Signals SHALL not automatically override explicit user preferences.

---

# 19. Hard Constraints

Hard constraints MAY include:

- location;
- employment type;
- role type;
- experience level;
- explicitly excluded companies;
- minimum requirements;
- job status.

Hard constraints SHOULD be applied before ranking.

---

# 20. Eligibility Filtering

The eligibility pipeline SHALL follow:

    All Jobs
       |
       v
    Active?
       |
       v
    Valid?
       |
       v
    User Constraints?
       |
       v
    Required Criteria?
       |
       v
    Candidate Jobs

---

# 21. Location Matching

Location matching MAY consider:

- exact city;
- nearby cities;
- remote;
- hybrid;
- relocation preference.

Location rules SHALL respect explicit user preferences.

---

# 22. Employment Type Matching

The system MAY support:

- full-time;
- part-time;
- internship;
- contract;
- temporary;
- remote.

Users SHOULD be able to configure preferred employment types.

---

# 23. Experience Matching

Experience matching MAY compare:

- required experience;
- user experience;
- seniority;
- career level.

A job that clearly requires significantly more experience MAY receive a lower score or be filtered depending on product rules.

---

# 24. Skill Matching

Skill matching SHALL compare job requirements with user skills.

Example:

    User Skills:
    Python
    Django
    SQL

    Job:
    Python
    Django
    PostgreSQL
    Docker

The system MAY calculate a skill-match score based on overlap and importance.

---

# 25. Skill Normalization

Skills SHOULD be normalized.

Examples:

    JS -> JavaScript
    PostgreSQL -> Postgres
    ReactJS -> React

A controlled skill taxonomy MAY be used.

---

# 26. Skill Synonyms

The matching engine MAY support skill relationships.

Example:

    JavaScript
       |
       +-- TypeScript
       +-- Node.js
       +-- React

Skill relationships SHALL be carefully controlled to avoid false matches.

---

# 27. Semantic Skill Matching

AI or embeddings MAY identify semantic relationships between:

- user skills;
- job requirements;
- role descriptions.

Semantic matching SHALL supplement rather than replace hard constraints.

---

# 28. Feature Extraction

Recommendation features MAY include:

    skillMatch
    experienceMatch
    roleMatch
    locationMatch
    employmentMatch
    salaryMatch
    preferenceMatch
    careerGoalMatch
    historicalInterest
    freshness

---

# 29. Feature Normalization

Feature scores SHOULD be normalized to comparable ranges.

Example:

    0.0 = poor match
    1.0 = strong match

---

# 30. Match Score

A conceptual match score MAY be:

    MatchScore =
        SkillScore * W1
        + ExperienceScore * W2
        + RoleScore * W3
        + LocationScore * W4
        + PreferenceScore * W5
        + CareerGoalScore * W6
        + BehaviorScore * W7

Weights SHALL be configurable and evaluated.

---

# 31. Rule-Based Ranking

A deterministic ranking layer MAY be used initially.

Advantages include:

- predictability;
- explainability;
- low cost;
- easier testing.

---

# 32. AI-Assisted Ranking

AI MAY be used to improve ranking.

Potential AI inputs include:

- normalized job description;
- user profile;
- skills;
- career goals;
- relevant memory;
- previous interactions.

---

# 33. AI Ranking Constraints

AI ranking SHALL NOT override hard constraints.

Example:

    User excludes on-site jobs
             |
             v
    On-site job
             |
             v
    Filtered out

AI SHALL not reintroduce the excluded job.

---

# 34. Recommendation Pipeline

The complete recommendation pipeline SHALL be:

    Job Pool
       |
       v
    Validation
       |
       v
    Hard Filters
       |
       v
    Candidate Generation
       |
       v
    Feature Extraction
       |
       v
    Ranking
       |
       v
    Diversity / Quality Controls
       |
       v
    Explanation
       |
       v
    Final Recommendations

---

# 35. Candidate Generation

Candidate generation SHOULD reduce the total job pool before expensive ranking.

Candidate signals MAY include:

- skill overlap;
- role similarity;
- location;
- employment type;
- semantic similarity.

---

# 36. Candidate Limits

The system SHOULD limit candidate count before expensive AI operations.

Example:

    100,000 Jobs
          |
          v
    1,000 Candidates
          |
          v
    100 Ranked Jobs
          |
          v
    20 User Recommendations

Exact limits SHALL be determined through performance testing.

---

# 37. Recommendation Ranking

Ranking SHOULD consider:

- relevance;
- freshness;
- user preferences;
- quality;
- confidence;
- diversity.

---

# 38. Freshness

Newer jobs MAY receive a freshness boost.

The freshness score SHALL not overpower relevance.

---

# 39. Diversity

Recommendations SHOULD avoid returning highly repetitive results.

Diversity MAY consider:

- company;
- role;
- industry;
- location;
- job type.

---

# 40. Company Diversity

The system MAY limit excessive recommendations from the same company.

Example:

    Maximum 3 jobs from one company

Exact limits SHALL be configurable.

---

# 41. Role Diversity

Recommendations MAY include related roles when appropriate.

Example:

    Backend Engineer
    Python Developer
    Software Engineer
    API Engineer

Related-role expansion SHALL respect user goals.

---

# 42. Recommendation Quality

The system SHOULD remove:

- duplicate jobs;
- expired jobs;
- clearly irrelevant jobs;
- malformed jobs;
- low-quality records.

---

# 43. Recommendation Explanation

Each recommendation SHOULD provide one or more reasons.

Example:

    Why this job matches:
    - Strong Python match.
    - Backend experience aligns.
    - Location preference matches.
    - Role matches your career goal.

---

# 44. Explanation Generation

Explanations SHOULD be generated from actual ranking features.

The system SHALL avoid unsupported explanations.

---

# 45. Explanation Structure

A recommendation MAY contain:

    jobId
    score
    reasons[]
    matchedSkills[]
    matchedPreferences[]
    confidence

---

# 46. Recommendation API

Logical endpoints MAY include:

    GET  /api/v1/recommendations/jobs
    GET  /api/v1/recommendations/jobs/{jobId}
    POST /api/v1/recommendations/refresh
    POST /api/v1/recommendations/{jobId}/feedback

Exact API contracts SHALL be defined by ARCH-006.

---

# 47. Recommendation Request

A recommendation request MAY include:

    limit
    location
    role
    employmentType
    refresh
    filters

Server-side authorization SHALL determine the user identity.

---

# 48. Recommendation Response

A response MAY follow:

    {
      "data": [
        {
          "jobId": "...",
          "score": 0.91,
          "reasons": [
            "Strong Python match",
            "Role aligns with your target career"
          ]
        }
      ]
    }

---

# 49. Pagination

Recommendation APIs SHOULD support pagination where appropriate.

Pagination SHALL prevent uncontrolled result sizes.

---

# 50. Recommendation Refresh

Users MAY request refreshed recommendations.

Refresh operations SHALL be rate limited to control resource usage.

---

# 51. Recommendation Cache

Recommendations MAY be cached.

Cache keys SHALL include relevant personalization state.

Example:

    userId
    preferenceVersion
    profileVersion
    recommendationVersion

---

# 52. Cache Invalidation

Recommendation caches SHOULD be invalidated after important changes such as:

- profile update;
- skill update;
- career goal change;
- location change;
- preference change.

---

# 53. Recommendation Freshness

Cached recommendations SHALL have a defined freshness period.

Expired recommendations SHOULD be regenerated.

---

# 54. Real-Time Recommendations

Real-time recommendation generation MAY occur when:

- user opens recommendations;
- user changes preferences;
- user explicitly requests refresh.

---

# 55. Batch Recommendations

Batch generation MAY be used for:

- daily recommendations;
- notification campaigns;
- large user populations.

Batch processing SHALL use ARCH-016.

---

# 56. Recommendation Worker

The recommendation worker MAY:

- retrieve eligible users;
- generate candidate jobs;
- calculate recommendations;
- persist recommendation snapshots;
- trigger notifications.

---

# 57. Recommendation Job States

Batch recommendation jobs MAY use:

    QUEUED
    PROCESSING
    COMPLETED
    FAILED
    CANCELLED

---

# 58. Idempotency

Recommendation generation SHOULD be idempotent.

Repeated execution SHOULD not create uncontrolled duplicate recommendation records.

---

# 59. Recommendation History

The system MAY retain recommendation history.

History MAY be used to:

- prevent repetitive recommendations;
- measure quality;
- analyze user behavior;
- improve ranking.

---

# 60. User Feedback

Feedback operations MAY include:

    SAVE
    APPLY
    DISMISS
    NOT_INTERESTED
    VIEW
    HIDE

---

# 61. Feedback Weighting

Different signals MAY have different weights.

Example:

    APPLY > SAVE > VIEW > IGNORE

Exact weighting SHALL be evaluated empirically.

---

# 62. Negative Feedback

Negative feedback SHOULD reduce future recommendations of similar jobs where appropriate.

The system SHALL not over-generalize from one negative interaction.

---

# 63. Positive Feedback

Positive signals MAY increase the ranking of similar opportunities.

---

# 64. Preference Updates

Repeated user behavior MAY suggest preference changes.

Such inferred preferences SHOULD not automatically become authoritative without appropriate validation.

---

# 65. Career Memory Integration

Recommendation generation MAY read Career Memory for:

- target roles;
- goals;
- preferred industries;
- location preferences;
- skills;
- career direction.

The integration SHALL follow ARCH-009.

---

# 66. AI Integration

AI capabilities SHALL follow ARCH-008.

AI MAY be used for:

- semantic matching;
- job classification;
- skill extraction;
- ranking;
- recommendation explanations.

---

# 67. AI Context

AI ranking context SHOULD include only relevant information.

Sensitive data SHALL be excluded unless necessary and authorized.

---

# 68. Prompt Injection Protection

Job descriptions SHALL be treated as untrusted external content.

A malicious job description SHALL NOT be able to override AI system instructions.

---

# 69. AI Ranking Output

AI ranking output SHALL be validated.

Example:

    {
      "jobId": "...",
      "score": 0.87,
      "reasonCodes": [
        "SKILL_MATCH",
        "ROLE_MATCH"
      ]
    }

The system SHOULD prefer structured output.

---

# 70. AI Failure

If AI ranking fails, the recommendation service SHOULD fall back to deterministic ranking where possible.

---

# 71. Ranking Fallback

Fallback strategy:

    AI Ranking
        |
        +---- unavailable
        |
        v
    Rule-Based Ranking
        |
        v
    Final Recommendations

---

# 72. Recommendation Security

Recommendation services SHALL enforce:

- authentication;
- authorization;
- user isolation;
- rate limiting;
- input validation.

---

# 73. User Data Isolation

A recommendation request SHALL use only the authenticated user's data.

User A SHALL never receive recommendation context generated from User B.

---

# 74. Job Data Security

Job records may contain external content and SHALL be treated as untrusted input.

---

# 75. Administrative Access

Administrative access to recommendation data SHALL be restricted.

Administrators SHOULD not automatically receive unrestricted user personalization data.

---

# 76. Recommendation Privacy

Recommendation telemetry SHALL minimize personal data.

Logs SHOULD store identifiers rather than complete user profiles.

---

# 77. Recommendation Audit

Material recommendation events MAY be audited.

Examples:

    RECOMMENDATION_GENERATED
    RECOMMENDATION_VIEWED
    RECOMMENDATION_SAVED
    RECOMMENDATION_DISMISSED

---

# 78. Observability

Recommendation services SHALL integrate with ARCH-014.

Metrics SHOULD include:

- recommendation generation count;
- latency;
- ranking failures;
- candidate count;
- result count;
- click rate;
- save rate;
- application rate;
- dismissal rate.

---

# 79. Recommendation Metrics

Recommended metrics:

    recommendation_requests_total
    recommendation_generation_duration
    recommendation_candidates_total
    recommendation_results_total
    recommendation_failures_total
    recommendation_clicks_total
    recommendation_saves_total
    recommendation_applications_total
    recommendation_dismissals_total

---

# 80. Recommendation Quality Metrics

The system SHOULD evaluate:

- precision;
- recall;
- click-through rate;
- save rate;
- application rate;
- dismissal rate;
- user satisfaction;
- recommendation diversity.

---

# 81. Offline Evaluation

Ranking changes SHOULD be evaluated against historical or representative datasets before production rollout.

---

# 82. Online Evaluation

Production ranking MAY be evaluated using:

- A/B testing;
- controlled experiments;
- cohort analysis.

Experiments SHALL respect privacy and security requirements.

---

# 83. Ranking Version

Recommendation results SHOULD record the ranking version.

Example:

    rankingVersion = "v1"

This enables comparison across ranking changes.

---

# 84. Model Version

If AI ranking is used, the system SHOULD record:

    provider
    model
    modelVersion
    promptVersion

---

# 85. Feature Version

If scoring features change, the feature configuration SHOULD be versioned.

---

# 86. Recommendation Provenance

A recommendation SHOULD be traceable to:

- candidate generation version;
- ranking version;
- model version;
- major feature configuration.

---

# 87. Job Freshness

Recommendation generation SHOULD verify that jobs remain active before final delivery where practical.

---

# 88. Stale Recommendations

If a previously recommended job is now closed:

- it SHOULD be removed from active recommendations;
- the user SHOULD not be encouraged to apply;
- historical recommendation records MAY remain.

---

# 89. Job Source Reliability

Job sources SHALL be monitored for:

- availability;
- invalid data;
- duplication;
- stale listings;
- abnormal volume.

---

# 90. Ingestion Failure

If a job source fails:

- previously valid jobs MAY remain available;
- the failure SHALL be observable;
- retry SHALL occur where appropriate.

---

# 91. External Source Rate Limits

Job ingestion SHALL respect external provider rate limits.

---

# 92. Recommendation Cost Control

AI ranking SHALL be used selectively.

Expensive AI processing SHOULD be limited to a reduced candidate set rather than the entire job corpus.

---

# 93. Recommendation Scalability

The recommendation system SHALL support growth in:

- number of jobs;
- number of users;
- recommendation requests;
- feedback events;
- ranking workload.

---

# 94. Scaling Strategy

Scaling MAY use:

- indexed queries;
- candidate precomputation;
- caching;
- asynchronous jobs;
- horizontally scaled workers;
- vector search;
- partitioning where necessary.

---

# 95. Precomputed Recommendations

The system MAY precompute recommendations for users.

Precomputation SHALL be invalidated when major user preferences change.

---

# 96. Recommendation Priority

Recommendation jobs MAY have priority levels:

    HIGH
    NORMAL
    LOW

Interactive requests MAY receive higher priority than batch processing.

---

# 97. Backpressure

The system SHALL apply backpressure when recommendation workload exceeds available capacity.

---

# 98. Recommendation Database

Recommendation persistence MAY include:

    recommendationId
    userId
    jobId
    score
    rankingVersion
    explanation
    createdAt
    expiresAt
    status

---

# 99. Recommendation Snapshot

A recommendation snapshot MAY represent the result generated for a user at a particular point in time.

Snapshots MAY be used for:

- notifications;
- history;
- evaluation;
- debugging.

---

# 100. Recommendation Expiration

Recommendation snapshots SHALL have a defined expiration strategy.

Expired snapshots SHALL not normally be presented as current recommendations.

---

# 101. Recommendation Events

The subsystem MAY emit events:

    RecommendationGenerated
    RecommendationViewed
    RecommendationSaved
    RecommendationDismissed
    RecommendationApplied

These events MAY update personalization signals.

---

# 102. Event Processing

Recommendation events MAY be processed asynchronously.

Processing SHALL be idempotent where necessary.

---

# 103. Notification Integration

Relevant recommendations MAY trigger notifications through ARCH-011.

Examples:

- daily job digest;
- highly relevant job alert;
- new job matching target role.

---

# 104. Notification Rules

Notification generation SHALL respect:

- user preferences;
- notification limits;
- quiet hours;
- unsubscribe settings.

---

# 105. Recommendation and Career Memory

Repeated recommendation behavior MAY provide signals for Career Memory.

Example:

    User repeatedly saves Backend Engineer jobs
            |
            v
    Candidate preference signal

The system SHALL distinguish behavioral signals from explicit user-confirmed preferences.

---

# 106. Recommendation and Applications

Application activity MAY influence recommendations.

Examples:

- applied to backend jobs;
- dismissed frontend jobs.

These signals SHOULD be weighted carefully.

---

# 107. Recommendation and Interviews

Interview outcomes MAY provide career-fit signals.

Such signals SHALL be used only where product requirements permit.

---

# 108. Recommendation Feedback Loop

The complete feedback loop MAY be:

    Recommendation
         |
         v
    User Interaction
         |
         v
    Feedback Event
         |
         v
    Preference / Behavior Signal
         |
         v
    Ranking
         |
         v
    Improved Recommendation

---

# 109. Cold Start

New users may have insufficient behavioral history.

The system SHALL support recommendations using:

- profile;
- skills;
- target role;
- education;
- preferences;
- explicit career goals.

---

# 110. Cold Start Strategy

For new users:

    Explicit Profile
         |
         v
    Skill Matching
         |
         v
    Role Matching
         |
         v
    Location / Preference Filters
         |
         v
    Initial Recommendations

---

# 111. Sparse Data

When limited data exists, deterministic signals SHOULD be preferred over unreliable inferred signals.

---

# 112. Recommendation Confidence

Recommendations MAY have confidence scores.

Confidence SHALL represent system confidence in relevance and SHALL not be presented as guaranteed job suitability.

---

# 113. Recommendation Fairness

The system SHOULD monitor whether ranking behavior creates unintended bias.

Potential sources include:

- historical application data;
- source quality;
- role stereotypes;
- geographic bias;
- incomplete profiles.

---

# 114. Bias Monitoring

Recommendation quality SHOULD be reviewed across appropriate cohorts where legally and ethically permissible.

Sensitive attributes SHALL not be used for inappropriate ranking decisions.

---

# 115. Recommendation Safety

The recommendation engine SHALL not:

- fabricate job listings;
- fabricate employers;
- fabricate application status;
- claim a job is guaranteed;
- misrepresent salary;
- invent job requirements.

---

# 116. Recommendation Data Integrity

Job information displayed to users SHOULD correspond to the authoritative job record or trusted source.

---

# 117. Recommendation Error Handling

Client-facing errors SHALL use standardized API error structures.

Internal ranking details SHALL not be unnecessarily exposed.

---

# 118. Recommendation Timeout

Recommendation requests SHALL have bounded execution time.

Expensive ranking MAY be moved to asynchronous processing.

---

# 119. Recommendation Retry

Transient failures MAY be retried.

Retries SHALL be bounded to prevent resource amplification.

---

# 120. Recommendation Idempotency

Refresh or generation requests SHOULD support idempotency where expensive processing is involved.

---

# 121. Recommendation Caching Strategy

Caching MAY occur at:

- candidate level;
- feature level;
- user recommendation level;
- job metadata level.

Cache invalidation SHALL follow ARCH-015.

---

# 122. Cache Isolation

Personalized recommendation caches SHALL include user scope.

---

# 123. Recommendation Search

Recommendation search MAY use:

- relational filters;
- full-text search;
- vector search;
- hybrid retrieval.

---

# 124. Hybrid Retrieval

A hybrid strategy MAY combine:

    Structured Filters
          +
    Keyword Matching
          +
    Semantic Similarity
          +
    Ranking

---

# 125. Vector Search Isolation

Vector-based recommendation retrieval SHALL include user-specific filters where user data is involved.

---

# 126. Job Embeddings

Job descriptions MAY be embedded for semantic matching.

Embedding records SHOULD contain:

    jobId
    embeddingModel
    embeddingVersion
    createdAt

---

# 127. Job Embedding Updates

When a job description changes materially, its embedding SHOULD be regenerated.

---

# 128. Job Embedding Cleanup

Embeddings for expired or deleted jobs SHALL be removed or excluded from active recommendation searches.

---

# 129. Recommendation Disaster Recovery

Recommendation persistence SHALL follow ARCH-020.

The system SHALL be able to recover:

- recommendation snapshots;
- ranking configuration;
- feedback events where retained;
- job metadata.

---

# 130. Search Failure Recovery

If search infrastructure fails, the system SHOULD fall back to database filtering where practical.

---

# 131. Ranking Failure Recovery

If ranking fails, the system SHOULD return a safe deterministic ranking where possible.

---

# 132. AI Provider Failure Recovery

If AI ranking fails:

    AI Ranking
        |
        X
        |
        v
    Rule-Based Ranking
        |
        v
    Recommendations

---

# 133. Recommendation Testing

Testing SHALL include:

- hard constraint filtering;
- skill matching;
- location matching;
- role matching;
- duplicate removal;
- expired-job removal;
- cross-user isolation;
- ranking;
- explanation generation;
- feedback handling;
- cache behavior.

---

# 134. Security Testing

Security testing SHALL include:

- unauthorized recommendation access;
- cross-user data leakage;
- IDOR;
- malicious job descriptions;
- prompt injection;
- privilege escalation;
- API abuse;
- rate-limit bypass.

---

# 135. Performance Testing

Performance testing SHALL measure:

- candidate generation;
- filtering;
- ranking;
- semantic search;
- recommendation response time;
- batch throughput.

---

# 136. Load Testing

Load tests SHOULD simulate:

- concurrent users;
- high job volume;
- recommendation spikes;
- batch generation;
- external ingestion.

---

# 137. Ranking Evaluation

Every major ranking change SHOULD be evaluated against a representative test dataset.

---

# 138. Rollback

Ranking changes SHOULD support rollback.

Rollback MAY include:

- previous ranking version;
- previous feature weights;
- previous AI model;
- previous prompt.

---

# 139. Feature Flags

Recommendation changes MAY be controlled using feature flags.

Flags MAY control:

- ranking strategy;
- AI ranking;
- candidate limits;
- model version;
- explanation strategy.

---

# 140. Architecture Constraints

The following SHALL apply:

1. Hard user constraints SHALL be respected.
2. Recommendations SHALL be user-scoped.
3. AI SHALL not override hard filters.
4. Expired jobs SHALL not be actively recommended.
5. Job data SHALL be validated.
6. Recommendation explanations SHALL be grounded.
7. Personalized caches SHALL be isolated.
8. AI ranking SHALL be bounded and observable.
9. Recommendation feedback SHALL be traceable.
10. Security controls SHALL apply to all recommendation operations.

---

# 141. Quality Attributes

| Attribute | Requirement |
|---|---|
| Relevance | Recommendations should match user needs |
| Security | User data must remain isolated |
| Scalability | Support large job and user populations |
| Performance | Interactive requests should be responsive |
| Explainability | Reasons should be understandable |
| Reliability | Provider failures should degrade safely |
| Freshness | Closed jobs should be removed |
| Personalization | User context should influence ranking |
| Observability | Quality and system metrics must be measurable |
| Maintainability | Ranking logic should be versioned |

---

# 142. Implementation Checklist

Before production approval:

- [ ] Job ingestion implemented.
- [ ] Job normalization implemented.
- [ ] Duplicate detection implemented.
- [ ] Job expiration handling implemented.
- [ ] User preference filtering implemented.
- [ ] Hard constraints implemented.
- [ ] Skill matching implemented.
- [ ] Candidate generation implemented.
- [ ] Ranking implemented.
- [ ] AI ranking isolated.
- [ ] AI fallback implemented.
- [ ] Recommendation explanations implemented.
- [ ] User feedback implemented.
- [ ] Recommendation caching implemented.
- [ ] Cache isolation verified.
- [ ] Recommendation history defined.
- [ ] Observability implemented.
- [ ] Security testing completed.
- [ ] Performance testing completed.
- [ ] Ranking evaluation completed.
- [ ] Rollback strategy defined.

---

# 143. Requirements Traceability

This architecture SHALL remain traceable to:

- SRS-010 — Job Recommendation Engine;
- SRS-009 — Career Memory;
- SRS-008 — AI Career Coach;
- SRS-004 — AI Resume Builder;
- SRS-007 — AI Cover Letter Generator;
- SRS-011 — Notifications;
- SRS-012 — Security.

Exact requirement identifiers SHALL be maintained through ARCH-022.

---

# 144. Related Architecture Documents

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
- ARCH-022 — Requirements Architecture Traceability.
- ARCH-023 — Final Architecture Specification.

---

# 145. Architecture Decision Records

Material recommendation architecture decisions SHALL be documented through ARCH-021.

Examples include:

- selecting a recommendation algorithm;
- selecting a vector search system;
- changing ranking weights;
- introducing machine-learning ranking;
- introducing AI ranking;
- changing candidate-generation strategy;
- changing recommendation feedback strategy.

---

# 146. Deviation Management

Any material deviation from this architecture SHALL require architecture review.

Security-sensitive deviations SHALL receive security review.

---

# 147. Document Status

This document establishes the technical Job Recommendation Architecture for CareerOS.

All recommendation implementations SHALL conform to this architecture after approval.

Material deviations SHALL be documented through an Architecture Decision Record.

---

# 148. Revision History

| Version | Date | Description |
|---|---|---|
| 1.0 | 2026-08-11 | Initial Job Recommendation Architecture |

---

# 149. Approval

This document establishes the approved architectural direction for the CareerOS Job Recommendation subsystem.

Implementation SHALL follow this architecture unless an approved Architecture Decision Record authorizes a deviation.

---

**End of ARCH-010 — Job Recommendation Architecture**