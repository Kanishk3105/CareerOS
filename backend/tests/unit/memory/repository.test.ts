import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteMemoryItemRepository } from "../../../src/repositories/sqlite/memoryItemRepository";
import { MemoryItem } from "../../../src/domain/memory/types";

function makeItem(overrides: Partial<MemoryItem> = {}): MemoryItem {
  return {
    id: "item-1",
    userId: "user-1",
    category: "SKILLS",
    content: "Python",
    provenance: { sourceSubsystem: null, sourceRecordId: null, sourceTimestamp: null, createdBy: "USER" },
    confidence: "HIGH",
    visibility: "PRIVATE",
    status: "ACTIVE",
    supersededByItemId: null,
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("SqliteMemoryItemRepository", () => {
  let db: Database.Database;
  let repo: SqliteMemoryItemRepository;

  beforeEach(() => {
    db = createDatabase(":memory:");
    repo = new SqliteMemoryItemRepository(db);
  });

  afterEach(() => db.close());

  it("round-trips an item by id", async () => {
    const item = makeItem();
    await repo.insert(item);
    expect(await repo.findById("item-1")).toEqual(item);
  });

  it("returns null for an unknown id", async () => {
    expect(await repo.findById("nope")).toBeNull();
  });

  it("persists updates", async () => {
    await repo.insert(makeItem());
    await repo.update(makeItem({ status: "SUPERSEDED", supersededByItemId: "item-2" }));
    const found = await repo.findById("item-1");
    expect(found?.status).toBe("SUPERSEDED");
    expect(found?.supersededByItemId).toBe("item-2");
  });

  it("lists only the given user's items, excluding deleted ones by default", async () => {
    await repo.insert(makeItem({ id: "a", userId: "user-1" }));
    await repo.insert(makeItem({ id: "b", userId: "user-1", status: "DELETED" }));
    await repo.insert(makeItem({ id: "c", userId: "user-2" }));

    const items = await repo.listByUser("user-1");
    expect(items.map((i) => i.id)).toEqual(["a"]);
  });

  it("includes deleted items when includeDeleted is set", async () => {
    await repo.insert(makeItem({ id: "a", status: "DELETED" }));
    const items = await repo.listByUser("user-1", { includeDeleted: true });
    expect(items).toHaveLength(1);
  });

  it("filters by category and visibility", async () => {
    await repo.insert(makeItem({ id: "a", category: "SKILLS", visibility: "PRIVATE" }));
    await repo.insert(makeItem({ id: "b", category: "CAREER_GOALS", visibility: "AI_CONTEXT" }));

    expect((await repo.listByUser("user-1", { categories: ["SKILLS"] })).map((i) => i.id)).toEqual(["a"]);
    expect((await repo.listByUser("user-1", { visibilities: ["AI_CONTEXT"] })).map((i) => i.id)).toEqual(["b"]);
  });

  it("orders results by most recently updated first", async () => {
    await repo.insert(makeItem({ id: "old", updatedAt: "2026-01-01T00:00:00.000Z" }));
    await repo.insert(makeItem({ id: "new", updatedAt: "2026-06-01T00:00:00.000Z" }));
    const items = await repo.listByUser("user-1");
    expect(items.map((i) => i.id)).toEqual(["new", "old"]);
  });

  describe("findActiveDuplicate", () => {
    it("finds a case/whitespace-insensitive exact match among active USER items", async () => {
      await repo.insert(makeItem({ content: "Python" }));
      const found = await repo.findActiveDuplicate("user-1", "SKILLS", "python", "USER");
      expect(found?.id).toBe("item-1");
    });

    it("ignores non-active items", async () => {
      await repo.insert(makeItem({ status: "DELETED" }));
      expect(await repo.findActiveDuplicate("user-1", "SKILLS", "python", "USER")).toBeNull();
    });

    it("ignores items from a different category", async () => {
      await repo.insert(makeItem({ category: "TECHNOLOGIES" }));
      expect(await repo.findActiveDuplicate("user-1", "SKILLS", "python", "USER")).toBeNull();
    });

    it("ignores items with different provenance.createdBy", async () => {
      await repo.insert(makeItem({ provenance: { sourceSubsystem: null, sourceRecordId: null, sourceTimestamp: null, createdBy: "AI" } }));
      expect(await repo.findActiveDuplicate("user-1", "SKILLS", "python", "USER")).toBeNull();
    });
  });
});
