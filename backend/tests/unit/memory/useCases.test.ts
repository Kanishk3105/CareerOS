import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteMemoryItemRepository } from "../../../src/repositories/sqlite/memoryItemRepository";
import { CreateMemoryItemUseCase } from "../../../src/application/memory/createMemoryItemUseCase";
import { ListMemoryItemsUseCase, GetConsumerContextUseCase } from "../../../src/application/memory/listMemoryItemsUseCase";
import { UpdateMemoryItemUseCase } from "../../../src/application/memory/updateMemoryItemUseCase";
import { DeleteMemoryItemUseCase } from "../../../src/application/memory/deleteMemoryItemUseCase";
import { NotFoundError, ValidationError } from "../../../src/common/errors";
import { MemoryDeps } from "../../../src/application/memory/deps";

describe("Career Memory use cases", () => {
  let db: Database.Database;
  let deps: MemoryDeps;

  beforeEach(() => {
    db = createDatabase(":memory:");
    let counter = 0;
    deps = {
      memoryItemRepository: new SqliteMemoryItemRepository(db),
      clock: () => new Date("2026-01-01T00:00:00.000Z"),
      idGenerator: () => `item-${++counter}`,
    };
  });

  afterEach(() => db.close());

  describe("CreateMemoryItemUseCase", () => {
    it("creates an item scoped to the given user, always attributed to USER", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-1", {
        category: "CAREER_GOALS",
        content: "Become a staff engineer",
      });
      expect(item.userId).toBe("user-1");
      expect(item.provenance.createdBy).toBe("USER");
      expect(item.status).toBe("ACTIVE");
    });

    it("defaults to PRIVATE visibility and HIGH confidence", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-1", {
        category: "SKILLS",
        content: "Python",
      });
      expect(item.visibility).toBe("PRIVATE");
      expect(item.confidence).toBe("HIGH");
    });

    it("rejects invalid input", async () => {
      await expect(new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS" })).rejects.toThrow(
        ValidationError
      );
    });

    it("treats an exact duplicate (same category, content, USER provenance) as idempotent", async () => {
      const useCase = new CreateMemoryItemUseCase(deps);
      const first = await useCase.execute("user-1", { category: "SKILLS", content: "Python" });
      const second = await useCase.execute("user-1", { category: "SKILLS", content: "  python  " });
      expect(second.id).toBe(first.id);
    });

    it("does not dedupe across different categories or different users", async () => {
      const useCase = new CreateMemoryItemUseCase(deps);
      const a = await useCase.execute("user-1", { category: "SKILLS", content: "Python" });
      const b = await useCase.execute("user-1", { category: "TECHNOLOGIES", content: "Python" });
      const c = await useCase.execute("user-2", { category: "SKILLS", content: "Python" });
      expect(a.id).not.toBe(b.id);
      expect(a.id).not.toBe(c.id);
    });
  });

  describe("ListMemoryItemsUseCase", () => {
    it("returns only the requesting user's items", async () => {
      await new CreateMemoryItemUseCase(deps).execute("user-a", { category: "SKILLS", content: "Go" });
      await new CreateMemoryItemUseCase(deps).execute("user-b", { category: "SKILLS", content: "Rust" });

      const itemsA = await new ListMemoryItemsUseCase(deps).execute("user-a", {});
      expect(itemsA).toHaveLength(1);
      expect(itemsA[0]!.content).toBe("Go");
    });

    it("filters by category", async () => {
      await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "CAREER_GOALS", content: "Grow" });

      const items = await new ListMemoryItemsUseCase(deps).execute("user-1", { category: "SKILLS" });
      expect(items).toHaveLength(1);
      expect(items[0]!.category).toBe("SKILLS");
    });

    it("rejects an invalid category filter", async () => {
      await expect(new ListMemoryItemsUseCase(deps).execute("user-1", { category: "NOPE" })).rejects.toThrow(
        ValidationError
      );
    });

    it("never returns deleted items", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      await new DeleteMemoryItemUseCase(deps).execute("user-1", item.id);

      const items = await new ListMemoryItemsUseCase(deps).execute("user-1", {});
      expect(items).toHaveLength(0);
    });
  });

  describe("GetConsumerContextUseCase", () => {
    it("excludes PRIVATE items from consumer context", async () => {
      await new CreateMemoryItemUseCase(deps).execute("user-1", {
        category: "SKILLS",
        content: "Secret",
        visibility: "PRIVATE",
      });
      await new CreateMemoryItemUseCase(deps).execute("user-1", {
        category: "SKILLS",
        content: "Shareable",
        visibility: "AI_CONTEXT",
      });

      const context = await new GetConsumerContextUseCase(deps).execute("user-1");
      expect(context.map((i) => i.content)).toEqual(["Shareable"]);
    });

    it("never returns another user's items", async () => {
      await new CreateMemoryItemUseCase(deps).execute("user-a", {
        category: "SKILLS",
        content: "Go",
        visibility: "AI_CONTEXT",
      });
      const context = await new GetConsumerContextUseCase(deps).execute("user-b");
      expect(context).toHaveLength(0);
    });
  });

  describe("UpdateMemoryItemUseCase", () => {
    it("supersedes the old item and returns a new active one with the revised content", async () => {
      const original = await new CreateMemoryItemUseCase(deps).execute("user-1", {
        category: "SKILLS",
        content: "Python 2",
      });
      const updated = await new UpdateMemoryItemUseCase(deps).execute("user-1", original.id, {
        content: "Python 3",
      });

      expect(updated.id).not.toBe(original.id);
      expect(updated.content).toBe("Python 3");
      expect(updated.status).toBe("ACTIVE");

      const oldRecord = await deps.memoryItemRepository.findById(original.id);
      expect(oldRecord?.status).toBe("SUPERSEDED");
      expect(oldRecord?.supersededByItemId).toBe(updated.id);
      // The old value is preserved, not overwritten (auditability).
      expect(oldRecord?.content).toBe("Python 2");
    });

    it("rejects updating another user's item (ownership isolation)", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-a", {
        category: "SKILLS",
        content: "Go",
      });
      await expect(
        new UpdateMemoryItemUseCase(deps).execute("user-b", item.id, { content: "Hijacked" })
      ).rejects.toThrow(NotFoundError);
    });

    it("rejects updating an item that is already superseded", async () => {
      const original = await new CreateMemoryItemUseCase(deps).execute("user-1", {
        category: "SKILLS",
        content: "Python 2",
      });
      await new UpdateMemoryItemUseCase(deps).execute("user-1", original.id, { content: "Python 3" });

      await expect(
        new UpdateMemoryItemUseCase(deps).execute("user-1", original.id, { content: "Python 4" })
      ).rejects.toThrow(ValidationError);
    });

    it("rejects an update with no fields", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      await expect(new UpdateMemoryItemUseCase(deps).execute("user-1", item.id, {})).rejects.toThrow(
        ValidationError
      );
    });

    it("returns NotFoundError for a nonexistent item", async () => {
      await expect(
        new UpdateMemoryItemUseCase(deps).execute("user-1", "does-not-exist", { content: "x" })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("DeleteMemoryItemUseCase", () => {
    it("soft-deletes an item so it is excluded from listings but still exists in storage", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      await new DeleteMemoryItemUseCase(deps).execute("user-1", item.id);

      const stored = await deps.memoryItemRepository.findById(item.id);
      expect(stored?.status).toBe("DELETED");
      expect(stored?.deletedAt).not.toBeNull();
    });

    it("rejects deleting another user's item", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-a", { category: "SKILLS", content: "Go" });
      await expect(new DeleteMemoryItemUseCase(deps).execute("user-b", item.id)).rejects.toThrow(NotFoundError);
    });

    it("does not resurrect a deleted item when the same content is created again -- it becomes a new item", async () => {
      const first = await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      await new DeleteMemoryItemUseCase(deps).execute("user-1", first.id);

      const second = await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      expect(second.id).not.toBe(first.id);
      expect(second.status).toBe("ACTIVE");
    });

    it("rejects deleting an item twice", async () => {
      const item = await new CreateMemoryItemUseCase(deps).execute("user-1", { category: "SKILLS", content: "Go" });
      await new DeleteMemoryItemUseCase(deps).execute("user-1", item.id);
      await expect(new DeleteMemoryItemUseCase(deps).execute("user-1", item.id)).rejects.toThrow(NotFoundError);
    });
  });
});
