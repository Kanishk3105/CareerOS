import { describe, expect, it } from "vitest";
import { validateMemoryItemInput } from "../../../src/services/memory/validation";

describe("validateMemoryItemInput", () => {
  it("requires category and content when requireCategoryAndContent is true", () => {
    const problems = validateMemoryItemInput({}, { requireCategoryAndContent: true });
    expect(problems).toContain("category is required");
    expect(problems).toContain("content is required");
  });

  it("does not require category or content for a partial update", () => {
    expect(validateMemoryItemInput({}, { requireCategoryAndContent: false })).toEqual([]);
  });

  it("rejects an invalid category", () => {
    const problems = validateMemoryItemInput(
      { category: "NOT_A_CATEGORY", content: "x" },
      { requireCategoryAndContent: true }
    );
    expect(problems.some((p) => p.includes("category must be one of"))).toBe(true);
  });

  it("rejects content longer than 2000 characters", () => {
    const problems = validateMemoryItemInput({ content: "a".repeat(2001) }, { requireCategoryAndContent: false });
    expect(problems).toContain("content must be at most 2000 characters");
  });

  it("rejects an invalid confidence value", () => {
    const problems = validateMemoryItemInput({ confidence: "SUPER_HIGH" }, { requireCategoryAndContent: false });
    expect(problems.some((p) => p.includes("confidence"))).toBe(true);
  });

  it("rejects an invalid visibility value", () => {
    const problems = validateMemoryItemInput({ visibility: "PUBLIC" }, { requireCategoryAndContent: false });
    expect(problems.some((p) => p.includes("visibility"))).toBe(true);
  });

  it("accepts a fully valid item", () => {
    const problems = validateMemoryItemInput(
      { category: "CAREER_GOALS", content: "Become a staff engineer", confidence: "HIGH", visibility: "PRIVATE" },
      { requireCategoryAndContent: true }
    );
    expect(problems).toEqual([]);
  });
});
