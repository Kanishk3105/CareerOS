/**
 * Domain types for the Career Memory module (ARCH-009, SRS-009).
 *
 * Unlike User Profile (one structured document per user), Career
 * Memory is a collection of small, independently provenanced memory
 * items per user (SRS-009 §7: "Memory Item — An individual persisted
 * unit of career memory").
 */

export type MemoryCategory =
  | "CAREER_GOALS"
  | "SKILLS"
  | "TECHNOLOGIES"
  | "EXPERIENCE"
  | "EDUCATION"
  | "ACHIEVEMENTS"
  | "PREFERENCES"
  | "JOB_PREFERENCES"
  | "INTERVIEW_HISTORY"
  | "CAREER_INTERESTS"
  | "PROFESSIONAL_OBJECTIVES"
  | "CAREER_DECISIONS"
  | "LEARNING_OBJECTIVES"
  | "USER_PROVIDED_FACT";

export type MemoryCreatedBy = "USER" | "AI" | "IMPORT" | "SYSTEM";
export type MemoryConfidence = "LOW" | "MEDIUM" | "HIGH";

/**
 * SRS-009-FR-045 / AI-002..004: PRIVATE items are never handed to any
 * downstream consumer (AI or otherwise) — only the owning user sees
 * them. AI_CONTEXT items may be included in controlled AI context.
 */
export type MemoryVisibility = "PRIVATE" | "AI_CONTEXT" | "SHARED";

/** SRS-009 §23. CREATED/UPDATED are transient events (see timestamps), not stored states. */
export type MemoryStatus = "ACTIVE" | "SUPERSEDED" | "ARCHIVED" | "DELETED";

export interface MemoryProvenance {
  sourceSubsystem: string | null;
  sourceRecordId: string | null;
  sourceTimestamp: string | null;
  createdBy: MemoryCreatedBy;
}

export interface MemoryItem {
  id: string;
  userId: string;
  category: MemoryCategory;
  content: string;
  provenance: MemoryProvenance;
  confidence: MemoryConfidence;
  visibility: MemoryVisibility;
  status: MemoryStatus;
  supersededByItemId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
