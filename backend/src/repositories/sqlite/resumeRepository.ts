import Database from "better-sqlite3";
import { Resume, ResumeUsage } from "../../domain/resumes/types";
import { ApplicationDocumentReference } from "../../domain/applications/types";
import { ResumeRepository } from "../resumes/types";

interface Row {
  id: string;
  user_id: string;
  label: string;
  file_name: string;
  file_type: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  is_primary: number;
  extraction_status: string;
  extraction: string | null;
  text: string | null;
  review_status: string;
  applied_to_profile_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function toDomain(row: Row): Resume {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    fileName: row.file_name,
    fileType: row.file_type as Resume["fileType"],
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    sha256: row.sha256,
    isPrimary: row.is_primary === 1,
    extractionStatus: row.extraction_status as Resume["extractionStatus"],
    extraction: row.extraction ? JSON.parse(row.extraction) : null,
    text: row.text,
    reviewStatus: row.review_status as Resume["reviewStatus"],
    appliedToProfileAt: row.applied_to_profile_at,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toRow(r: Resume) {
  return {
    id: r.id,
    userId: r.userId,
    label: r.label,
    fileName: r.fileName,
    fileType: r.fileType,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    sha256: r.sha256,
    isPrimary: r.isPrimary ? 1 : 0,
    extractionStatus: r.extractionStatus,
    extraction: r.extraction ? JSON.stringify(r.extraction) : null,
    text: r.text,
    reviewStatus: r.reviewStatus,
    appliedToProfileAt: r.appliedToProfileAt,
    version: r.version,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    deletedAt: r.deletedAt,
  };
}

interface UsageRow {
  id: string;
  company_name: string | null;
  job_title: string | null;
  status: string;
  applied_at: string | null;
  documents: string;
}

function referencesResume(documents: string, resumeId: string): boolean {
  return (JSON.parse(documents) as ApplicationDocumentReference[]).some((d) => d.type === "RESUME" && d.referenceId === resumeId);
}

export class SqliteResumeRepository implements ResumeRepository {
  constructor(private readonly db: Database.Database) {}

  private clearPrimary(userId: string, exceptId: string) {
    this.db.prepare("UPDATE resumes SET is_primary = 0 WHERE user_id = ? AND id <> ? AND is_primary = 1").run(userId, exceptId);
  }

  async create(resume: Resume, file: Buffer): Promise<void> {
    this.db.transaction(() => {
      if (resume.isPrimary) this.clearPrimary(resume.userId, resume.id);
      this.db
        .prepare(
          `INSERT INTO resumes (id, user_id, label, file_name, file_type, mime_type, size_bytes, sha256, is_primary, extraction_status, extraction, text, review_status, applied_to_profile_at, version, created_at, updated_at, deleted_at)
           VALUES (@id, @userId, @label, @fileName, @fileType, @mimeType, @sizeBytes, @sha256, @isPrimary, @extractionStatus, @extraction, @text, @reviewStatus, @appliedToProfileAt, @version, @createdAt, @updatedAt, @deletedAt)`
        )
        .run(toRow(resume));
      this.db.prepare("INSERT INTO resume_files (resume_id, content) VALUES (?, ?)").run(resume.id, file);
    })();
  }

  async findById(resumeId: string): Promise<Resume | null> {
    const row = this.db.prepare("SELECT * FROM resumes WHERE id = ?").get(resumeId) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string): Promise<Resume[]> {
    const rows = this.db
      .prepare("SELECT * FROM resumes WHERE user_id = ? AND deleted_at IS NULL ORDER BY is_primary DESC, created_at DESC")
      .all(userId) as Row[];
    return rows.map(toDomain);
  }

  async findLiveBySha(userId: string, sha256: string): Promise<Resume | null> {
    const row = this.db.prepare("SELECT * FROM resumes WHERE user_id = ? AND sha256 = ? AND deleted_at IS NULL").get(userId, sha256) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async update(resume: Resume, expectedVersion: number): Promise<boolean> {
    return this.db.transaction(() => {
      const result = this.db
        .prepare(
          `UPDATE resumes SET label = @label, is_primary = @isPrimary, review_status = @reviewStatus, applied_to_profile_at = @appliedToProfileAt,
             version = @version, updated_at = @updatedAt
           WHERE id = @id AND version = @expectedVersion AND deleted_at IS NULL`
        )
        .run({ ...toRow(resume), expectedVersion });
      if (result.changes === 1 && resume.isPrimary) this.clearPrimary(resume.userId, resume.id);
      return result.changes === 1;
    })();
  }

  async delete(resume: Resume, deletedAt: string): Promise<void> {
    this.db.transaction(() => {
      this.db
        .prepare("UPDATE resumes SET deleted_at = ?, is_primary = 0, text = NULL, extraction = NULL, updated_at = ?, version = version + 1 WHERE id = ?")
        .run(deletedAt, deletedAt, resume.id);
      // The file itself is erased, not just hidden.
      this.db.prepare("DELETE FROM resume_files WHERE resume_id = ?").run(resume.id);
      if (resume.isPrimary) {
        const next = this.db
          .prepare("SELECT id FROM resumes WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1")
          .get(resume.userId) as { id: string } | undefined;
        if (next) this.db.prepare("UPDATE resumes SET is_primary = 1 WHERE id = ?").run(next.id);
      }
    })();
  }

  async readFile(resumeId: string): Promise<Buffer | null> {
    const row = this.db.prepare("SELECT content FROM resume_files WHERE resume_id = ?").get(resumeId) as { content: Buffer } | undefined;
    return row?.content ?? null;
  }

  private usageRows(userId: string, resumeId: string | null): UsageRow[] {
    return this.db
      .prepare(
        `SELECT id, company_name, job_title, status, applied_at, documents FROM job_applications
         WHERE user_id = ? AND deleted_at IS NULL AND documents LIKE ?`
      )
      .all(userId, resumeId ? `%${resumeId}%` : '%"RESUME"%') as UsageRow[];
  }

  async usage(userId: string, resumeId: string): Promise<ResumeUsage[]> {
    return this.usageRows(userId, resumeId)
      .filter((row) => referencesResume(row.documents, resumeId))
      .map((row) => ({ applicationId: row.id, companyName: row.company_name, jobTitle: row.job_title, status: row.status, appliedAt: row.applied_at }));
  }

  async usageCounts(userId: string): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    for (const row of this.usageRows(userId, null)) {
      for (const doc of JSON.parse(row.documents) as ApplicationDocumentReference[]) {
        if (doc.type === "RESUME" && doc.referenceId) counts.set(doc.referenceId, (counts.get(doc.referenceId) ?? 0) + 1);
      }
    }
    return counts;
  }
}
