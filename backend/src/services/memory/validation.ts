import { MemoryCategory, MemoryConfidence, MemoryVisibility } from "../../domain/memory/types";

export const MEMORY_CATEGORIES: MemoryCategory[] = [
  "CAREER_GOALS",
  "SKILLS",
  "TECHNOLOGIES",
  "EXPERIENCE",
  "EDUCATION",
  "ACHIEVEMENTS",
  "PREFERENCES",
  "JOB_PREFERENCES",
  "INTERVIEW_HISTORY",
  "CAREER_INTERESTS",
  "PROFESSIONAL_OBJECTIVES",
  "CAREER_DECISIONS",
  "LEARNING_OBJECTIVES",
  "USER_PROVIDED_FACT",
];
const CONFIDENCES: MemoryConfidence[] = ["LOW", "MEDIUM", "HIGH"];
const VISIBILITIES: MemoryVisibility[] = ["PRIVATE", "AI_CONTEXT", "SHARED"];

export interface MemoryItemInput {
  category?: string;
  content?: string;
  confidence?: string;
  visibility?: string;
}

/** SRS-009-DATA-001..004: required fields and enum validation for a memory item. */
export function validateMemoryItemInput(input: MemoryItemInput, opts: { requireCategoryAndContent: boolean }): string[] {
  const problems: string[] = [];

  if (opts.requireCategoryAndContent && !input.category) {
    problems.push("category is required");
  }
  if (input.category && !MEMORY_CATEGORIES.includes(input.category as MemoryCategory)) {
    problems.push(`category must be one of: ${MEMORY_CATEGORIES.join(", ")}`);
  }
  if (opts.requireCategoryAndContent && !input.content?.trim()) {
    problems.push("content is required");
  }
  if (input.content !== undefined && input.content.length > 2000) {
    problems.push("content must be at most 2000 characters");
  }
  if (input.confidence && !CONFIDENCES.includes(input.confidence as MemoryConfidence)) {
    problems.push(`confidence must be one of: ${CONFIDENCES.join(", ")}`);
  }
  if (input.visibility && !VISIBILITIES.includes(input.visibility as MemoryVisibility)) {
    problems.push(`visibility must be one of: ${VISIBILITIES.join(", ")}`);
  }

  return problems;
}
