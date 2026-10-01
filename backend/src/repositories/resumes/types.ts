import { Resume, ResumeUsage } from "../../domain/resumes/types";

export interface ResumeRepository {
  /** Inserts the resume and its file in one transaction; when `isPrimary`, clears the flag on the user's other resumes. */
  create(resume: Resume, file: Buffer): Promise<void>;
  findById(resumeId: string): Promise<Resume | null>;
  listByUser(userId: string): Promise<Resume[]>;
  findLiveBySha(userId: string, sha256: string): Promise<Resume | null>;
  /** Version-guarded; returns false when another write got there first. Keeps a single primary per user. */
  update(resume: Resume, expectedVersion: number): Promise<boolean>;
  /** Soft-deletes the record and erases the stored file; promotes the newest remaining resume to primary if needed. */
  delete(resume: Resume, deletedAt: string): Promise<void>;
  readFile(resumeId: string): Promise<Buffer | null>;
  /** Live applications whose documents reference this resume. */
  usage(userId: string, resumeId: string): Promise<ResumeUsage[]>;
  /** Usage counts for all of a user's resumes in one query. */
  usageCounts(userId: string): Promise<Map<string, number>>;
}
