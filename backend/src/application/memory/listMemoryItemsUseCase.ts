import { MemoryCategory, MemoryItem, MemoryVisibility } from "../../domain/memory/types";
import { ValidationError } from "../../common/errors";
import { MEMORY_CATEGORIES } from "../../services/memory/validation";
import { MemoryDeps } from "./deps";

export interface ListMemoryItemsInput {
  category?: string | undefined;
}

/**
 * SRS-009-FR-006..010: returns only the requesting user's own items
 * (never another user's), optionally filtered by category (FR-008,
 * the "requested context" relevance signal from FR-029). Deleted
 * items never appear (FR-017). Sorted by recency (updatedAt desc) as
 * the deterministic relevance signal — see class doc on
 * CreateMemoryItemUseCase for what's deliberately not implemented.
 */
export class ListMemoryItemsUseCase {
  constructor(private readonly deps: MemoryDeps) {}

  async execute(userId: string, input: ListMemoryItemsInput): Promise<MemoryItem[]> {
    let categories: MemoryCategory[] | undefined;
    if (input.category) {
      if (!MEMORY_CATEGORIES.includes(input.category as MemoryCategory)) {
        throw new ValidationError(`category must be one of: ${MEMORY_CATEGORIES.join(", ")}`);
      }
      categories = [input.category as MemoryCategory];
    }
    return this.deps.memoryItemRepository.listByUser(userId, { categories });
  }
}

/**
 * Internal, non-HTTP consumer boundary for other CareerOS modules
 * (SRS-009-AI-001..004, SRS-009-INT-009: "approved APIs or service
 * interfaces"). PRIVATE items are never included — only content the
 * user has marked AI_CONTEXT or SHARED leaves this module.
 */
export class GetConsumerContextUseCase {
  constructor(private readonly deps: MemoryDeps) {}

  async execute(userId: string, categories?: MemoryCategory[]): Promise<MemoryItem[]> {
    const visibilities: MemoryVisibility[] = ["AI_CONTEXT", "SHARED"];
    return this.deps.memoryItemRepository.listByUser(userId, { categories, visibilities });
  }
}
