/**
 * Brute-force protection (ARCH-007 §16, SRS-001-FR-025/026). Pure
 * functions over explicit state and an injected clock so lockout
 * behavior is deterministic and testable without real timers.
 */
export interface LockoutState {
  failedLoginCount: number;
  lockedUntil: string | null;
}

export function isLocked(state: LockoutState, now: Date): boolean {
  return state.lockedUntil !== null && new Date(state.lockedUntil).getTime() > now.getTime();
}

export function recordFailedAttempt(
  state: LockoutState,
  now: Date,
  threshold: number,
  lockDurationSeconds: number
): LockoutState {
  const failedLoginCount = state.failedLoginCount + 1;
  if (failedLoginCount >= threshold) {
    return {
      failedLoginCount,
      lockedUntil: new Date(now.getTime() + lockDurationSeconds * 1000).toISOString(),
    };
  }
  return { failedLoginCount, lockedUntil: state.lockedUntil };
}

export function recordSuccessfulLogin(): LockoutState {
  return { failedLoginCount: 0, lockedUntil: null };
}
