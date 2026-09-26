import Database from "better-sqlite3";
import { JobPosting, JobStatus } from "../../domain/matching/types";
import { JobListQuery, JobPostingRepository } from "../types";

interface Row {
  id: string;
  title: string;
  company: string;
  location: string;
  employment_type: string;
  required_skills: string;
  preferred_skills: string;
  min_experience_years: number | null;
  status: string;
  source: string;
  version: number;
  updated_at: string;
}

function toDomain(row: Row): JobPosting {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    employmentType: row.employment_type,
    requiredSkills: JSON.parse(row.required_skills),
    preferredSkills: JSON.parse(row.preferred_skills),
    minExperienceYears: row.min_experience_years,
    status: row.status as JobStatus,
    source: row.source,
    version: row.version,
    updatedAt: row.updated_at,
  };
}

export class SqliteJobPostingRepository implements JobPostingRepository {
  constructor(private readonly db: Database.Database) {}

  async findById(jobId: string): Promise<JobPosting | null> {
    const row = this.db.prepare("SELECT * FROM job_postings WHERE id = ?").get(jobId) as
      | Row
      | undefined;
    return row ? toDomain(row) : null;
  }

  async list(query: JobListQuery): Promise<{ items: JobPosting[]; total: number }> {
    const clauses = ["status = 'ACTIVE'"];
    const params: unknown[] = [];
    if (query.search) {
      clauses.push(
        "LOWER(title || ' ' || company || ' ' || location || ' ' || required_skills || ' ' || preferred_skills) LIKE ? ESCAPE '\\'"
      );
      params.push(`%${query.search.trim().toLowerCase().replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`);
    }
    const where = clauses.join(" AND ");
    const total = (this.db.prepare(`SELECT COUNT(*) AS total FROM job_postings WHERE ${where}`).get(...params) as { total: number }).total;
    const rows = this.db
      .prepare(`SELECT * FROM job_postings WHERE ${where} ORDER BY updated_at DESC, id ASC LIMIT ? OFFSET ?`)
      .all(...params, query.pageSize, (query.page - 1) * query.pageSize) as Row[];
    return { items: rows.map(toDomain), total };
  }

  upsert(job: JobPosting): void {
    this.db
      .prepare(
        `INSERT INTO job_postings (id, title, company, location, employment_type, required_skills, preferred_skills, min_experience_years, status, source, version, updated_at)
         VALUES (@id, @title, @company, @location, @employmentType, @requiredSkills, @preferredSkills, @minExperienceYears, @status, @source, @version, @updatedAt)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           company = excluded.company,
           location = excluded.location,
           employment_type = excluded.employment_type,
           required_skills = excluded.required_skills,
           preferred_skills = excluded.preferred_skills,
           min_experience_years = excluded.min_experience_years,
           status = excluded.status,
           source = excluded.source,
           version = excluded.version,
           updated_at = excluded.updated_at`
      )
      .run({
        id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        employmentType: job.employmentType,
        requiredSkills: JSON.stringify(job.requiredSkills),
        preferredSkills: JSON.stringify(job.preferredSkills),
        minExperienceYears: job.minExperienceYears,
        status: job.status,
        source: job.source,
        version: job.version,
        updatedAt: job.updatedAt,
      });
  }
}
