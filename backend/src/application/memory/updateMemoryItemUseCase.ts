import { MemoryItem } from "../../domain/memory/types";
import { NotFoundError, ValidationError } from "../../common/errors";
import { validateMemoryItemInput, MemoryItemInput } from "../../services/memory/validation";
import { MemoryDeps } from "./deps";

/**
 * SRS-009-FR-011..015 + §23 lifecycle: an update does not mutate the
 * existing record in place. It creates a new ACTIVE item carrying the
 * revised fact and marks the old one SUPERSEDED (pointing at the new
 * item's id), preserving the prior value and its provenance rather
 * than destructively overwriting it (FR-014 auditability, FR-026
 * "SHALL NOT silently replace... records").
 */
export class UpdateMemoryItemUseCase {
  constructor(private readonly deps: MemoryDeps) {}

  async execute(userId: string, itemId: string, input: MemoryItemInput): Promise<MemoryItem> {
    const existing = await this.deps.memoryItemRepository.findById(itemId);
    if (!existing || existing.userId !== userId || existing.status === "DELETED") {
      throw new NotFoundError("Memory item not found");
    }
    if (existing.status !== "ACTIVE") {
      throw new ValidationError("Only active memory items can be updated");
    }
    if (
      input.category === undefined &&
      input.content === undefined &&
      input.confidence === undefined &&
      input.visibility === undefined
    ) {
      throw new ValidationError("At least one field must be provided to update");
    }

    const problems = validateMemoryItemInput(input, { requireCategoryAndContent: false });
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const now = this.deps.clock();
    const revised: MemoryItem = {
      id: this.deps.idGenerator(),
      userId,
      category: (input.category as MemoryItem["category"]) ?? existing.category,
      content: input.content !== undefined ? input.content.trim() : existing.content,
      provenance: { ...existing.provenance, createdBy: "USER" },
      confidence: (input.confidence as MemoryItem["confidence"]) ?? existing.confidence,
      visibility: (input.visibility as MemoryItem["visibility"]) ?? existing.visibility,
      status: "ACTIVE",
      supersededByItemId: null,
      version: existing.version + 1,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      deletedAt: null,
    };

    await this.deps.memoryItemRepository.insert(revised);
    await this.deps.memoryItemRepository.update({
      ...existing,
      status: "SUPERSEDED",
      supersededByItemId: revised.id,
      updatedAt: now.toISOString(),
    });

    return revised;
  }
}
