import { describe, expect, it } from "vitest";
import { safeNext } from "./AuthLayout";

describe("safeNext (post-login redirect)", () => {
  it("accepts same-site paths", () => {
    expect(safeNext("/app/applications?status=APPLIED")).toBe("/app/applications?status=APPLIED");
  });

  it("rejects anything that could leave the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", ""]) {
      expect(safeNext(bad)).toBe("/app");
    }
    expect(safeNext(null)).toBe("/app");
  });
});
