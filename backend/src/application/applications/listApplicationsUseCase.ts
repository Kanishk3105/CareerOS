import { ApplicationPriority, ApplicationStatus, JobApplication } from "../../domain/applications/types";
import { ValidationError } from "../../common/errors";
import { ApplicationListQuery, ApplicationSortField, SortOrder } from "../../repositories/applications/types";
import { APPLICATION_STATUSES } from "../../services/applications/statusTransitions";
import { EMPLOYMENT_TYPES, PRIORITIES, WORK_ARRANGEMENTS } from "../../services/applications/validation";
import { ApplicationDeps } from "./deps";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

const SORT_FIELDS: ApplicationSortField[] = [
  "createdAt",
  "updatedAt",
  "lastActivityAt",
  "appliedAt",
  "company",
  "status",
  "priority",
  "nextDeadline",
];

/** Newest/most-urgent first for time and priority; natural reading order for the rest. */
const DEFAULT_ORDER: Record<ApplicationSortField, SortOrder> = {
  createdAt: "desc",
  updatedAt: "desc",
  lastActivityAt: "desc",
  appliedAt: "desc",
  company: "asc",
  status: "asc",
  priority: "desc",
  nextDeadline: "asc",
};

const ALLOWED_PARAMS = [
  "page",
  "pageSize",
  "sort",
  "order",
  "search",
  "status",
  "priority",
  "tag",
  "company",
  "employmentType",
  "workArrangement",
  "appliedFrom",
  "appliedTo",
  "includeArchived",
];

export interface ApplicationPage {
  items: JobApplication[];
  page: number;
  pageSize: number;
  total: number;
}

function single(query: Record<string, unknown>, key: string, problems: string[]): string | undefined {
  const value = query[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    problems.push(`${key} must be a single value (use commas to pass several)`);
    return undefined;
  }
  return value;
}

function positiveInt(raw: string | undefined, key: string, fallback: number, problems: string[]): number {
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw) || Number(raw) < 1) {
    problems.push(`${key} must be a positive integer`);
    return fallback;
  }
  return Number(raw);
}

function enumList<T extends string>(raw: string | undefined, key: string, allowed: readonly T[], problems: string[]): T[] | undefined {
  if (raw === undefined) return undefined;
  const values = raw.split(",").map((v) => v.trim()).filter((v) => v !== "");
  const invalid = values.filter((v) => !allowed.includes(v as T));
  if (values.length === 0 || invalid.length > 0) {
    problems.push(`${key} must be a comma-separated list of: ${allowed.join(", ")}`);
    return undefined;
  }
  return values as T[];
}

function dateBound(raw: string | undefined, key: string, endOfDay: boolean, problems: string[]): string | undefined {
  if (raw === undefined) return undefined;
  const parsed = new Date(raw);
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw) || Number.isNaN(parsed.getTime())) {
    problems.push(`${key} must be an ISO 8601 date or datetime`);
    return undefined;
  }
  // A bare date as the upper bound means "through the end of that day".
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed.toISOString();
}

function boundedText(raw: string | undefined, key: string, problems: string[]): string | undefined {
  if (raw === undefined) return undefined;
  const trimmed = raw.trim();
  if (trimmed.length > 200) {
    problems.push(`${key} must be at most 200 characters`);
    return undefined;
  }
  return trimmed === "" ? undefined : trimmed;
}

/** Parses and validates list query parameters (ARCH-006 §35–38). Unknown parameters are rejected, not ignored. */
export function parseApplicationListQuery(query: Record<string, unknown>): ApplicationListQuery {
  const problems: string[] = [];
  for (const key of Object.keys(query)) {
    if (!ALLOWED_PARAMS.includes(key)) problems.push(`Unknown query parameter: ${key}`);
  }

  const sortRaw = single(query, "sort", problems);
  let sort: ApplicationSortField = "createdAt";
  if (sortRaw !== undefined) {
    if (SORT_FIELDS.includes(sortRaw as ApplicationSortField)) sort = sortRaw as ApplicationSortField;
    else problems.push(`sort must be one of: ${SORT_FIELDS.join(", ")}`);
  }
  const orderRaw = single(query, "order", problems);
  let order = DEFAULT_ORDER[sort];
  if (orderRaw !== undefined) {
    if (orderRaw === "asc" || orderRaw === "desc") order = orderRaw;
    else problems.push("order must be asc or desc");
  }

  const pageSize = positiveInt(single(query, "pageSize", problems), "pageSize", DEFAULT_PAGE_SIZE, problems);
  if (pageSize > MAX_PAGE_SIZE) problems.push(`pageSize must be at most ${MAX_PAGE_SIZE}`);

  const includeArchivedRaw = single(query, "includeArchived", problems);
  if (includeArchivedRaw !== undefined && includeArchivedRaw !== "true" && includeArchivedRaw !== "false") {
    problems.push("includeArchived must be true or false");
  }

  const employmentType = single(query, "employmentType", problems);
  if (employmentType !== undefined && !EMPLOYMENT_TYPES.includes(employmentType as never)) {
    problems.push(`employmentType must be one of: ${EMPLOYMENT_TYPES.join(", ")}`);
  }
  const workArrangement = single(query, "workArrangement", problems);
  if (workArrangement !== undefined && !WORK_ARRANGEMENTS.includes(workArrangement as never)) {
    problems.push(`workArrangement must be one of: ${WORK_ARRANGEMENTS.join(", ")}`);
  }

  const parsed: ApplicationListQuery = {
    search: boundedText(single(query, "search", problems), "search", problems),
    statuses: enumList<ApplicationStatus>(single(query, "status", problems), "status", APPLICATION_STATUSES, problems),
    priorities: enumList<ApplicationPriority>(single(query, "priority", problems), "priority", PRIORITIES, problems),
    tag: boundedText(single(query, "tag", problems), "tag", problems),
    company: boundedText(single(query, "company", problems), "company", problems),
    employmentType: employmentType as ApplicationListQuery["employmentType"],
    workArrangement: workArrangement as ApplicationListQuery["workArrangement"],
    appliedFrom: dateBound(single(query, "appliedFrom", problems), "appliedFrom", false, problems),
    appliedTo: dateBound(single(query, "appliedTo", problems), "appliedTo", true, problems),
    includeArchived: includeArchivedRaw === "true",
    sort,
    order,
    page: positiveInt(single(query, "page", problems), "page", 1, problems),
    pageSize,
  };

  if (problems.length > 0) {
    throw new ValidationError(problems.join("; "));
  }
  return parsed;
}

/** SRS-005-FR-010, §17–19: search/filter/sort over the requesting user's applications only (§17.2). */
export class ListApplicationsUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, query: Record<string, unknown>): Promise<ApplicationPage> {
    const parsed = parseApplicationListQuery(query);
    const result = await this.deps.jobApplicationRepository.list(userId, parsed);
    return { items: result.items, page: parsed.page, pageSize: parsed.pageSize, total: result.total };
  }
}
