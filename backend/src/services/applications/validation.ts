import {
  ActivityType,
  ApplicationContact,
  ApplicationDocumentReference,
  ApplicationDocumentType,
  ApplicationPriority,
  ApplicationStatus,
  DeadlineType,
  JobApplication,
  Salary,
} from "../../domain/applications/types";
import { EmploymentType, WorkArrangement } from "../../domain/profile/types";
import { INITIAL_STATUSES } from "./statusTransitions";

export const PRIORITIES: ApplicationPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
export const WORK_ARRANGEMENTS: WorkArrangement[] = ["REMOTE", "HYBRID", "ONSITE"];
export const EMPLOYMENT_TYPES: EmploymentType[] = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT", "FREELANCE", "TEMPORARY"];
export const DOCUMENT_TYPES: ApplicationDocumentType[] = [
  "RESUME",
  "COVER_LETTER",
  "PORTFOLIO",
  "CERTIFICATE",
  "OFFER_LETTER",
  "JOB_DESCRIPTION_SNAPSHOT",
  "SUPPORTING_DOCUMENT",
  "OTHER",
];
export const ACTIVITY_TYPES: ActivityType[] = [
  "APPLICATION_SUBMITTED",
  "RECRUITER_CONTACTED",
  "RECRUITER_RESPONSE",
  "PHONE_SCREEN",
  "TECHNICAL_ASSESSMENT",
  "BEHAVIORAL_ASSESSMENT",
  "INTERVIEW_SCHEDULED",
  "INTERVIEW_COMPLETED",
  "FOLLOW_UP_SENT",
  "OFFER_RECEIVED",
  "OFFER_ACCEPTED",
  "OFFER_DECLINED",
  "REJECTION_RECEIVED",
  "WITHDRAWAL",
  "OTHER",
];
export const DEADLINE_TYPES: DeadlineType[] = ["SUBMISSION", "ASSESSMENT", "INTERVIEW", "OFFER_RESPONSE", "RESPONSE", "FOLLOW_UP", "OTHER"];

// Engineering limits (SRS-005 §35 "very large job description", ARCH-006 §25).
const MAX_SHORT_TEXT = 200;
const MAX_NOTES = 10_000;
const MAX_JOB_DESCRIPTION = 50_000;
const MAX_URL = 2048;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 50;
const MAX_CONTACTS = 20;
const MAX_DOCUMENTS = 20;
const MAX_ITEM_NOTES = 2000;
/** Tolerates client/server timezone skew on "when did this happen" dates. */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** Fields a user may set on create and change on update. */
export type EditableApplicationFields = Pick<
  JobApplication,
  | "companyName"
  | "companyWebsite"
  | "industry"
  | "jobTitle"
  | "jobDescription"
  | "jobLocation"
  | "employmentType"
  | "workArrangement"
  | "salary"
  | "jobUrl"
  | "source"
  | "priority"
  | "tags"
  | "notes"
  | "contacts"
  | "documents"
  | "appliedAt"
>;

const EDITABLE_KEYS: Array<keyof EditableApplicationFields> = [
  "companyName",
  "companyWebsite",
  "industry",
  "jobTitle",
  "jobDescription",
  "jobLocation",
  "employmentType",
  "workArrangement",
  "salary",
  "jobUrl",
  "source",
  "priority",
  "tags",
  "notes",
  "contacts",
  "documents",
  "appliedAt",
];

type Body = Record<string, unknown>;

class Collector {
  readonly problems: string[] = [];

  add(problem: string): void {
    this.problems.push(problem);
  }

  /** undefined → not provided; null or blank → cleared; otherwise trimmed string. */
  text(value: unknown, field: string, max: number): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== "string") {
      this.add(`${field} must be a string`);
      return undefined;
    }
    const trimmed = value.trim();
    if (trimmed.length > max) {
      this.add(`${field} must be at most ${max} characters`);
      return undefined;
    }
    return trimmed === "" ? null : trimmed;
  }

  url(value: unknown, field: string): string | null | undefined {
    const text = this.text(value, field, MAX_URL);
    if (text === undefined || text === null) return text;
    let parsed: URL;
    try {
      parsed = new URL(text);
    } catch {
      this.add(`${field} must be a valid URL`);
      return undefined;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      this.add(`${field} must use http or https`);
      return undefined;
    }
    return text;
  }

  enumValue<T extends string>(value: unknown, field: string, allowed: readonly T[]): T | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== "string" || !allowed.includes(value as T)) {
      this.add(`${field} must be one of: ${allowed.join(", ")}`);
      return undefined;
    }
    return value as T;
  }

  /** Accepts ISO 8601 dates or datetimes; returns a normalized UTC ISO string. */
  date(value: unknown, field: string, opts: { notInFutureOf?: Date } = {}): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) {
      this.add(`${field} must be an ISO 8601 date or datetime`);
      return undefined;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      this.add(`${field} must be an ISO 8601 date or datetime`);
      return undefined;
    }
    if (opts.notInFutureOf && parsed.getTime() > opts.notInFutureOf.getTime() + FUTURE_TOLERANCE_MS) {
      this.add(`${field} cannot be in the future`);
      return undefined;
    }
    return parsed.toISOString();
  }

  rejectUnknownKeys(body: Body, allowed: readonly string[], hints: Record<string, string> = {}): void {
    for (const key of Object.keys(body)) {
      if (!allowed.includes(key)) {
        this.add(hints[key] ?? `Unknown field: ${key}`);
      }
    }
  }
}

function asBody(input: unknown, collector: Collector): Body {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    collector.add("Request body must be a JSON object");
    return {};
  }
  return input as Body;
}

function validateSalary(value: unknown, c: Collector): Salary | undefined {
  if (value === undefined) return undefined;
  if (value === null) return { min: null, max: null, currency: null };
  if (typeof value !== "object" || Array.isArray(value)) {
    c.add("salary must be an object");
    return undefined;
  }
  const raw = value as Body;
  const number = (v: unknown, field: string): number | null | undefined => {
    if (v === undefined || v === null) return null;
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      c.add(`${field} must be a non-negative number`);
      return undefined;
    }
    return v;
  };
  const min = number(raw.min, "salary.min");
  const max = number(raw.max, "salary.max");
  let currency: string | null | undefined = null;
  if (raw.currency !== undefined && raw.currency !== null) {
    if (typeof raw.currency !== "string" || !CURRENCY_PATTERN.test(raw.currency.trim().toUpperCase())) {
      c.add("salary.currency must be a 3-letter ISO 4217 code");
      currency = undefined;
    } else {
      currency = raw.currency.trim().toUpperCase();
    }
  }
  if (min === undefined || max === undefined || currency === undefined) return undefined;
  if (min !== null && max !== null && min > max) {
    c.add("salary.min cannot exceed salary.max");
    return undefined;
  }
  return { min, max, currency };
}

function validateTags(value: unknown, c: Collector): string[] | undefined {
  if (value === undefined) return undefined;
  if (value === null) return [];
  if (!Array.isArray(value)) {
    c.add("tags must be an array of strings");
    return undefined;
  }
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const raw of value) {
    if (typeof raw !== "string" || raw.trim() === "") {
      c.add("tags must only contain non-empty strings");
      return undefined;
    }
    const tag = raw.trim();
    if (tag.length > MAX_TAG_LENGTH) {
      c.add(`each tag must be at most ${MAX_TAG_LENGTH} characters`);
      return undefined;
    }
    // Case-insensitive de-duplication; first spelling wins.
    if (!seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      tags.push(tag);
    }
  }
  if (tags.length > MAX_TAGS) {
    c.add(`at most ${MAX_TAGS} tags are allowed`);
    return undefined;
  }
  return tags;
}

function validateContacts(value: unknown, c: Collector): ApplicationContact[] | undefined {
  if (value === undefined) return undefined;
  if (value === null) return [];
  if (!Array.isArray(value)) {
    c.add("contacts must be an array");
    return undefined;
  }
  if (value.length > MAX_CONTACTS) {
    c.add(`at most ${MAX_CONTACTS} contacts are allowed`);
    return undefined;
  }
  const before = c.problems.length;
  const contacts = value.map((raw, i): ApplicationContact => {
    const entry = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? (raw as Body) : {};
    if (entry !== raw) c.add(`contacts[${i}] must be an object`);
    c.rejectUnknownKeys(entry, ["name", "role", "organization", "email", "phone", "profileUrl", "notes"]);
    const name = c.text(entry.name, `contacts[${i}].name`, MAX_SHORT_TEXT);
    if (!name) c.add(`contacts[${i}].name is required`);
    const email = c.text(entry.email, `contacts[${i}].email`, 320);
    if (email && !EMAIL_PATTERN.test(email)) c.add(`contacts[${i}].email must be a valid email address`);
    return {
      name: name ?? "",
      role: c.text(entry.role, `contacts[${i}].role`, MAX_SHORT_TEXT) ?? null,
      organization: c.text(entry.organization, `contacts[${i}].organization`, MAX_SHORT_TEXT) ?? null,
      email: email ?? null,
      phone: c.text(entry.phone, `contacts[${i}].phone`, 50) ?? null,
      profileUrl: c.url(entry.profileUrl, `contacts[${i}].profileUrl`) ?? null,
      notes: c.text(entry.notes, `contacts[${i}].notes`, MAX_ITEM_NOTES) ?? null,
    };
  });
  return c.problems.length === before ? contacts : undefined;
}

function validateDocuments(value: unknown, c: Collector): ApplicationDocumentReference[] | undefined {
  if (value === undefined) return undefined;
  if (value === null) return [];
  if (!Array.isArray(value)) {
    c.add("documents must be an array");
    return undefined;
  }
  if (value.length > MAX_DOCUMENTS) {
    c.add(`at most ${MAX_DOCUMENTS} documents are allowed`);
    return undefined;
  }
  const before = c.problems.length;
  const documents = value.map((raw, i): ApplicationDocumentReference => {
    const entry = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? (raw as Body) : {};
    if (entry !== raw) c.add(`documents[${i}] must be an object`);
    c.rejectUnknownKeys(entry, ["type", "referenceId", "versionId", "url", "label"]);
    const type = c.enumValue(entry.type, `documents[${i}].type`, DOCUMENT_TYPES);
    if (entry.type === undefined || entry.type === null) c.add(`documents[${i}].type is required`);
    const beforeLocator = c.problems.length;
    const referenceId = c.text(entry.referenceId, `documents[${i}].referenceId`, MAX_SHORT_TEXT) ?? null;
    const url = c.url(entry.url, `documents[${i}].url`) ?? null;
    if (c.problems.length === beforeLocator && !referenceId && !url) {
      c.add(`documents[${i}] must include a referenceId or a url`);
    }
    return {
      type: type ?? "OTHER",
      referenceId,
      versionId: c.text(entry.versionId, `documents[${i}].versionId`, MAX_SHORT_TEXT) ?? null,
      url,
      label: c.text(entry.label, `documents[${i}].label`, MAX_SHORT_TEXT) ?? null,
    };
  });
  return c.problems.length === before ? documents : undefined;
}

function validateEditableFields(body: Body, c: Collector, now: Date): Partial<EditableApplicationFields> {
  const fields: Partial<EditableApplicationFields> = {};
  const set = <K extends keyof EditableApplicationFields>(key: K, value: EditableApplicationFields[K] | undefined): void => {
    if (value !== undefined) fields[key] = value;
  };

  set("companyName", c.text(body.companyName, "companyName", MAX_SHORT_TEXT));
  set("companyWebsite", c.url(body.companyWebsite, "companyWebsite"));
  set("industry", c.text(body.industry, "industry", MAX_SHORT_TEXT));
  set("jobTitle", c.text(body.jobTitle, "jobTitle", MAX_SHORT_TEXT));
  set("jobDescription", c.text(body.jobDescription, "jobDescription", MAX_JOB_DESCRIPTION));
  set("jobLocation", c.text(body.jobLocation, "jobLocation", MAX_SHORT_TEXT));
  set("employmentType", c.enumValue(body.employmentType, "employmentType", EMPLOYMENT_TYPES));
  set("workArrangement", c.enumValue(body.workArrangement, "workArrangement", WORK_ARRANGEMENTS));
  set("salary", validateSalary(body.salary, c));
  set("jobUrl", c.url(body.jobUrl, "jobUrl"));
  set("source", c.text(body.source, "source", 100));
  if (body.priority === null) {
    c.add(`priority must be one of: ${PRIORITIES.join(", ")}`);
  } else {
    set("priority", c.enumValue(body.priority, "priority", PRIORITIES) ?? undefined);
  }
  set("tags", validateTags(body.tags, c));
  set("notes", c.text(body.notes, "notes", MAX_NOTES));
  set("contacts", validateContacts(body.contacts, c));
  set("documents", validateDocuments(body.documents, c));
  set("appliedAt", c.date(body.appliedAt, "appliedAt", { notInFutureOf: now }));

  return fields;
}

const STATUS_FIELD_HINT = "status cannot be changed here; use POST /api/v1/applications/{applicationId}/status";

export interface CreateApplicationInput {
  fields: Partial<EditableApplicationFields>;
  status: ApplicationStatus | undefined;
  jobPostingId: string | undefined;
  matchId: string | undefined;
  allowDuplicate: boolean;
}

/** SRS-005 §34.1 "required application information is validated". */
export function validateCreateApplication(input: unknown, now: Date): { problems: string[]; value: CreateApplicationInput } {
  const c = new Collector();
  const body = asBody(input, c);
  c.rejectUnknownKeys(body, [...EDITABLE_KEYS, "status", "jobPostingId", "matchId", "allowDuplicate"]);

  const fields = validateEditableFields(body, c, now);
  const status = c.enumValue(body.status, "status", INITIAL_STATUSES) ?? undefined;
  const jobPostingId = c.text(body.jobPostingId, "jobPostingId", MAX_SHORT_TEXT) ?? undefined;
  const matchId = c.text(body.matchId, "matchId", MAX_SHORT_TEXT) ?? undefined;
  if (jobPostingId && matchId) {
    c.add("Provide either jobPostingId or matchId, not both");
  }
  if (body.allowDuplicate !== undefined && typeof body.allowDuplicate !== "boolean") {
    c.add("allowDuplicate must be a boolean");
  }

  return {
    problems: c.problems,
    value: { fields, status, jobPostingId, matchId, allowDuplicate: body.allowDuplicate === true },
  };
}

export interface UpdateApplicationInput {
  fields: Partial<EditableApplicationFields>;
  version: number | undefined;
}

export function validateUpdateApplication(input: unknown, now: Date): { problems: string[]; value: UpdateApplicationInput } {
  const c = new Collector();
  const body = asBody(input, c);
  c.rejectUnknownKeys(body, [...EDITABLE_KEYS, "version"], { status: STATUS_FIELD_HINT });

  const fields = validateEditableFields(body, c, now);
  if (body.version !== undefined && (typeof body.version !== "number" || !Number.isInteger(body.version) || body.version < 1)) {
    c.add("version must be a positive integer");
  }
  if (Object.keys(body).filter((k) => k !== "version").length === 0 && c.problems.length === 0) {
    c.add("At least one field must be provided to update");
  }

  return { problems: c.problems, value: { fields, version: typeof body.version === "number" ? body.version : undefined } };
}

export interface ChangeStatusInput {
  status: ApplicationStatus;
  note: string | null;
  appliedAt: string | null;
  version: number | undefined;
}

export function validateChangeStatus(input: unknown, allStatuses: readonly ApplicationStatus[], now: Date) {
  const c = new Collector();
  const body = asBody(input, c);
  c.rejectUnknownKeys(body, ["status", "note", "appliedAt", "version"]);

  const status = c.enumValue(body.status, "status", allStatuses);
  if (body.status === undefined || body.status === null) c.add("status is required");
  const note = c.text(body.note, "note", MAX_ITEM_NOTES) ?? null;
  const appliedAt = c.date(body.appliedAt, "appliedAt", { notInFutureOf: now }) ?? null;
  if (body.version !== undefined && (typeof body.version !== "number" || !Number.isInteger(body.version) || body.version < 1)) {
    c.add("version must be a positive integer");
  }

  const value: ChangeStatusInput = {
    status: status ?? "PLANNED",
    note,
    appliedAt,
    version: typeof body.version === "number" ? body.version : undefined,
  };
  return { problems: c.problems, value };
}

export interface ActivityInput {
  type: ActivityType;
  occurredAt: string | null;
  notes: string | null;
  contactName: string | null;
}

export function validateActivity(input: unknown, now: Date): { problems: string[]; value: ActivityInput } {
  const c = new Collector();
  const body = asBody(input, c);
  c.rejectUnknownKeys(body, ["type", "occurredAt", "notes", "contactName"]);

  const type = c.enumValue(body.type, "type", ACTIVITY_TYPES);
  if (body.type === undefined || body.type === null) c.add("type is required");

  return {
    problems: c.problems,
    value: {
      type: type ?? "OTHER",
      occurredAt: c.date(body.occurredAt, "occurredAt", { notInFutureOf: now }) ?? null,
      notes: c.text(body.notes, "notes", MAX_ITEM_NOTES) ?? null,
      contactName: c.text(body.contactName, "contactName", MAX_SHORT_TEXT) ?? null,
    },
  };
}

export interface DeadlineInput {
  type: DeadlineType;
  dueAt: string;
  notes: string | null;
  contactName: string | null;
}

export function validateCreateDeadline(input: unknown): { problems: string[]; value: DeadlineInput } {
  const c = new Collector();
  const body = asBody(input, c);
  c.rejectUnknownKeys(body, ["type", "dueAt", "notes", "contactName"]);

  const type = c.enumValue(body.type, "type", DEADLINE_TYPES);
  if (body.type === undefined || body.type === null) c.add("type is required");
  // Past due dates are allowed: users may record a deadline they already missed (§12.4).
  const dueAt = c.date(body.dueAt, "dueAt");
  if (body.dueAt === undefined || body.dueAt === null) c.add("dueAt is required");

  return {
    problems: c.problems,
    value: {
      type: type ?? "OTHER",
      dueAt: dueAt ?? "",
      notes: c.text(body.notes, "notes", MAX_ITEM_NOTES) ?? null,
      contactName: c.text(body.contactName, "contactName", MAX_SHORT_TEXT) ?? null,
    },
  };
}

export interface UpdateDeadlineInput {
  dueAt: string | undefined;
  notes: string | null | undefined;
  contactName: string | null | undefined;
  completed: boolean | undefined;
}

export function validateUpdateDeadline(input: unknown): { problems: string[]; value: UpdateDeadlineInput } {
  const c = new Collector();
  const body = asBody(input, c);
  c.rejectUnknownKeys(body, ["dueAt", "notes", "contactName", "completed"]);

  if (body.dueAt === null) c.add("dueAt cannot be cleared");
  const dueAt = body.dueAt === null ? undefined : c.date(body.dueAt, "dueAt") ?? undefined;
  if (body.completed !== undefined && typeof body.completed !== "boolean") c.add("completed must be a boolean");
  if (Object.keys(body).length === 0) c.add("At least one field must be provided to update");

  return {
    problems: c.problems,
    value: {
      dueAt,
      notes: c.text(body.notes, "notes", MAX_ITEM_NOTES),
      contactName: c.text(body.contactName, "contactName", MAX_SHORT_TEXT),
      completed: typeof body.completed === "boolean" ? body.completed : undefined,
    },
  };
}
