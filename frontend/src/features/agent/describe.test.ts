import { describe, expect, it } from "vitest";
import { describeActivity, HIDDEN_EVENTS } from "./describe";

const entry = (eventType: string, metadata: Record<string, unknown> = {}, outcome: "success" | "failure" = "success") => ({
  id: "e1",
  eventType,
  outcome,
  metadata,
  createdAt: "2026-09-01T10:00:00.000Z",
});

describe("describeActivity", () => {
  it("describes a status change and links to the application", () => {
    const d = describeActivity(entry("APPLICATION_STATUS_CHANGED", { applicationId: "app-1", fromStatus: "APPLIED", toStatus: "INTERVIEWING" }));
    expect(d).toEqual({ kind: "application", text: "Moved an application from Applied to Interviewing", href: "/app/applications/app-1", alert: false });
  });

  it("lists edited field names but nothing else", () => {
    expect(describeActivity(entry("APPLICATION_UPDATED", { applicationId: "a", fields: ["notes", "priority"] })).text).toBe(
      "Edited an application (notes, priority)"
    );
  });

  it("never links to deleted applications", () => {
    expect(describeActivity(entry("APPLICATION_DELETED", { applicationId: "gone" })).href).toBeNull();
  });

  it("flags security-relevant events", () => {
    expect(describeActivity(entry("AUTH_LOGIN_FAILURE", {}, "failure")).alert).toBe(true);
    expect(describeActivity(entry("AUTH_REFRESH_TOKEN_REUSE_DETECTED")).alert).toBe(true);
    expect(describeActivity(entry("AUTH_LOGIN_SUCCESS")).alert).toBe(false);
  });

  it("hides silent session refreshes from the trail", () => {
    expect(HIDDEN_EVENTS.has("AUTH_TOKEN_REFRESHED")).toBe(true);
  });

  it("falls back to a readable label for unknown events", () => {
    expect(describeActivity(entry("SOMETHING_NEW")).text).toBe("something new");
  });
});
