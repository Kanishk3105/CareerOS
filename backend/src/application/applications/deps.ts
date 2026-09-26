import { JobApplicationRepository } from "../../repositories/applications/types";
import { JobPostingRepository, MatchResultRepository } from "../../repositories/types";
import { AuditEventRepository } from "../../repositories/auth/types";

export interface ApplicationDeps {
  jobApplicationRepository: JobApplicationRepository;
  /** Read-only: job postings stay owned by Job Recommendation (SRS-005 §7.2). */
  jobPostingRepository: JobPostingRepository;
  /** Read-only: recommendations stay owned by Job Recommendation (SRS-005 §7.4). */
  matchResultRepository: MatchResultRepository;
  auditEventRepository: AuditEventRepository;
  clock: () => Date;
  idGenerator: () => string;
}
