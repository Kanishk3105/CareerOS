import { MemoryItemRepository } from "../../repositories/memory/types";

export interface MemoryDeps {
  memoryItemRepository: MemoryItemRepository;
  clock: () => Date;
  idGenerator: () => string;
}
