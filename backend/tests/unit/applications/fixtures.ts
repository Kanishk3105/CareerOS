import {
  ApplicationActivity,
  ApplicationDeadline,
  JobApplication,
  StatusChange,
} from "../../../src/domain/applications/types";

const T0 = "2026-01-01T00:00:00.000Z";

export function makeApplication(overrides: Partial<JobApplication> = {}): JobApplication {
  return {
    id: "app-1",
    userId: "user-1",
    companyName: "Acme",
    companyWebsite: null,
    industry: null,
    jobTitle: "Backend Engineer",
    jobDescription: null,
    jobLocation: null,
    employmentType: null,
    workArrangement: null,
    salary: { min: null, max: null, currency: null },
    jobUrl: null,
    jobPostingId: null,
    sourceMatchId: null,
    origin: "MANUAL",
    source: null,
    status: "PLANNED",
    archivedFromStatus: null,
    priority: "MEDIUM",
    tags: [],
    notes: null,
    contacts: [],
    documents: [],
    appliedAt: null,
    lastActivityAt: T0,
    version: 1,
    createdAt: T0,
    updatedAt: T0,
    deletedAt: null,
    ...overrides,
  };
}

export function makeStatusChange(overrides: Partial<StatusChange> = {}): StatusChange {
  return {
    id: "status-1",
    applicationId: "app-1",
    userId: "user-1",
    fromStatus: null,
    toStatus: "PLANNED",
    source: "USER",
    actorUserId: "user-1",
    note: null,
    changedAt: T0,
    ...overrides,
  };
}

export function makeDeadline(overrides: Partial<ApplicationDeadline> = {}): ApplicationDeadline {
  return {
    id: "deadline-1",
    applicationId: "app-1",
    userId: "user-1",
    type: "SUBMISSION",
    dueAt: "2026-02-01T00:00:00.000Z",
    notes: null,
    contactName: null,
    completedAt: null,
    createdAt: T0,
    updatedAt: T0,
    ...overrides,
  };
}

export function makeActivity(overrides: Partial<ApplicationActivity> = {}): ApplicationActivity {
  return {
    id: "activity-1",
    applicationId: "app-1",
    userId: "user-1",
    type: "RECRUITER_CONTACTED",
    occurredAt: T0,
    notes: null,
    contactName: null,
    createdAt: T0,
    ...overrides,
  };
}
