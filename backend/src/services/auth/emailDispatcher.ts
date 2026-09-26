import { User } from "../../domain/auth/types";

/**
 * Delivery boundary for security-sensitive emails (ARCH-007 §29, §141).
 * The real Notification module (ARCH-011) does not exist yet, so this
 * is deliberately a narrow seam: production wiring can swap in a real
 * provider-backed implementation later without touching use-case logic.
 */
export interface EmailDispatcher {
  sendVerificationEmail(user: User, rawToken: string): Promise<void>;
  sendPasswordResetEmail(user: User, rawToken: string): Promise<void>;
}

/** Stand-in used until ARCH-011 Notifications is implemented. */
export class ConsoleEmailDispatcher implements EmailDispatcher {
  async sendVerificationEmail(user: User, rawToken: string): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(`[email-stub] verification email for ${user.email}: token=${rawToken}`);
  }

  async sendPasswordResetEmail(user: User, rawToken: string): Promise<void> {
    // eslint-disable-next-line no-console
    console.log(`[email-stub] password reset email for ${user.email}: token=${rawToken}`);
  }
}
