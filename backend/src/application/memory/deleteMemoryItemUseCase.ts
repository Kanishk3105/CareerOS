import { NotFoundError } from "../../common/errors";
import { MemoryDeps } from "./deps";

/**
 * SRS-009-FR-016..019: soft delete — the item stops appearing in
 * normal retrieval (FR-017) but the record itself is retained (not
 * hard-deleted), and dedup only matches ACTIVE items, so it cannot be
 * silently resurrected by a later create (FR-019).
 */
export class DeleteMemoryItemUseCase {
  constructor(private readonly deps: MemoryDeps) {}

  async execute(userId: string, itemId: string): Promise<void> {
    const existing = await this.deps.memoryItemRepository.findById(itemId);
    if (!existing || existing.userId !== userId || existing.status === "DELETED") {
      throw new NotFoundError("Memory item not found");
    }

    const now = this.deps.clock();
    await this.deps.memoryItemRepository.update({
      ...existing,
      status: "DELETED",
      deletedAt: now.toISOString(),
      updatedAt: now.toISOString(),
      version: existing.version + 1,
    });
  }
}
