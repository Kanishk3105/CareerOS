import Database from "better-sqlite3";
import { createDatabase } from "../src/repositories/sqlite/db";
import { SqliteUserRepository } from "../src/repositories/sqlite/userRepository";
import { SqliteRefreshTokenRepository } from "../src/repositories/sqlite/refreshTokenRepository";
import { SqliteVerificationTokenRepository } from "../src/repositories/sqlite/verificationTokenRepository";
import { SqliteRevokedAccessTokenRepository } from "../src/repositories/sqlite/revokedAccessTokenRepository";
import { SqliteAuditEventRepository } from "../src/repositories/sqlite/auditEventRepository";
import { PasswordService } from "../src/services/auth/passwordService";
import { TokenService } from "../src/services/auth/tokenService";
import { EmailDispatcher } from "../src/services/auth/emailDispatcher";
import { User } from "../src/domain/auth/types";
import { AuthDeps } from "../src/application/auth/deps";

export class CapturingEmailDispatcher implements EmailDispatcher {
  verificationEmails: Array<{ user: User; rawToken: string }> = [];
  passwordResetEmails: Array<{ user: User; rawToken: string }> = [];

  async sendVerificationEmail(user: User, rawToken: string): Promise<void> {
    this.verificationEmails.push({ user, rawToken });
  }

  async sendPasswordResetEmail(user: User, rawToken: string): Promise<void> {
    this.passwordResetEmails.push({ user, rawToken });
  }
}

export interface AuthTestHarness {
  db: Database.Database;
  deps: AuthDeps;
  emailDispatcher: CapturingEmailDispatcher;
  setClock: (date: Date) => void;
}

export function createAuthTestHarness(overrides: Partial<AuthDeps["config"]> = {}): AuthTestHarness {
  const db = createDatabase(":memory:");
  const emailDispatcher = new CapturingEmailDispatcher();
  let currentTime = new Date("2026-01-01T00:00:00.000Z");
  let counter = 0;

  const deps: AuthDeps = {
    userRepository: new SqliteUserRepository(db),
    refreshTokenRepository: new SqliteRefreshTokenRepository(db),
    verificationTokenRepository: new SqliteVerificationTokenRepository(db),
    revokedAccessTokenRepository: new SqliteRevokedAccessTokenRepository(db),
    auditEventRepository: new SqliteAuditEventRepository(db),
    passwordService: new PasswordService(4),
    tokenService: new TokenService("test-secret", 900),
    emailDispatcher,
    config: {
      refreshTokenTtlSeconds: 7 * 24 * 60 * 60,
      emailVerificationTtlSeconds: 24 * 60 * 60,
      passwordResetTtlSeconds: 60 * 60,
      loginLockoutThreshold: 5,
      loginLockoutDurationSeconds: 15 * 60,
      ...overrides,
    },
    clock: () => currentTime,
    idGenerator: () => `id-${++counter}`,
  };

  return {
    db,
    deps,
    emailDispatcher,
    setClock: (date: Date) => {
      currentTime = date;
    },
  };
}

export const VALID_PASSWORD = "Str0ng!Passw0rd";
