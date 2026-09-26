import { describe, expect, it } from "vitest";
import {
  isLocked,
  recordFailedAttempt,
  recordSuccessfulLogin,
  LockoutState,
} from "../../../src/services/auth/lockoutService";

describe("lockoutService", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");

  it("is not locked with no prior lockout state", () => {
    expect(isLocked({ failedLoginCount: 0, lockedUntil: null }, now)).toBe(false);
  });

  it("does not lock before the threshold is reached", () => {
    let state: LockoutState = { failedLoginCount: 0, lockedUntil: null };
    for (let i = 0; i < 4; i++) {
      state = recordFailedAttempt(state, now, 5, 900);
    }
    expect(state.failedLoginCount).toBe(4);
    expect(state.lockedUntil).toBeNull();
    expect(isLocked(state, now)).toBe(false);
  });

  it("locks exactly at the threshold, for the configured duration", () => {
    let state: LockoutState = { failedLoginCount: 0, lockedUntil: null };
    for (let i = 0; i < 5; i++) {
      state = recordFailedAttempt(state, now, 5, 900);
    }
    expect(state.failedLoginCount).toBe(5);
    expect(isLocked(state, now)).toBe(true);
    expect(new Date(state.lockedUntil!).getTime()).toBe(now.getTime() + 900_000);
  });

  it("reports unlocked once the lockout window has elapsed", () => {
    const state = { failedLoginCount: 5, lockedUntil: new Date(now.getTime() + 900_000).toISOString() };
    const later = new Date(now.getTime() + 900_001);
    expect(isLocked(state, later)).toBe(false);
  });

  it("resets failed count and lock on a successful login", () => {
    expect(recordSuccessfulLogin()).toEqual({ failedLoginCount: 0, lockedUntil: null });
  });
});
