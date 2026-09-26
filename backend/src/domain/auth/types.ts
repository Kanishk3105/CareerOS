/**
 * Domain types for the Authentication & Authorization module (ARCH-007, SRS-001).
 */

export type AccountStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "DISABLED";
export type Role = "USER" | "ADMIN";

export interface User {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  status: AccountStatus;
  emailVerified: boolean;
  failedLoginCount: number;
  lockedUntil: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** Safe projection of a User that never leaves the process boundary with secrets. */
export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

export interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: string;
  revokedAt: string | null;
  replacedByTokenId: string | null;
  createdAt: string;
}

export type VerificationTokenType = "EMAIL_VERIFICATION" | "PASSWORD_RESET";

export interface VerificationToken {
  id: string;
  userId: string;
  type: VerificationTokenType;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface RevokedAccessToken {
  jti: string;
  expiresAt: string;
}

export interface AuditEvent {
  id: string;
  eventType: string;
  userId: string | null;
  requestId: string | null;
  outcome: "success" | "failure";
  metadata: Record<string, unknown>;
  createdAt: string;
}
