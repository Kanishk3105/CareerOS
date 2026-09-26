import { MemoryCategory, MemoryItem, MemoryVisibility } from "../../domain/memory/types";

export interface MemoryListFilter {
  categories?: MemoryCategory[] | undefined;
  visibilities?: MemoryVisibility[] | undefined;
  includeDeleted?: boolean | undefined;
}

export interface MemoryItemRepository {
  insert(item: MemoryItem): Promise<void>;
  findById(itemId: string): Promise<MemoryItem | null>;
  update(item: MemoryItem): Promise<void>;
  listByUser(userId: string, filter?: MemoryListFilter): Promise<MemoryItem[]>;
  findActiveDuplicate(
    userId: string,
    category: MemoryCategory,
    normalizedContent: string,
    createdBy: string
  ): Promise<MemoryItem | null>;
}
