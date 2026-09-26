import { MemoryItem, MemoryCategory } from "../../domain/memory/types";
import { ValidationError } from "../../common/errors";
import { validateMemoryItemInput, MemoryItemInput } from "../../services/memory/validation";
import { MemoryDeps } from "./deps";

/**
 * SRS-009-FR-001..005: every item is created for exactly the calling
 * user (never a client-supplied userId), always attributed
 * `createdBy: "USER"` — this HTTP surface has no path for a caller to
 * masquerade as an AI or import source (SRS-009-SEC-007,
 * SRS-009-INT-010 "consumers SHALL NOT directly manipulate Career
 * Memory persistence" other than through this approved interface).
 *
 * SRS-009-FR-038..040: exact-duplicate creation (same category +
 * normalized content + same USER provenance) is treated as idempotent
 * — the existing item is returned rather than creating a redundant
 * copy. Items that merely look similar, or whose provenance differs,
 * are preserved as distinct per FR-039.
 *
 * Semantic conflict detection (FR-034..037) is intentionally NOT
 * implemented here — it requires interpretation that has no
 * appropriate mechanism without the (not-yet-built) AI layer, and is
 * explicitly deferred rather than faked.
 */
export class CreateMemoryItemUseCase {
  constructor(private readonly deps: MemoryDeps) {}

  async execute(userId: string, input: MemoryItemInput): Promise<MemoryItem> {
    const problems = validateMemoryItemInput(input, { requireCategoryAndContent: true });
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const category = input.category as MemoryCategory;
    const normalizedContent = input.content!.trim().toLowerCase();

    const existing = await this.deps.memoryItemRepository.findActiveDuplicate(userId, category, normalizedContent, "USER");
    if (existing) {
      return existing;
    }

    const now = this.deps.clock();
    const item: MemoryItem = {
      id: this.deps.idGenerator(),
      userId,
      category,
      content: input.content!.trim(),
      provenance: {
        sourceSubsystem: null,
        sourceRecordId: null,
        sourceTimestamp: null,
        createdBy: "USER",
      },
      confidence: (input.confidence as MemoryItem["confidence"]) ?? "HIGH",
      visibility: (input.visibility as MemoryItem["visibility"]) ?? "PRIVATE",
      status: "ACTIVE",
      supersededByItemId: null,
      version: 1,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deletedAt: null,
    };

    await this.deps.memoryItemRepository.insert(item);
    return item;
  }
}
